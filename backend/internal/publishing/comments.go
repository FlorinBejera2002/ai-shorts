package publishing

import (
	"cmp"
	"context"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

// metaObjectID matches media, post and comment IDs on both networks.
var metaObjectID = regexp.MustCompile(`^[0-9]{1,64}(_[0-9]{1,64})?$`)

// Comment is a top-level comment with its replies, or one of those replies.
type Comment struct {
	ID        string    `json:"id"`
	Author    string    `json:"author"`
	Text      string    `json:"text"`
	CreatedAt time.Time `json:"createdAt"`
	Likes     int64     `json:"likes"`
	Hidden    bool      `json:"hidden"`
	// Own marks a comment written by the connected account.
	Own     bool      `json:"own"`
	Replies []Comment `json:"replies,omitempty"`
}

// CommentThread is one post with its comments, newest first.
type CommentThread struct {
	AccountID string    `json:"accountId"`
	Provider  string    `json:"provider"`
	PostID    string    `json:"postId"`
	Caption   string    `json:"caption"`
	URL       string    `json:"url,omitempty"`
	ImageURL  string    `json:"imageUrl,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	Comments  []Comment `json:"comments"`
}

func metaTime(value string) (time.Time, bool) {
	for _, layout := range []string{"2006-01-02T15:04:05-0700", time.RFC3339} {
		if parsed, err := time.Parse(layout, value); err == nil {
			return parsed, true
		}
	}
	return time.Time{}, false
}

// graphComment covers the field names of both networks.
type graphComment struct {
	ID, Text, Message, Username, Timestamp string
	Created                                string `json:"created_time"`
	Likes                                  int64  `json:"like_count"`
	Hidden                                 bool   `json:"hidden"`
	IsHidden                               bool   `json:"is_hidden"`
	From                                   struct{ ID, Name, Username string }
	Replies, Comments                      struct{ Data []graphComment }
}

func (g graphComment) comment(account Account) Comment {
	author := cmp.Or(g.Username, g.From.Username, g.From.Name)
	created, _ := metaTime(g.Timestamp + g.Created)
	comment := Comment{
		ID: g.ID, Author: author, Text: g.Text + g.Message, CreatedAt: created, Likes: g.Likes, Hidden: g.Hidden || g.IsHidden,
		Own: (g.From.ID != "" && g.From.ID == account.RemoteID) || (account.Username != "" && strings.EqualFold(author, account.Username)),
	}
	for _, reply := range append(g.Replies.Data, g.Comments.Data...) {
		comment.Replies = append(comment.Replies, reply.comment(account))
	}
	slices.SortStableFunc(comment.Replies, func(a, b Comment) int { return a.CreatedAt.Compare(b.CreatedAt) })
	return comment
}

type graphPost struct {
	ID, Caption, Message, Description, Permalink, Timestamp, Picture string
	PermalinkURL                                                     string `json:"permalink_url"`
	Created                                                          string `json:"created_time"`
	FullPicture                                                      string `json:"full_picture"`
	ThumbnailURL                                                     string `json:"thumbnail_url"`
	MediaURL                                                         string `json:"media_url"`
	MediaType                                                        string `json:"media_type"`
	Comments                                                         struct{ Data []graphComment }
}

func (g graphPost) thread(account Account) CommentThread {
	created, _ := metaTime(g.Timestamp + g.Created)
	image := cmp.Or(g.ThumbnailURL, g.FullPicture, g.Picture)
	if image == "" && g.MediaType != "VIDEO" {
		image = g.MediaURL
	}
	link := cmp.Or(g.Permalink, g.PermalinkURL)
	// Facebook returns a path for videos and a full address for posts.
	if strings.HasPrefix(link, "/") {
		link = "https://www.facebook.com" + link
	}
	thread := CommentThread{
		AccountID: account.ID, Provider: account.Provider, PostID: g.ID, Caption: cmp.Or(g.Caption, g.Message, g.Description),
		URL: link, ImageURL: image, CreatedAt: created, Comments: []Comment{},
	}
	for _, item := range g.Comments.Data {
		if item.ID != "" {
			thread.Comments = append(thread.Comments, item.comment(account))
		}
	}
	slices.SortStableFunc(thread.Comments, func(a, b Comment) int { return b.CreatedAt.Compare(a.CreatedAt) })
	return thread
}

// commentFields requests a post together with its latest comments and replies.
func commentFields(provider string, video bool, limit int) string {
	size := strconv.Itoa(limit)
	if provider == "instagram" {
		comment := "id,text,timestamp,username,like_count,hidden"
		return "id,caption,permalink,timestamp,media_type,media_url,thumbnail_url,comments.limit(" + size + "){" + comment + ",replies{" + comment + "}}"
	}
	post := "id,message,permalink_url,created_time,full_picture"
	if video {
		post = "id,description,permalink_url,created_time,picture"
	}
	comment := "id,message,created_time,from,like_count,is_hidden"
	return post + ",comments.filter(toplevel).order(reverse_chronological).limit(" + size + "){" + comment + ",comments{" + comment + "}}"
}

// RecentComments reads the latest posts of an account that have comments,
// including posts made outside Sneep Cut.
func (p *ProviderClient) RecentComments(ctx context.Context, account Account, c Credentials) ([]CommentThread, error) {
	edge := "/media"
	if account.Provider == "facebook" {
		edge = "/published_posts"
	}
	var response struct{ Data []graphPost }
	endpoint := p.graph(account.Provider, url.PathEscape(account.RemoteID)+edge) + "?" + url.Values{"fields": {commentFields(account.Provider, false, 25)}, "limit": {"25"}}.Encode()
	if err := p.request(ctx, "GET", endpoint, c.AccessToken, nil, nil, &response); err != nil {
		return nil, err
	}
	threads := []CommentThread{}
	for _, item := range response.Data {
		if thread := item.thread(account); len(thread.Comments) > 0 {
			threads = append(threads, thread)
		}
	}
	return threads, nil
}

// PostComments reads the comments of one published post.
func (p *ProviderClient) PostComments(ctx context.Context, account Account, post remotePost, c Credentials) (CommentThread, error) {
	var response graphPost
	endpoint := p.graph(account.Provider, post.id) + "?" + url.Values{"fields": {commentFields(account.Provider, post.video, 50)}}.Encode()
	if err := p.request(ctx, "GET", endpoint, c.AccessToken, nil, nil, &response); err != nil {
		return CommentThread{}, err
	}
	return response.thread(account), nil
}

// ReplyToComment answers a top-level comment and returns the reply's ID.
func (p *ProviderClient) ReplyToComment(ctx context.Context, provider, comment, message string, c Credentials) (string, error) {
	edge := "/replies"
	if provider == "facebook" {
		edge = "/comments"
	}
	var response struct{ ID string }
	err := p.request(ctx, "POST", p.graph(provider, comment+edge), c.AccessToken, url.Values{"message": {message}}, nil, &response)
	return response.ID, err
}

// HideComment hides a comment from visitors or shows it again.
func (p *ProviderClient) HideComment(ctx context.Context, provider, comment string, hidden bool, c Credentials) error {
	field := "hide"
	if provider == "facebook" {
		field = "is_hidden"
	}
	return p.request(ctx, "POST", p.graph(provider, comment), c.AccessToken, url.Values{field: {strconv.FormatBool(hidden)}}, nil, nil)
}

// DeleteComment removes a comment for good.
func (p *ProviderClient) DeleteComment(ctx context.Context, provider, comment string, c Credentials) error {
	return p.request(ctx, "DELETE", p.graph(provider, comment), c.AccessToken, nil, nil, nil)
}
