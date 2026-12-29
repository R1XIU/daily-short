# UPLOAD.md — one film a day, straight to public at 15:00 Korean time

The user on 2026-12-29: from 12-30 on, **no scheduled publishing** (the films that went up private with a publish time
seemed to get fewer views). Each film is uploaded **on its own day, as public straight away**. This file is the brief for
the 14:58 KST wake-up ("daily upload (this session)"). Never set `publishAt`. Reply in Korean.

**The bad hour.** Uploads through Zapier were refused with a 429 "Too Many Requests" on 12-23, 12-24 and 12-25, every
time between 15:07 and 16:24 KST (on 12-20 and 12-21 the 15:07 upload worked). The first try after 17:00 KST always
worked. Most likely cause: the daily upload allowance of Zapier's YouTube app, shared by all its users, refills at
midnight Pacific = **17:00 KST** (16:00 KST while the US is on summer time, from 2027-03-14). Reads and edits still work
while uploads are refused.

The channel is Stickman_clips (`UCxAwHMr-dxlvHgppwi7AQSg`), the default YouTube connection in Zapier. The films, their
days, branches and YouTube ids are in `QUEUE.md`, the only place that says what is where.

## The upload

1. `git -C /home/user/daily-short pull --ff-only`, read `QUEUE.md`. The date is Korean: `TZ=Asia/Seoul date +%F`.
2. **Today's film**, by its row:
   - `posted`: nothing to upload.
   - `ready`: step 3.
   - still being made: finish it, and do step 3 the moment it has been watched.
   - no film: the next ready one takes its place (move the rows).
3. **Upload it, once.**
   a. The channel's uploads list (`playlistItems`, playlist `UUxAwHMr-dxlvHgppwi7AQSg`; private ones show too) must not
      have a public video with the title yet. An old private copy named in the film's row doesn't count: leave it private.
   b. `git ls-remote origin film-<name>` gives the commit; `curl -sI
      https://raw.githubusercontent.com/R1XIU/daily-short/<commit>/video.mp4` must answer 200 with more than 10 MB.
   c. Zapier, YouTube, "Upload Video" (inspect the action first): video = that link; title, description and tags from the
      branch's `post.json`; privacy_status `public`; made_for_kids `false`; notify_subscribers `true`;
      default_language and default_audio_language `en`.
   d. Check that the new video is `public` (`videos`, part `status`).
   e. In `QUEUE.md`: `posted <time> UTC: <id>`. Commit and push `main`.
4. Tell the user in Korean: the film with its link (`https://www.youtube.com/shorts/<id>`).

## When something goes wrong

- **429:** look at the uploads list, then try again at 17:04 KST with `send_later`, and once more an hour later. Still
  refused: send the user the video file (SendUserFile) with the title and description to copy, and say so.
- **A timeout:** look at the uploads list before any second try; the upload may have worked.
- **The user posted it by hand:** mark the row `posted` with their id and upload nothing. If a private copy is there as
  well, tell them; delete nothing on the channel without their word.
- GitHub releases aren't available to these sessions.

## When the user says to post one now

Upload it once from its film branch as `public` straight away (step 3), and record it in `QUEUE.md`. Before 17:00
KST it may be refused: then send them the file with the title and description, and try again at 17:04.
