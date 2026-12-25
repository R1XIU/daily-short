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
   - **429 "Too Many Requests"**: every one so far came between 15:07 and 16:24 KST (12-23, 12-24, 12-25). The first try
     after 17:00 KST worked each time (17:13 on 12-23, 17:04 on 12-25), and so did 23:35 KST on 12-24. Most likely
     cause: the daily upload allowance of Zapier's YouTube app, shared by all its users, runs out late in the Pacific day
     and refills at midnight Pacific = **17:00 KST** (16:00 KST while the US is on summer time, from 2027-03-14). Reads and
     edits (title, privacy) still work while uploads are refused.
     On a 429: check the uploads list (Zapier "Make API GET Request", `playlistItems`, playlist
     `UUxAwHMr-dxlvHgppwi7AQSg`), send the user the video file with the title and description to copy, and set one retry
     with `send_later` for 17:04 KST. Don't try in between. Cancel it once they say it's up. After a timeout, check the
     list before any retry. GitHub releases aren't available to these sessions.
   - Proposed to the user on 12-25, waiting for their answer: upload the next day's film the evening before, after 17:00
     KST, as private, and at 15:00 only switch it to public (`videos.update`, part=status). Don't do it before they say yes.
6. Tell the user in Korean: the title and the video's link (`https://youtube.com/shorts/<id>` from the result).
7. After a successful upload, add `"youtube": "<id>"` to `post.json` and force-push the `upload` branch again, so a
   second wake-up the same day sees it was posted and uploads nothing. Before uploading, if `post.json` already has
   `youtube`, upload nothing.
