#!/bin/sh
# Переводит картинку персонажа в спрайт в её РОДНОЙ пиксельной сетке, без потерь:
# определяет размер «пикселя» (блока) исходника, обрезает пустые поля по сетке и
# сжимает ровно в block раз, так что 1 блок = 1 пиксель спрайта.
# Использование: tools/char.sh исходник.png id [кадров=1] [цвет_фона=0xFFFFFF]
#   кадров — поз в ряд на картинке; цвет_фона вырезается только если у картинки нет альфы.
# Результат: assets/chars/id.png (RGBA). В js/sprites.js вписать frameW/frameH из вывода;
# размер на экране задаёт поле height (в логических пикселях сцены 320x180).
set -e
SRC="$1"; ID="$2"; FRAMES="${3:-1}"; KEY="${4:-0xFFFFFF}"
[ -n "$SRC" ] && [ -n "$ID" ] || { echo "usage: tools/char.sh src.png id [frames] [keycolor]"; exit 1; }
cd "$(dirname "$0")/.."
mkdir -p assets/chars
TMP="$(mktemp -d)"
PIX="$(ffprobe -v error -show_entries stream=pix_fmt -of csv=p=0 "$SRC")"
case "$PIX" in *a*) HAS_ALPHA=1 ;; *) HAS_ALPHA=0 ;; esac
# 1) прозрачный фон: своя альфа или вырезанный цвет
if [ "$HAS_ALPHA" = 1 ]; then
  ffmpeg -loglevel error -y -i "$SRC" -vf "format=rgba" "$TMP/rgba.png"
else
  ffmpeg -loglevel error -y -i "$SRC" -vf "colorkey=${KEY}:0.02:0.0,format=rgba" "$TMP/rgba.png"
fi
W=$(ffprobe -v error -show_entries stream=width -of csv=p=0 "$TMP/rgba.png")
H=$(ffprobe -v error -show_entries stream=height -of csv=p=0 "$TMP/rgba.png")
# 2) размер блока и рамка непрозрачного (по сырым пикселям)
GEOM="$(ffmpeg -loglevel error -i "$TMP/rgba.png" -f rawvideo -pix_fmt rgba - | python3 -c "
import sys, collections
W, H = $W, $H
d = sys.stdin.buffer.read()
def px(x, y):
    i = (y * W + x) * 4; return d[i:i+4]
runs = collections.Counter()
for y in range(0, H, max(1, H // 60)):
    prev = None; n = 0
    for x in range(W):
        p = px(x, y)
        if p == prev: n += 1
        else:
            if prev is not None and prev[3] > 0 and 3 <= n <= 64: runs[n] += 1
            prev = p; n = 1
block = runs.most_common(1)[0][0] if runs else 1
xs = [x for x in range(W) if any(px(x, y)[3] > 127 for y in range(0, H, 2))]
ys = [y for y in range(H) if any(px(x, y)[3] > 127 for x in range(0, W, 2))]
x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
x0 -= x0 % block; y0 -= y0 % block
w = -(-(x1 + 1 - x0) // block) * block; h = -(-(y1 + 1 - y0) // block) * block
w = min(w, W - x0); h = min(h, H - y0)
print(block, x0, y0, w, h)
")"
set -- $GEOM
BLOCK=$1; X0=$2; Y0=$3; CW=$4; CH=$5
OW=$((CW / BLOCK)); OH=$((CH / BLOCK))
OW=$(( OW / FRAMES * FRAMES )); [ "$OW" -ge "$FRAMES" ] || OW=$FRAMES
# 3) обрезка по сетке и сжатие ровно в block раз (усреднение целых блоков = без потерь)
ffmpeg -loglevel error -y -i "$TMP/rgba.png" \
  -vf "crop=${CW}:${CH}:${X0}:${Y0},scale=${OW}:${OH}:flags=area,format=rgba,lutrgb=a='if(gt(val,127),255,0)'" \
  -pix_fmt rgba "assets/chars/${ID}.png"
rm -rf "$TMP"
echo "assets/chars/${ID}.png готов: блок исходника ${BLOCK}px, лист ${OW}x${OH}, кадр $((OW / FRAMES))x${OH}, кадров ${FRAMES}"
