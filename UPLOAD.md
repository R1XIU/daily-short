# UPLOAD.md — the 15:00 (Korean time) upload

The brief for the session the "daily upload" scheduled task starts at 15:00 Asia/Seoul. Reply in Korean.

1. Read `https://raw.githubusercontent.com/R1XIU/daily-short/upload/meta.json` (curl). Today's Korean date:
   `TZ=Asia/Seoul date +%F`.
2. If `meta.json` is missing, or its `date` isn't today's: upload nothing. Tell the user in one Korean line that
   today's film wasn't ready, and stop.
3. Check the video is there and whole: `curl -sI https://raw.githubusercontent.com/R1XIU/daily-short/upload/video.mp4`
   answers 200 with a size over 10 MB.
4. Upload with Zapier, YouTube, "Upload Video" (inspect the action first; the default YouTube connection is the RIU
   channel):
   - video: `https://raw.githubusercontent.com/R1XIU/daily-short/upload/video.mp4`
   - title, description, tags: from `meta.json`
   - privacy_status: `public`; made_for_kids: `false`; notify_subscribers: `true`; default_language and
     default_audio_language: `en`
5. Upload once only. If Zapier answers with an error, don't retry blindly: report the error and the hint in Korean.
6. Tell the user in Korean: the title and the video's link (`https://youtube.com/shorts/<id>` from the result).
