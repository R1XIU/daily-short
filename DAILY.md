# DAILY.md — one new Short a day for the RIU channel (Stick Man Clips)

This file is the brief for the session that a scheduled task starts every morning. Follow it from top to bottom,
unattended: nobody answers questions during the run. Reply to the user in Korean; the narration is in English.

## The day's timetable (Korean time, Asia/Seoul)

| When | What |
|---|---|
| 10:20 | the scheduled task "daily film (this session)" wakes the setup session (it holds push access to this repository and the Zapier connector) |
| 10:20–17:00 | make **tomorrow's** film, version 1 to version 5 at most, if the queue doesn't have it |
| by 17:00 | the film is on its own branch `film-<name>` (`video.mp4` + `post.json`), and its row in `QUEUE.md` says ready |
| 14:58 the next day | "daily upload (this session)" wakes the same session, which uploads the film straight as public, never scheduled (`UPLOAD.md`); refused with a 429: again at 17:04 |

A film that isn't done by its own day's 14:58 is uploaded the moment it is. If it is 22:00 KST and the viewer fix (3a) isn't
done, stop the loop and take the best finished version. A late film is better than none,
but never publish a version that hasn't been rendered and checked in full.

## The queue comes first

Films made ahead (`BATCH.md`) wait on branches `film-<folder>`, with their order and days in `QUEUE.md`. If
`QUEUE.md` has tomorrow's film as `ready`, don't make a new one: stop there. Make a new film only
when nothing in the queue is ready for tomorrow.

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
  `films/` (brain tickle, deepest ocean, black hole, Jupiter, Earth stops spinning, ant size, lightning, quicksand, water, tunnel through the Earth), nor one in `BATCH.md`. Prefer a different field from the last film.
- Check the facts. Write `films/NN-name/PILES.md` with a short fact check, as `films/04-jupiter/PILES.md` does.
- Write the narration to the beat map in `kit/STYLE.md`: a strange-claim hook in the first second, "See," for the
  background, Otto tries, a turn ("Surely..." / "Then..."), the answer, a one-line ending. About 210–221 words,
  60–67 s. Otto and Mabel are the cast. Original lines only, never the reference channel's.

## 2. The voice (free, local)

The voice is **Kokoro am_liam** (Kokoro-82M, Apache 2.0, runs here for free). The user picked it on 2026-12-22 from
thirteen samples, for every film from that day on. Don't change the voice unless the user asks.

```
cd /home/user/daily-short/kit
/opt/kokoro/bin/python -I scripts/local/kokoro_voice.py --film <name>
```
It writes `public/<name>/voice.wav` and `words.json` (word times from the model's own durations). The defaults (speed
0.95, short pauses) are the settings of the sample the user chose: leave them, and keep `voice_eq` at a plain highpass.
It speaks about 200 words a minute, so write about 205-215 words for 62-65 s.

## 3. Build version 1

- Make `kit/src/films/<name>/` from the closest earlier film (`kit/src/films/tunnel/` is the newest: its `film.ts`
  machinery, `looks.ts`, `world.ts` helpers with labels that take `dim`, the cast). Add it to `kit/src/films/index.ts`.
- Times always from the words (`W`, `at(word, n)`), never raw seconds.
- Sound: copy `kit/scripts/local/make_sound_template.py` to `make_sound_<name>.py`, set its film, anchor words and
  events to the new words, run it with `$PY -I`. The music is **calm** (the user asked on 2026-12-19: "잔잔한 음악"):
  the template's bed, about 80 bpm, a held chord, a low pluck, a soft celesta arpeggio and an echo. No drums, shaker,
  woodblock or pizzicato ostinato, and no round may make the music busier or louder to match a number.
- Render in parts from a snapshot (about 23 minutes):
  `FILM=<name> ID=<Id> nohup bash scripts/local/render_snap.sh v1 0 3 > out/render_v1.log 2>&1 &`
  then wait with a background until-loop (no sleep chains), then
  `$PY -I scripts/mix.py --film <name> out/<name>/v1.mp4 out/<name>/v1_mix.mp4`.

## 3a. After v5: watch it as a viewer (the user's rule, 2026-12-22, every film)

v5 ends the number rounds. Then, before anything is published, watch the whole film as somebody who has never seen it:
1. `ffmpeg -i v5_mix.mp4 -vf "fps=2,scale=300:-1,tile=8x4" view_%d.png` and look at every sheet, then look at each sign,
   label and prop at full size. Read the words of the script along with the pictures.
2. Ask of every shot: What am I looking at? Is any writing cut off, covered or crossed by something? Does an object go
   through a face or a body? Does a thing look like something else? Does somebody do what the narrator says (a shovel
   never digs by itself)? Is a face squashed, cut or under the caption? Do people stand on the ground?
3. List what a viewer would find odd in `REVISIONS.md`, fix all of it, check stills, render (v6), and look again. Only
   a film with nothing left on the list is `ready`. Leave 75 minutes for this: be at v5 by 06:30 UTC (15:30 KST),
   with fewer number rounds if needed.

What went wrong on the tunnel film, all visible and none in a number: "TO MABEL" wider than its board, the post poking
through the writing, people standing in front of the sign, a shovel across Otto's face, a hole that looked like a tyre,
heads flattened by a steep camera (keep the pitch under about 25 degrees when a character is in the shot), labels cut
at the edge. Seen again in the next films: vines over a shop sign, a painted START that is only ever half in frame, a sign
behind a leg, a person in two places in one shot, someone who says "bump" without touching the post. Water drops drawn as white
ovals look like eggs: pale blue, small, stretched. A label or board that is fine at the start of a push-in and at the edge by its end. For signs copy `signpost()` in `kit/src/films/tunnel/world.ts`: it fits the words to the board.

## 3b. Quality first (the user asked on 2026-12-20: "다음부터 퀄리티 더 좋게 해줘")

The quicksand film met almost every number by v3, then spent rounds 3 and 4 on grade decimals, and its v1 still had
clipped labels and a character out of frame. Spend the time on what a viewer sees instead:

- **Plan richer.** At least 4 distinct places or looks (not one patch of ground seen from different sides), a cutaway
  or diagram for each key fact, and a range of shot sizes: wide establishing, medium, close-up, low or high angle.
  Mabel acts, not just talks. Every line of the script has a picture that shows it (a label, a gesture, a prop, an effect).
- **Act every line.** Faces and arms change with the words (Pose: face, arms, look, lean, talk for lip sync); nobody
  stands still for more than about 2 s; small life everywhere (ripples, grass, drifting particles, a moving sea or sky).
- **Check every shot before v1.** Render half-size stills at the start, middle and end of every shot (about 60
  frames, `scripts/stills.mjs` + `scripts/sheet.py`) and fix everything wrong before the first full render: a
  character or label cut off by the frame edge, text too small, washed out or blurred, props blocking the subject,
  empty or flat frames, a camera aimed at nothing. Check again after each fix. Label size ≈ (target width in m) /
  (characters × 0.62 + 1.2); visible width = 2·distance·tan(fov/2)·9/16.
- **Defects don't wait for a round.** A clipped, unreadable or blocked thing seen in any version is fixed in the next
  round as well as that round's one gap (log it separately as a defect, not as the gap).
- **When every number is in range,** the round's gap is the biggest thing a viewer would notice in the full-size
  frames, in this order: defects, then acting (poses that don't match the line, stiff characters), then empty or
  repetitive shots (add set dressing, motion, effects, a new angle), then clarity of the facts. Don't nudge a number
  that is already inside its range.
- **Motion blur on the last version.** (The viewer check of 3a comes first; blur only if there is still time.) If v5's render can start by 15:30 KST (06:30 UTC), render it at `quality 1`
  (each shot's motion blur: about 2.2× slower, about 53 minutes): `FILM=<name> ID=<Id> nohup bash
  scripts/local/render_snap.sh v5 1 3 > ...`. Later than that, render v5 at quality 0. If a quality 1 v5 isn't done
  by 20:00 KST, take v4.
- Score each version out of 10 on look, motion, pace, captions, sound and story in REVISIONS.md, and end with how the
  film compares with the last one.

## 3c. Fuller pictures (the user asked on 2026-12-23: "너무 심심하니 다음부턴 영상에 다른 요소를 쫌 넣어봐 더 디테일되게")

The films looked plain to the user: one or two people in front of an empty wall, sky or floor. For every new film, plan
these in `PILES.md` before building, and check them on the stills:

- **Three layers in every place:** something near the camera (a plant, a railing, a lamp, a shelf edge, soft and at the side), the
  action, and a background with its own shapes. No shot with a bare wall, sky or floor over more than about a third of it.
- **Set dressing that belongs there:** at least 6 different props in each place, and a surface pattern or texture on
  the big surfaces (boards, tiles, wallpaper, strata, waves).
- **Something alive behind the action** in every shot over 2 s: a cat, birds, fish, passers-by, a turning fan, steam, rain, a
  flickering lamp, passing clouds.
- **A third character or animal** with a small story of its own that runs through the film (it starts, it gets into
  trouble, it pays off at the end), never named by the narrator.
- **A background joke in at least 3 shots** (a poster, a silly shop, something odd in the window), for the second viewing.
- **Light and weather change** between places: morning, rain, neon, snow, lamplight, not always clear day or plain night.
- **More picture ideas for the facts:** a cutaway, a size comparison, a split screen, a map, a chart built from real things;
  at least 3 different kinds in a film.
- **The number:** detail 3.0 to 4.5% (the old floor was 2.5%). It follows from the list above; never add thin lines or
  noise only to raise it.

Still first: the face, the action and the sign must be the clearest thing in the shot. Dressing never goes behind the caption, across
a face or over writing, is calmer in colour than the cast, and any writing on it is whole or not there. The music stays
calm. If the renders get too slow, cut props far from the camera first.

## 3e. Real 3D places and far more detail (the user, 2027-01-02: "내일부터 디테일 개선에 엄청 신경써 지금도 디테일이 너무 안좋아 그리고 하나도 배경이 3d가 아니야")

This comes before every number in this file. What made the films look flat (checked in the code of film 26): mountains, balloons, planes and
far buildings were pictures on upright planes (`pic()`), the ground was one flat plane, the walls were bare planes with wallpaper, and the camera
only crept forward, so nothing slid past anything else. For every film made from 2027-01-03 on:

- **No painted backdrop.** Mountains, hills, buildings, trees, clouds, vehicles and furniture are geometry with volume. `pic()` is only for
  faces, signs, screens, posters and things that are flat in life. The ground has height (`terrain`), and things sit in it, not on it.
- **Show the depth in every shot.** Objects at 4 or more distances (near the lens, action, middle, far); far ones paler and bluer; a key light
  from the side with clear shadows that fall across the ground and over other objects.
- **Move the camera so the depth is seen.** In most shots over 2 s the camera travels sideways, arcs or rises by at least 0.8 m, so that near
  things visibly slide across far ones. A plain creep forward isn't enough.
- **Detail on the things themselves, not on their textures:** planks with gaps, roof tiles, window frames with depth, handles, bolts, cables,
  snow on ledges, grass and stones, folds and seams, lit rooms inside windows. At least 12 modelled props in each place, and the hero object
  of a shot is built from 15 or more parts.
- **Fewer places, built properly.** 5 or 6 rich places seen from several angles are better than 10 thin ones.
- **The test, on stills before v1:** two stills of each place from camera positions 1.5 m apart. If the background looks the same in both, or
  something looks like a cut-out, rebuild it. Then compare with film 26: the new place must be clearly richer side by side.

## 4. The loop: v2 … v5, then stop

Each round, as the skill's `references/loop.md` says: measure ours
(`RV=~/.claude/skills/reverse-video/scripts; export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1`,
`$PY -I $RV/fetch.py <video> <new work folder>`, `$PY -I $RV/measure.py <folder>`, `$PY -I scripts/detail.py <video> --step 2`),
look at the frames, fix the single biggest gap against `kit/STYLE.md`, log it, render the next version.

- **Stop the number rounds at v5.** The only render after it is the viewer fix of section 3a (v6, or v7 if v6 still shows something).
- One gap a round. A fix that doesn't move its number is undone.
- Log every round in `films/NN-name/REVISIONS.md`, in Korean, with true times from `date -u` (write `@@END@@`, then
  `sed -i "s/@@END@@/$(date -u +%H:%M)/"`).
- The yours pile (Otto and Mabel, the pastel palette, Fredoka, the calm coded music, the Kokoro voice) never moves towards
  the reference channel.

## 5. Hand it over (by 17:00 KST)

1. Compress the final mix:
   `ffmpeg -y -i <final_mix.mp4> -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart video.mp4`
   and keep it under 45 MB: if it's bigger, redo it at `-crf 22` (quicksand: 38 MB at crf 22). The three 429s that a
   53.7 MB file got on 2026-12-19 came at the bad hour too (`UPLOAD.md`), so the size may not have been the cause; nobody
   has tried a bigger file after 17:00 KST yet.
2. Write `post.json` — the title, description and hashtags are Claude's job (the user asked for all three):
   ```json
   {"date": "YYYY-MM-DD (the Korean date it goes public)",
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
3. Put both on the film's own branch, `film-<name>`, as a single fresh commit (an orphan branch in a new folder):
   ```
   D=$(mktemp -d <scratchpad>/film.XXXX) && cd $D && git init -q -b film-<name> . && cp <video.mp4> <post.json> .
   git add . && git commit -qm "Film NN <name>, v5" && git remote add origin https://github.com/R1XIU/daily-short
   git push -u origin film-<name>
   ```
   and add tomorrow's row to `QUEUE.md`: `ready, v5 watched`. (The old `upload` branch isn't used any more.)
4. On `main`: commit `kit/src/films/<name>/`, `kit/scripts/local/make_sound_<name>.py`, the `index.ts` change and
   `films/NN-name/` (script.txt, PILES.md, REVISIONS.md). No videos, no wav files on `main`. Push `main`.
5. Send the final video to the user (SendUserFile) with a few Korean lines: the topic, the numbers against the
   targets, what's left.

## Rules

- No paid services (ElevenLabs, Higgsfield, Krea, anything with credits) and no new accounts.
- Never use or propose the host `us.aws.cdn.hf.co`.
- Don't upload tomorrow's film to YouTube: the 14:58 wake-up on its own day does that, once, as public, following `UPLOAD.md`.
- Stop only processes this session started.
- Keep the user's personal details out of commits, files and requests to outside services.

## 3d. Ask for a like and a subscribe, near the start (the user, 2026-12-26: "구독과 좋아요를 유도할 수 있는 문구도 추가해줘", then "구독 좋아요 유도를 처음부분에 넣어줘")

Every new film asks for both in **its first ten seconds**: one short spoken line (about 2.5 s) right after the hook, never before it, tied to that
film's own joke (lightning: "Like and subscribe, before the next bolt hits!", and the bolt hits the board). It has its own shot: a board with LIKE
and SUBSCRIBE that somebody in the story points at, whole and above the caption. The last line may nod to it again when it's part of the joke
(lightning: "So like, subscribe, and hold on to your shoes."). The description in `post.json` ends its text with one line asking for a subscribe.
No begging, no promises.
