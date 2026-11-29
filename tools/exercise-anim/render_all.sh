#!/bin/zsh
# Renders all five demos to MP4 (6 s, 640x360, muted, H.264). Usage: ./render_all.sh <work_dir> <out_dir>
set -e
B=/Applications/Blender.app/Contents/MacOS/Blender
WORK=${1:-/tmp/exercise-anim}; OUT=${2:-../../assets/exercise-videos}
for ex in biceps_curl tricep_kickback overhead_extension shrug bench_press; do
  rm -rf "$WORK/$ex"; mkdir -p "$WORK/$ex"
  "$B" -b --python "${0:A:h}/render_anatomy.py" -- $ex "$WORK/$ex" > "$WORK/$ex.log" 2>&1
  ffmpeg -y -loglevel error -f lavfi -i color=c=white:s=640x360:r=24 -framerate 24 -i "$WORK/$ex/f_%04d.png" -filter_complex "[0][1]overlay=shortest=1,format=yuv420p" -c:v libx264 -crf 24 -preset slow -movflags +faststart -an "$WORK/$ex.mp4"
  echo "rendered $ex"
done
