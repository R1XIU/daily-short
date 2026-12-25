# UPLOAD.md — the 15:00 (Korean time) upload

The brief for the 15:00 Asia/Seoul wake-up ("daily upload (this session)"). Reply in Korean.

1. Read `https://raw.githubusercontent.com/R1XIU/daily-short/upload/post.json` (curl). Today's Korean date:
   `TZ=Asia/Seoul date +%F`.
2. If `post.json` is missing, or its `date` isn't today's: upload nothing. Tell the user in one Korean line that
   today's film wasn't ready, and stop.
3. Check the video is there and whole: `curl -sI https://raw.githubusercontent.com/R1XIU/daily-short/upload/video.mp4`
   answers 200 with a size over 10 MB.
4. Upload with Zapier, YouTube, "Upload Video" (inspect the action first; the default YouTube connection is the RIU, now Stickman_clips,
   channel):
   - video: `https://raw.githubusercontent.com/R1XIU/daily-short/upload/video.mp4`
   - title, description, tags: from `post.json`
   - privacy_status: `public`; made_for_kids: `false`; notify_subscribers: `true`; default_language and
     default_audio_language: `en`
5. Upload once only. If Zapier answers with an error, don't retry blindly: report the error and the hint in Korean.
   - **429 "Too Many Requests"** (seen 2026-12-23, four times over 50 minutes, then it worked at 17:13 KST): cause not
     proven. Check the channel's uploads list first (Zapier "Make API GET Request", `playlistItems`, playlist
     `UUxAwHMr-dxlvHgppwi7AQSg`); if the film isn't there, tell the user and try again after about 75 minutes, once each
     time, with `send_later`. Quick retries didn't help. GitHub releases aren't available to these sessions.
     Again on 2026-12-24: 429 at 15:07, 15:30 and 16:23 KST, and a 60 s timeout at 15:24 that posted nothing. The user
     posted it by hand at 16:35. So on the first 429 also send the user the video file (SendUserFile) with the title and
     description to copy, and cancel the retry once they say it's up. After a timeout, check the list before any retry.
     On 2026-12-24 at 23:35 KST the first try worked (Santa); on 2026-12-25 it was 429 again at 15:07 KST. Reads of the
     YouTube API work in the same minute, so it's the video file's download from GitHub or the upload step that is limited,
     not the account.
6. Tell the user in Korean: the title and the video's link (`https://youtube.com/shorts/<id>` from the result).
7. After a successful upload, add `"youtube": "<id>"` to `post.json` and force-push the `upload` branch again, so a
   second wake-up the same day sees it was posted and uploads nothing. Before uploading, if `post.json` already has
   `youtube`, upload nothing.
