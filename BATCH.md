# BATCH.md — five films made at the same time (2026-12-22)

The user asked for five more films, made simultaneously. Each film has its own cloud session on its own machine. This
file says how that differs from `DAILY.md`, which is otherwise followed in full. Unattended: nobody answers questions.
Reply in Korean; narration in English.

| No. | Folder | Id | Title | Field, and the surprise to check |
|---|---|---|---|---|
| 11 | whale | Whale | What happens if you get swallowed by a whale? | animals: a blue whale's throat is far too narrow for a person; only a sperm whale could manage it |
| 12 | nosleep | NoSleep | What happens if you never go to sleep? | body: microsleeps, attention and mood go first; the documented record is about 11 days (1964) |
| 13 | moon | Moon | What happens if the Moon disappears? | space: much smaller tides, very dark nights, and an axis that could wander over a very long time |
| 14 | trex | Trex | What happens if you race a T. rex? | fossils: studies put its top speed far below the films' (some near 20 km/h), so a good sprinter has a chance |
| 15 | lightspeed | LightSpeed | What happens if you travel at almost the speed of light? | physics: your own clock looks normal, but far more time passes at home |

The surprises are starting points, not facts to copy: check every number and say it no more strongly than the evidence.

## What is different from DAILY.md

- **The timetable doesn't apply.** Take the time the film needs. Everything else does: v1 to v5, then the viewer check
  (3a) and its fix, then stop. The quality rules of 3b come first.
- **Start from the tunnel film**: `kit/src/films/tunnel/` is the newest (signs, holes, labels, cast), and
  `make_sound_tunnel.py` is the newest sound script. Its `voice_eq` is right for the Kokoro voice.
- **The voice is Kokoro am_liam with the script's defaults** (DAILY.md section 2). The film's look must be its own: new
  places, new props, its own colours within the pastel palette, not the tunnel's garden again.
- **Never push to `main` or to `upload`, and never post to YouTube.** The setup session does both.
- **Hand over on two branches of your own:**
  1. `src-<folder>`: a branch from `main` with `kit/src/films/<folder>/`, `kit/scripts/local/make_sound_<folder>.py`,
     `films/NN-<folder>/` (script.txt, PILES.md, REVISIONS.md) and your line in `kit/src/films/index.ts`. Don't edit
     shared files (`engine/`, other films, DAILY.md); if the film needs a helper, put it in its own folder. Push it after
     every round, so a lost container costs little. No videos or wav files on it.
  2. `film-<folder>`: an orphan branch, one commit, with `video.mp4` (under 45 MB, see DAILY.md section 5) and
     `post.json`. In `post.json` write `"date": "QUEUED"`: the setup session sets the day.
- If a push is refused, use the add_repo tool (owner R1XIU, repo daily-short, access push) and try once more. If that
  fails too, say so in the final message and send the video with SendUserFile.
- **When finished:** send the user the film with SendUserFile and a few Korean lines, then message the setup session
  (its id is in your first prompt): the branch names, the final version, its length, loudness and scores, and anything
  still odd. If something blocks you for good, message it as well, with the reason.
