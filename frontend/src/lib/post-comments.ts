import type { PublishingAccount, PublishingData } from './publishing'

/** A comment on a published post, with its replies when it is a top-level one. */
export type PostComment = {
  id: string
  author: string
  text: string
  createdAt: string
  likes: number
  hidden: boolean
  /** Written by the connected account. */
  own: boolean
  replies?: PostComment[]
}

export type CommentThread = {
  accountId: string
  provider: 'instagram' | 'facebook'
  postId: string
  caption: string
  url?: string
  imageUrl?: string
  createdAt: string
  comments: PostComment[]
}

export type CommentList = { threads: CommentThread[]; failedAccountIds: string[] }

export function canManageComments(account: PublishingAccount): boolean {
  return account.scopes?.includes('comments') === true
}

/** Meta accounts that must be connected again before their comments can be read. */
export function accountsWithoutComments(accounts: PublishingAccount[]): PublishingAccount[] {
  return accounts.filter((account) => ['instagram', 'facebook'].includes(account.provider) && !canManageComments(account))
}

/** Comments are offered when an account can manage them, or may ask for the permission. */
export function commentsAvailable(data: PublishingData | null): boolean {
  if (!data) return false
  return data.accounts.some(canManageComments) || (data.engagement === true && accountsWithoutComments(data.accounts).length > 0)
}

/** Someone else's visible comment that the account has not answered. */
export function needsReply(comment: PostComment): boolean {
  return !comment.own && !comment.hidden && !comment.replies?.some((reply) => reply.own)
}

/** The threads that still have comments to answer, with only those comments. */
export function unansweredThreads(threads: CommentThread[]): CommentThread[] {
  return threads.flatMap((thread) => {
    const comments = thread.comments.filter(needsReply)
    return comments.length ? [{ ...thread, comments }] : []
  })
}

function changeComments(comments: PostComment[], id: string, change: (comment: PostComment) => PostComment | null): PostComment[] {
  return comments.flatMap((comment) => {
    if (comment.id === id) return change(comment) ?? []
    return comment.replies ? [{ ...comment, replies: changeComments(comment.replies, id, change) }] : [comment]
  })
}

/** Applies a confirmed change to one comment or reply; null removes it. */
export function changeComment(
  list: CommentList,
  accountId: string,
  id: string,
  change: (comment: PostComment) => PostComment | null
): CommentList {
  return {
    ...list,
    threads: list.threads.map((thread) =>
      thread.accountId === accountId ? { ...thread, comments: changeComments(thread.comments, id, change) } : thread
    )
  }
}
