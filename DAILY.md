# DAILY.md — one new Short a day for the RIU channel (Stick Man Clips)

This file is the brief for the session that a scheduled task starts every morning. Follow it from top to bottom,
unattended: nobody answers questions during the run. Reply to the user in Korean; the narration is in English.

## The day's timetable (Korean time, Asia/Seoul)

| When | What |
|---|---|
| 10:20 | the scheduled task "daily film (this session)" wakes the setup session (it holds push access to this repository and the Zapier connector) |
| 10:20–14:30 | make the film, version 1 to version 5 at most |
| by 14:50 | today's film is on the `upload` branch (`video.mp4` + `post.json`) |
| 15:00 | "daily upload (this session)" wakes the same session, which posts it to YouTube through Zapier, public (`UPLOAD.md`) |

If it is 14:30 and v5 isn't done, stop the loop and publish the best finished version. A late film is better than none,
but never publish a version that hasn't been rendered and checked in full.

## 0. Set up (about 1 minute)

1. The repository is attached to this session with push access. If `/home/user/daily-short` is missing (a fresh
   container), clone `https://github.com/R1XIU/daily-short` there; otherwise `git -C /home/user/daily-short pull --ff-only`.
2. `bash /home/user/daily-short/setup.sh` — the skills (style-short, reverse-video), `/opt/rv` (Python for the
   measuring and sound scripts), `/opt/piper` (the voice), the kit's npm packages.
3. Read the style-short skill (`~/.claude/skills/style-short/SKILL.md` and its `references/`) and follow its loop,
   with the changes below. The reference channel is already torn down: the targets are in `kit/STYLE.md`, the two
   piles in `kit/PILES.md`. Don't fetch or re-measure the reference videos.

Every render needs:
```
export REMOTION_GL=swangle REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
PY=/opt/rv/bin/python
```

## 1. Topic and script (no approval needed: the user asked Claude to choose)

- Pick a new topic: a "What happens if / Can you ... ?" science question with a surprising true answer. Not one in
  `films/` (brain tickle, deepest ocean, black hole, Jupiter). Prefer a different field from the last film.
- Check the facts. Write `films/NN-name/PILES.md` with a short fact check, as `films/04-jupiter/PILES.md` does.
- Write the narration to the beat map in `kit/STYLE.md`: a strange-claim hook in the first second, "See," for the
  background, Otto tries, a turn ("Surely..." / "Then..."), the answer, a one-line ending. About 210–221 words,
  60–67 s. Otto and Mabel are the cast. Original lines only, never the reference channel's.

## 2. The voice (free, local)

The voice is **Piper ryan-high** (a US man), the voice of the channel's first video (the brain film, uploaded as its
v9; the user asked on 2026-12-19 for that voice on every new film). Not lessac: that was the woman's voice of the
films from the ocean to the ant.

```
cd /home/user/daily-short/kit
/opt/piper/bin/python -I scripts/local/piper_voice.py --film <name> --model /opt/piper/voice/en-us-ryan-high.onnx --length 1.04 --gap 0.12
```
Aim for 200–211 words a minute while talking, longest gap under 0.25 s (adjust `--length` within 1.0–1.1; the brain
film used 1.02, the ant script at 1.04 ran 214 a minute). Piper differs a little each take: make three and keep the best.

## 3. Build version 1

- Make `kit/src/films/<name>/` from the closest earlier film (`kit/src/films/jupiter/` is the newest: its `film.ts`
  machinery, `looks.ts`, `world.ts` helpers, the pod, the ship, the cast). Add it to `kit/src/films/index.ts`.
- Times always from the words (`W`, `at(word, n)`), never raw seconds.
- Sound: copy `kit/scripts/local/make_sound_template.py` to `make_sound_<name>.py`, set its film, anchor words and
  events to the new words, run it with `$PY -I`. The music is **calm** (the user asked on 2026-12-19: "잔잔한 음악"):
  the template's bed, about 80 bpm, a held chord, a low pluck, a soft celesta arpeggio and an echo. No drums, shaker,
  woodblock or pizzicato ostinato, and no round may make the music busier or louder to match a number.
- Render in parts from a snapshot (about 23 minutes):
  `FILM=<name> ID=<Id> nohup bash scripts/local/render_snap.sh v1 0 3 > out/render_v1.log 2>&1 &`
  then wait with a background until-loop (no sleep chains), then
  `$PY -I scripts/mix.py --film <name> out/<name>/v1.mp4 out/<name>/v1_mix.mp4`.

## 4. The loop: v2 … v5, then stop

Each round, as the skill's `references/loop.md` says: measure ours
(`RV=~/.claude/skills/reverse-video/scripts; export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1`,
`$PY -I $RV/fetch.py <video> <new work folder>`, `$PY -I $RV/measure.py <folder>`, `$PY -I scripts/detail.py <video> --step 2`),
look at the frames, fix the single biggest gap against `kit/STYLE.md`, log it, render the next version.

- **Stop at v5.** Never render a v6.
- One gap a round. A fix that doesn't move its number is undone.
- Log every round in `films/NN-name/REVISIONS.md`, in Korean, with true times from `date -u` (write `@@END@@`, then
  `sed -i "s/@@END@@/$(date -u +%H:%M)/"`).
- The yours pile (Otto and Mabel, the pastel palette, Fredoka, the calm coded music, the Piper ryan voice) never moves towards
  the reference channel.

## 5. Publish (by 14:50 KST)

1. Compress the final mix under GitHub's 100 MB file limit:
   `ffmpeg -y -i <final_mix.mp4> -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart video.mp4`
   (about 65 MB for 64 s).
2. Write `post.json` (not `meta.json`: an old scheduled task reads that name) — the title, description and hashtags are Claude's job (the user asked for all three):
   ```json
   {"date": "YYYY-MM-DD (Korean date)",
    "title": "What happens if you <...>?",
    "description": "<2-3 plain sentences: the surprising answer and one fact from the film>\n\n#shorts #science #<topic> #<field>",
    "tags": ["shorts", "science", "<topic>", "..."],
    "version": "v5"}
   ```
   - **Title:** the channel's own format (the user chose it on 2026-12-19): "What happens if you <...>?", in English,
     under 70 characters, only "What" capitalised (names like Earth, Jupiter keep theirs), no "#shorts" in the title
     (the description's hashtags carry it). Like "What happens if you try to land on Jupiter?" or "What happens if you
     shrink to the size of an ant?". No clickbait the film doesn't pay off; true to the facts in PILES.md.
   - **Description:** English, 2-3 short sentences, no spoilers of jokes, then a blank line and 3-5 hashtags,
     `#shorts` first, then `#science` and topic hashtags (`#space`, `#ocean`, `#brain`...). No links, no names.
   - **Tags:** 8-12 lower-case keywords a viewer would search for (the topic, the field, the key facts).
3. Put both on the `upload` branch as a single fresh commit (an orphan branch, force-pushed, so old videos don't pile
   up in the repository):
   ```
   cd /tmp && rm -rf up && mkdir up && cd up && git init -q -b upload && cp <video.mp4> <post.json> .
   git add . && git commit -qm "Film for YYYY-MM-DD" && git remote add origin https://github.com/R1XIU/daily-short
   git push -f origin upload
   ```
   Check `https://raw.githubusercontent.com/R1XIU/daily-short/upload/post.json` shows today's date.
4. On `main`: commit `kit/src/films/<name>/`, `kit/scripts/local/make_sound_<name>.py`, the `index.ts` change and
   `films/NN-name/` (script.txt, PILES.md, REVISIONS.md). No videos, no wav files on `main`. Push `main`.
5. Send the final video to the user (SendUserFile) with a few Korean lines: the topic, the numbers against the
   targets, what's left.

## Rules

- No paid services (ElevenLabs, Higgsfield, Krea, anything with credits) and no new accounts.
- Never use or propose the host `us.aws.cdn.hf.co`.
- Don't upload to YouTube before 15:00: the 15:00 wake-up does that, once, following `UPLOAD.md`.
- Stop only processes this session started.
- Keep the user's personal details out of commits, files and requests to outside services.
