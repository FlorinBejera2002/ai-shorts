# Meta App Review: statistics and comments

App `2537942060040854` already has every permission that publishing, stories,
recommended times and Instagram library music use. Statistics beyond likes and
comment counts, and the comments page, need five more permissions. Until Meta
approves them, only administrators and the emails in `META_ENGAGEMENT_TESTERS` are
asked for them (`META_ENGAGEMENT_APPROVED=false`).

## Before submitting

1. Deploy the release that contains migration `20261204_publishing_engagement`.
2. As administrator, open Publish → Comments and press **Reconnect** for Instagram
   and for the Facebook Page. Allow every permission shown. The account must also
   have a role in the Meta app.
3. Open the comments page, reply to one test comment on each network, hide and
   show it, and delete a test comment. This makes the API calls Meta expects before
   a request.
4. Publish a test post and wait for its statistics in the calendar.
5. Record the two screencasts below, with the app in English.

## Screencasts

Record the whole screen at 1080p or higher, without cuts during the login.
Do not show passwords or codes.

**Instagram** (for both Instagram permissions)

1. Sign in to Sneep Cut, open Publish → Comments.
2. Press Reconnect for Instagram. Show the Instagram consent screen with the
   statistics and comments permissions, then Allow.
3. Open a published post in the calendar: show views, reach, likes, comments,
   shares and saves.
4. Return to Comments. Reply to a comment, then show the reply in Instagram.
5. Hide the comment and show it again. Delete a test comment and show that it is
   gone from Instagram.

**Facebook** (for the three Page permissions)

1. Press Reconnect for the Facebook Page. Show the Facebook login dialog, the Page
   selection and the permissions, then continue.
2. Open a published Page post in the calendar and show its statistics.
3. In Comments, show the visitor comments of the Page. Reply, hide, show and
   delete, and confirm the result on the Facebook Page.

## Request texts

**instagram_business_manage_insights**

> Sneep Cut lets creators publish and schedule posts to their own Instagram
> professional account. After a post is published, we read its views, reach,
> shares and saves and show them to the account owner next to that post in the
> Sneep Cut calendar. This helps the owner see which posts work without opening
> each one in Instagram. The figures are shown only to the person who connected
> the account. They are not sold, shared or used for advertising.

**instagram_business_manage_comments**

> Account owners use the Comments page in Sneep Cut to read and moderate comments
> on their own Instagram posts. They can reply to a comment, hide or show it, and
> delete it. Each action happens only when the owner presses its button; there are
> no automatic replies. Comments are requested when the page is opened and are not
> stored by Sneep Cut.

**read_insights**

> For posts on a Facebook Page the user manages and connected, we read the view
> and reach figures and show them to the user next to the post in the Sneep Cut
> calendar. This lets Page managers compare their posts in the same place where
> they schedule them. The figures are shown only to the person who connected the
> Page and are not used for advertising.

**pages_read_user_content**

> The Comments page in Sneep Cut shows comments that visitors leave on the posts
> of the Facebook Page the user connected. We need this permission to read those
> visitor comments. They are requested when the user opens the page, shown only to
> that user and not stored by Sneep Cut.

**pages_manage_engagement**

> From the Comments page, a Page manager can reply to a visitor's comment as the
> Page, hide or show it, and delete it. Each action happens only when the manager
> presses its button; there are no automatic replies or likes.

## Reviewer instructions

> 1. Open https://sneepcut.com and sign in with the test account provided.
> 2. Open Publish in the left menu. Connect an Instagram professional account and
>    a Facebook Page with the icons at the top.
> 3. Press the comment icon next to "New post" to open Comments.
> 4. Use Reply, Hide, Show and Delete under any comment.
> 5. To see statistics, publish a post from "New post", then select it in the
>    calendar under "Published". The figures appear under the post and are updated
>    periodically.

Create an ordinary Sneep Cut account for the reviewer and put its email in
`META_ENGAGEMENT_TESTERS` on the server before submitting. Never give the reviewer
an administrator account, because administrators can see customer data. Enter the
account password directly in the Meta form.

## After approval

Set `META_ENGAGEMENT_APPROVED=true` in the production environment and recreate the
backend. Accounts connected earlier show Reconnect on the comments page; publishing
keeps working without it.
