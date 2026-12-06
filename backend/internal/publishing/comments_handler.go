package publishing

import (
	"cmp"
	"context"
	"database/sql"
	"errors"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"sneepcut/backend-go/internal/data"
	"sneepcut/backend-go/internal/identity"
)

const maxCommentLength = 2200

// commentList names the accounts that could not be read instead of hiding them.
type commentList struct {
	Threads          []CommentThread `json:"threads"`
	FailedAccountIDs []string        `json:"failedAccountIds"`
}

// commentAccounts returns the accounts of a project that may manage comments.
func (h *Handler) commentAccounts(ctx context.Context, user, project string) ([]Account, error) {
	rows, err := h.db.QueryContext(ctx, `SELECT id,user_id,provider,remote_id,name,username FROM social_accounts WHERE user_id=$1 AND project_id=$2 AND status='connected' AND provider IN ('instagram','facebook') AND $3=ANY(scopes) ORDER BY provider DESC`, user, project, scopeComments)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	accounts := []Account{}
	for rows.Next() {
		var a Account
		if err = rows.Scan(&a.ID, &a.UserID, &a.Provider, &a.RemoteID, &a.Name, &a.Username); err != nil {
			return nil, err
		}
		accounts = append(accounts, a)
	}
	return accounts, rows.Err()
}

// listComments answers with the recent comments of a project, or with those of
// one post when postId is given.
func (h *Handler) listComments(w http.ResponseWriter, r *http.Request) {
	user := identity.Current(r).User.ID
	project, post := r.URL.Query().Get("projectId"), r.URL.Query().Get("postId")
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	switch {
	case data.ValidUUID(post):
		h.listPostComments(ctx, w, user, post)
	case post == "" && data.ValidUUID(project):
		h.listProjectComments(ctx, w, user, project)
	default:
		fail(w, 400, "Invalid request.")
	}
}

func (h *Handler) listProjectComments(ctx context.Context, w http.ResponseWriter, user, project string) {
	accounts, err := h.commentAccounts(ctx, user, project)
	if err != nil {
		fail(w, 503, "Comments are temporarily unavailable.")
		return
	}
	found := make([][]CommentThread, len(accounts))
	failed := make([]bool, len(accounts))
	var pending sync.WaitGroup
	for i, account := range accounts {
		pending.Add(1)
		go func() {
			defer pending.Done()
			credentials, err := h.liveCredentials(ctx, account)
			if err == nil {
				found[i], err = h.client.RecentComments(ctx, account, credentials)
			}
			failed[i] = err != nil
		}()
	}
	pending.Wait()
	list := commentList{Threads: []CommentThread{}, FailedAccountIDs: []string{}}
	for i, account := range accounts {
		list.Threads = append(list.Threads, found[i]...)
		if failed[i] {
			list.FailedAccountIDs = append(list.FailedAccountIDs, account.ID)
		}
	}
	slices.SortStableFunc(list.Threads, func(a, b CommentThread) int {
		return b.Comments[0].CreatedAt.Compare(a.Comments[0].CreatedAt)
	})
	respond(w, 200, list)
}

func (h *Handler) listPostComments(ctx context.Context, w http.ResponseWriter, user, id string) {
	var accountID, provider, reference string
	err := h.db.QueryRowContext(ctx, `SELECT account_id,provider,remote_id FROM social_posts WHERE id=$1 AND user_id=$2 AND status='published' AND COALESCE(options->>'format','')<>'story'`, id, user).Scan(&accountID, &provider, &reference)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		fail(w, 503, "Comments are temporarily unavailable.")
		return
	}
	post, referenceErr := newRemotePost(provider, reference, false)
	if err != nil || referenceErr != nil {
		fail(w, 404, "Post not found.")
		return
	}
	account, credentials, ok := h.commentCredentials(ctx, w, user, accountID)
	if !ok {
		return
	}
	list := commentList{Threads: []CommentThread{}, FailedAccountIDs: []string{}}
	if thread, err := h.client.PostComments(ctx, account, post, credentials); err != nil {
		list.FailedAccountIDs = append(list.FailedAccountIDs, account.ID)
	} else {
		list.Threads = append(list.Threads, thread)
	}
	respond(w, 200, list)
}

// commentCredentials checks ownership and the comments permission first. It
// answers the request itself when the account cannot be used.
func (h *Handler) commentCredentials(ctx context.Context, w http.ResponseWriter, user, id string) (Account, Credentials, bool) {
	account, err := h.account(ctx, user, id)
	if err != nil {
		fail(w, 404, "Account not found.")
		return account, Credentials{}, false
	}
	var allowed bool
	err = h.db.QueryRowContext(ctx, `SELECT $2=ANY(scopes) FROM social_accounts WHERE id=$1`, account.ID, scopeComments).Scan(&allowed)
	if err != nil || !allowed || !h.configured(account.Provider) {
		fail(w, 409, "Reconnect this account to manage comments.")
		return account, Credentials{}, false
	}
	credentials, err := h.liveCredentials(ctx, account)
	if err != nil {
		fail(w, 409, "Reconnect this account.")
		return account, credentials, false
	}
	return account, credentials, true
}

// changeComment runs one action on a comment of a connected account.
func (h *Handler) changeComment(w http.ResponseWriter, r *http.Request, action func(context.Context, Account, string, Credentials) (any, error)) {
	comment := param(r, "commentId")
	if !metaObjectID.MatchString(comment) {
		fail(w, 400, "Invalid request.")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	account, credentials, ok := h.commentCredentials(ctx, w, identity.Current(r).User.ID, param(r, "id"))
	if !ok {
		return
	}
	result, err := action(ctx, account, comment, credentials)
	if err != nil {
		fail(w, 502, "The network did not confirm the change. Refresh the comments before trying again.")
		return
	}
	respond(w, 200, result)
}

func (h *Handler) replyToComment(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Message string `json:"message"`
	}
	if !decode(w, r, &input) {
		return
	}
	message := strings.TrimSpace(input.Message)
	if message == "" || utf8.RuneCountInString(message) > maxCommentLength {
		fail(w, 400, "Write a reply of at most 2200 characters.")
		return
	}
	h.changeComment(w, r, func(ctx context.Context, account Account, comment string, c Credentials) (any, error) {
		id, err := h.client.ReplyToComment(ctx, account.Provider, comment, message, c)
		return Comment{ID: id, Author: cmp.Or(account.Username, account.Name), Text: message, CreatedAt: time.Now().UTC(), Own: true}, err
	})
}

func (h *Handler) hideComment(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Hidden *bool `json:"hidden"`
	}
	if !decode(w, r, &input) {
		return
	}
	if input.Hidden == nil {
		fail(w, 400, "Invalid request.")
		return
	}
	h.changeComment(w, r, func(ctx context.Context, account Account, comment string, c Credentials) (any, error) {
		return map[string]bool{"hidden": *input.Hidden}, h.client.HideComment(ctx, account.Provider, comment, *input.Hidden, c)
	})
}

func (h *Handler) deleteComment(w http.ResponseWriter, r *http.Request) {
	h.changeComment(w, r, func(ctx context.Context, account Account, comment string, c Credentials) (any, error) {
		return map[string]bool{"deleted": true}, h.client.DeleteComment(ctx, account.Provider, comment, c)
	})
}
