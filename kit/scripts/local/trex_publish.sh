#!/bin/bash
# Compress a mixed version under 45 MB and push it with post.json as the single commit of film-trex: trex_publish.sh v2
set -eu
V=$1; cd "$(dirname "$0")/../.."
for C in 23 24 25; do
  ffmpeg -y -loglevel error -i out/trex/${V}_mix.mp4 -c:v libx264 -crf $C -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart out/trex/${V}_up.mp4
  S=$(stat -c %s out/trex/${V}_up.mp4); echo "crf $C: $S bytes"; [ $S -lt 45000000 ] && break
done
[ $S -lt 45000000 ]
D=$(mktemp -d); cp out/trex/${V}_up.mp4 $D/video.mp4
cat > $D/post.json <<J
{"date": "QUEUED",
 "title": "What happens if you race a T. rex?",
 "description": "A full-grown T. rex weighed about eight tonnes, and some scientists think it was too heavy to run at all. It may have power walked at about 20 kilometers an hour, so a person at a full sprint might have had a chance.\n\n#shorts #science #dinosaurs #trex #paleontology",
 "tags": ["shorts", "science", "dinosaurs", "t rex", "tyrannosaurus", "paleontology", "biomechanics", "how fast was t rex", "animal speed", "animation"],
 "version": "$V"}
J
python3 -m json.tool $D/post.json > /dev/null
cd $D; git init -q -b film-trex; git config user.name Claude; git config user.email noreply@anthropic.com
git add .; git commit -qF - <<M
Film 14: What happens if you race a T. rex? ($V)

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01J9ZhdEgdsKhzrxtCRmcrMz
M
git remote add origin https://github.com/R1XIU/daily-short; git push -f origin film-trex 2>&1 | tail -2
