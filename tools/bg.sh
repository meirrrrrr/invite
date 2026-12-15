#!/bin/sh
# Превращает картинку в фон сцены: кадр 16:9 в родной пиксельной сетке картинки
# (сжатие ровно в block раз, 1 блок = 1 пиксель), без ужатия до 320x180.
# Движок сам растягивает фон на экран без сглаживания.
# Использование: tools/bg.sh исходник имя_сцены [верх_обрезки=center] [block=4]
#   верх_обрезки — доля высоты (0..1), с которой начинать кадр 16:9, если картинка выше 16:9;
#   block — размер «пикселя» исходника (у большинства генераторов 4).
# Результат: assets/bg/имя_сцены.png
set -e
SRC="$1"; NAME="$2"; TOP="${3:-center}"; BLOCK="${4:-4}"
[ -n "$SRC" ] && [ -n "$NAME" ] || { echo "usage: tools/bg.sh src scene_name [top_fraction|center] [block]"; exit 1; }
cd "$(dirname "$0")/.."
mkdir -p assets/bg
if [ "$TOP" = "center" ]; then
  CROP="crop=iw:min(ih\,iw*9/16)"
else
  CROP="crop=iw:min(ih\,iw*9/16):0:min(ih*${TOP}\,ih-iw*9/16)"
fi
ffmpeg -loglevel error -y -i "$SRC" \
  -vf "${CROP},scale=iw/${BLOCK}:ih/${BLOCK}:flags=area,format=rgb24" \
  "assets/bg/${NAME}.png"
echo "assets/bg/${NAME}.png готов: $(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "assets/bg/${NAME}.png" | tr ',' 'x')"
