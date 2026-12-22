#!/bin/bash
# Sets up a fresh cloud container for the daily film (idempotent: a step already done is skipped).
#   bash daily-short/setup.sh
# Installs: the two skills (kelano86/style-short, kelano86/reverse-video), a small Python venv for the measuring and
# sound scripts (/opt/rv), Piper with the ryan voice (and lessac, the older films') (/opt/piper), and the kit's npm packages.
set -e
R="$(cd "$(dirname "$0")" && pwd)"
mkdir -p ~/.claude/skills
[ -d ~/.claude/skills/style-short ] || git clone -q --depth 1 https://github.com/kelano86/style-short ~/.claude/skills/style-short
[ -d ~/.claude/skills/reverse-video ] || git clone -q --depth 1 https://github.com/kelano86/reverse-video ~/.claude/skills/reverse-video
if [ ! -x /opt/rv/bin/python ]; then
  python3 -m venv /opt/rv
  /opt/rv/bin/pip install -q numpy scipy pillow opencv-python-headless onnxruntime pyclipper shapely pyyaml six
  /opt/rv/bin/pip install -q --no-deps rapidocr_onnxruntime
fi
if [ ! -x /opt/piper/bin/python ]; then
  python3 -m venv /opt/piper
  /opt/piper/bin/pip install -q piper-tts onnx
fi
if [ ! -f /opt/piper/voice/en-us-ryan-high.onnx ]; then
  mkdir -p /opt/piper/voice
  curl -sSL https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-en-us-ryan-high.tar.gz | tar xz -C /opt/piper/voice
fi
if [ ! -f /opt/piper/voice/en-us-lessac-medium.onnx ]; then
  mkdir -p /opt/piper/voice
  curl -sSL https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-en-us-lessac-medium.tar.gz | tar xz -C /opt/piper/voice
fi
[ -d "$R/kit/node_modules/remotion" ] || (cd "$R/kit" && npm ci --no-audit --no-fund --loglevel=error)
echo "setup done"

# the natural voice (Kokoro-82M, from its GitHub release), with its phoneme durations as a second output for word times
if [ ! -f /opt/kokoro/kokoro-v1.0-timed.onnx ]; then
  mkdir -p /opt/kokoro
  python3 -m venv /opt/kokoro
  /opt/kokoro/bin/pip install -q kokoro-onnx onnx soundfile
  for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    curl -sSL -o /opt/kokoro/$f https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f
  done
  /opt/kokoro/bin/python -I - <<'PY'
import onnx
from onnx import helper, TensorProto
m = onnx.load('/opt/kokoro/kokoro-v1.0.onnx')
m.graph.node.append(helper.make_node('Cast', ['/encoder/Clip_output_0'], ['duration'], to=TensorProto.INT64))
m.graph.output.append(helper.make_tensor_value_info('duration', TensorProto.INT64, None))
onnx.save(m, '/opt/kokoro/kokoro-v1.0-timed.onnx')
PY
fi
