# Feedback attachments in Google Drive

The General feedback form supports up to five PNG, JPG, WebP, PDF, or text files,
up to 5 MB each and 20 MB total.
The browser uploads each file to this Apps Script web app, waits for a readable JSON receipt,
and appends the private Drive URLs to the existing Google Form message. The feedback
text and issue link are also saved in the Drive file description. Files inherit the
upload folder's access; use a restricted folder shared only with feedback reviewers.

## One-time activation

1. In the Google account that should own the uploads, create a restricted Drive
   folder called **Physlib feedback attachments** (or choose an existing folder).
2. Create a project at https://script.google.com and paste `Code.gs` into its editor.
3. In **Project Settings → Script properties**, set `FEEDBACK_FOLDER_ID` to the
   ID from the folder URL. Optionally set `MAX_UPLOADS_PER_DAY` (default 100).
4. Choose **Deploy → New deployment → Web app**. Execute as **Me**, with access
   for **Anyone**, and authorize Drive access as the folder owner. An organization
   administrator may restrict anonymous web apps.
5. Copy the deployment URL ending in `/exec`. Put it in `.env.local`:

   ```dotenv
   VITE_FEEDBACK_UPLOAD_URL=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
   ```

6. Restart Vite. For production, set the same build environment variable and rebuild.
7. Submit a small test screenshot from `/feedback?type=suggestion`. Verify that
   the Drive file opens for a reviewer, its description includes the feedback, and
   the Google Form response includes the attachment link. Repeat signed out to
   check anonymous access and the readable cross-origin JSON response.

Without a configured URL the attachment field is disabled and explains that links
can be shared instead. Feedback without attachments continues to use the existing
Google Form. An upload failure keeps the draft and attachment and does not send
incomplete feedback. The existing Google Form transport cannot confirm acceptance;
only attachment storage is confirmed by the JSON response.

This is an anonymous upload endpoint: the deployment URL is public, not a secret.
The handler validates type/size and caps daily uploads, but this cap is not a full
anti-abuse system. Monitor Apps Script quotas and Drive storage. File MIME types
are client declarations, not malware scanning. No visitor receives Drive credentials.
Redeploy a new version after changing `Code.gs`.

Google references: [Web apps](https://developers.google.com/apps-script/guides/web),
[Content service and redirects](https://developers.google.com/apps-script/guides/content),
[Drive folders](https://developers.google.com/apps-script/reference/drive/folder).
