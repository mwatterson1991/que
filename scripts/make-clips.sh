#!/usr/bin/env bash
# Cut the nine wake-up readings from LibriVox public domain recordings on
# archive.org. Cut points sit in the pause before the first verse and
# after the last, checked against a word-level transcript.
# Output: assets/audio/words-*.m4a, AAC mono 64 kbps, loudness matched,
# short fade in and out.
set -euo pipefail
out=assets/audio
tmp=$(mktemp -d)
cut() { # name item file start end
  local name=$1 item=$2 file=$3 ss=$4 to=$5
  local src="$tmp/$item-$file"
  [ -f "$src" ] || curl -fsSL --retry 4 -o "$src" "https://archive.org/download/$item/$file"
  local len; len=$(awk "BEGIN{print $to-$ss}")
  local fo; fo=$(awk "BEGIN{print $len-0.4}")
  ffmpeg -nostdin -hide_banner -loglevel error -y -ss "$ss" -to "$to" -i "$src" \
    -af "afade=t=in:d=0.3,afade=t=out:st=$fo:d=0.4,loudnorm=I=-16:TP=-1.5:LRA=11" \
    -ac 1 -ar 44100 -c:a aac -b:a 64k -movflags +faststart "$out/$name.m4a"
  printf '%s %ss\n' "$name" "$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$name.m4a")"
}
cut words-lords-prayer   matthew_kjv_mp_librivox            matthew_06_kjv.mp3         109.54 146.10
cut words-beatitudes     matthew_kjv_mp_librivox            matthew_05_kjv.mp3          23.90  93.70
cut words-psalm-23       bible_kjv_19_psalms_1207_librivox  psalms_07_kjv.mp3          448.75 519.20
cut words-psalm-121      bible_kjv_19_psalms_1207_librivox  psalms_42_kjv.mp3           63.20 105.30
cut words-new-morning    bible_kjv_25_lamentations_mp_0909_librivox lamentations_3_kjv.mp3 123.34 151.05
cut words-lilies         matthew_kjv_mp_librivox            matthew_06_kjv.mp3         291.50 356.90
cut words-invictus       invictus_2305.poem_librivox        invictus_henley_dl.mp3       9.02  54.20
cut words-if             if_1808.poem_librivox              if_kipling_grs.mp3          10.46 112.55
cut words-psalm-of-life  psalm_of_life_1902.poem_librivox   psalmoflife_longfellow_dl.mp3 15.22 113.20
rm -rf "$tmp"
