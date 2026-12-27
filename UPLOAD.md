# UPLOAD.md — one film a day, public at 15:00 Korean time

The user agreed on 2026-12-25: each film is uploaded **the evening before, as private**, and YouTube itself makes it
public at 15:00 KST the next day. This file is the brief for the 17:12 KST wake-up ("daily upload (this session)").
Reply in Korean.

**Why the evening before.** Uploads through Zapier were refused with a 429 "Too Many Requests" on 12-23, 12-24 and 12-25,
every time between 15:07 and 16:24 KST. The first try after 17:00 KST always worked (17:13 on 12-23, 17:04 and 17:51 on
12-25; also 23:35 on 12-24). Most likely cause: the daily upload allowance of Zapier's YouTube app, shared by all its
users, runs out late in the Pacific day and refills at midnight Pacific = **17:00 KST** (16:00 KST while the US is on
summer time, from 2027-03-14). Reads and edits (title, privacy, publish time) still work while uploads are refused.

The channel is Stickman_clips (`UCxAwHMr-dxlvHgppwi7AQSg`), the default YouTube connection in Zapier. The films, their
days, branches and YouTube ids are in `QUEUE.md`, the only place that says what is where.

## The evening wake-up

1. `git -C /home/user/daily-short pull --ff-only`, read `QUEUE.md`. Dates are Korean:
   `TZ=Asia/Seoul date +%F` and `TZ=Asia/Seoul date -d tomorrow +%F`.
2. **Today's film.** Look its id up with Zapier "Make API GET Request"
   (`https://www.googleapis.com/youtube/v3/videos`, part `status,statistics`). It must be `public`. If it is still
   private, switch it to public now (the PUT of step 4d with `privacyStatus` public and no `publishAt`) and tell the user.
   Mark its row `posted`.
3. **Tomorrow's film**, by its row:
   - `private on YouTube`: nothing to upload.
   - `ready`: step 4.
   - still being made: finish it, and do step 4 the moment it has been watched, by 23:00 KST if possible.
   - no film: the next ready one takes its place (move the rows).
4. **Upload it, once.**
   a. The channel's uploads list (`playlistItems`, playlist `UUxAwHMr-dxlvHgppwi7AQSg`; private ones show too) must not
      have the title yet.
   b. `git ls-remote origin film-<name>` gives the commit; `curl -sI
      https://raw.githubusercontent.com/R1XIU/daily-short/<commit>/video.mp4` must answer 200 with more than 10 MB.
   c. Zapier, YouTube, "Upload Video" (inspect the action first): video = that link; title, description and tags from the
      branch's `post.json`; privacy_status `private`; made_for_kids `false`; notify_subscribers `true`;
      default_language and default_audio_language `en`.
   d. Set the hour with Zapier "Make API Mutating Request": PUT `https://www.googleapis.com/youtube/v3/videos`, query
      `part=status`, header `Content-Type: application/json`, body
      `{"id": "<id>", "status": {"privacyStatus": "private", "publishAt": "<tomorrow>T06:00:00Z", "license": "youtube", "embeddable": true, "publicStatsViewable": true, "selfDeclaredMadeForKids": false}}`
      (15:00 KST is 06:00 UTC all year). The answer must show `publishAt`.
   e. In `QUEUE.md`: `private on YouTube, public at 15:00: <id>`. Commit and push `main`.
5. Tell the user in Korean: today's film with its link (`https://www.youtube.com/shorts/<id>`), tomorrow's title.

## When something goes wrong

- **429:** look at the uploads list, then one more try an hour later with `send_later`, up to 23:00 KST. Still refused:
  send the user the video file (SendUserFile) with the title and description to copy, and say so.
- **A timeout:** look at the uploads list before any second try; the upload may have worked.
- **`publishAt` refused:** leave the film private and set a `send_later` for 15:00 KST to switch it to public.
- **Nothing on YouTube by 15:00:** upload it as public right after 17:00 KST that day.
- **The user posted it by hand:** mark the row `posted` with their id and upload nothing. If a private copy is there as
  well, tell them; delete nothing on the channel without their word.
- GitHub releases aren't available to these sessions.

## When the user says to post one now

Upload it once from its film branch as `public` straight away (steps 4a to 4c), and record it in `QUEUE.md`. Before 17:00
KST it may be refused: then send them the file with the title and description, and try again at 17:04.

Checked 2026-12-27: a private upload with publishAt went public by itself 28 seconds after 15:00 KST, so no 15:00 wake-up is needed.
