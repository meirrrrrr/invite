# Что генерить для игры

Игра рисуется на холсте **320×180 px** и растягивается на весь экран целыми кратными
без сглаживания. Всё, что приходит снаружи, я привожу к этому размеру скриптами из `tools/`,
так что генерить можно в любом разрешении — важны пропорции и композиция.

## Фоны сцен

**Нужны:** `yard` (двор дома), `sunset` (закат, набережная/город), `night` (ночь, финал),
опционально `menu` (главное меню) и `card` (подложка финальной карточки).

Требования к картинке:
- формат **16:9**, горизонтальная (например 1536×864 или 1920×1080);
- стиль: pixel art, 16-bit, SNES/GBA, плоские цвета, без фотореализма и без размытия;
- **линия пола примерно на 65 % высоты** сверху (на 320×180 это y≈116): персонажи стоят на ней;
- **нижняя треть без важных деталей** — её закрывает окно диалога;
- без людей и текста;
- вид сбоку/фронтально, без сильной перспективы — персонажи 2D и смотрятся лучше на плоском фоне.

Пример промпта:
> pixel art, 16-bit SNES style, flat colors, no blur. Courtyard of a modern residential
> building: white and orange facade with balconies, brick-brown lower floors, dark ground floor
> with two glass entrance doors on the left and right, blue spruce trees, street lamps, grey paved
> yard. Side view, no perspective, horizon line at 65% height, empty foreground. No people, no text.

Подключение: `tools/bg.sh картинка.png yard` → файл `assets/bg/yard.png`.
Имя сцены должно совпадать с ключом в `BACKGROUNDS` в `js/script.js`.

## Персонажи

Два персонажа: `a` (он) и `b` (она). На каждого — **одна картинка с тремя позами в ряд**:
1. стоит,
2. шаг — ноги врозь,
3. шаг — ноги вместе / другая фаза.

Требования:
- вид **сбоку, лицом вправо** (влево движок отражает сам);
- в полный рост, пропорции примерно **2:3** (ширина : высота), стиль chibi/16-bit;
- три позы **одинакового размера и на равных расстояниях**, персонаж в каждой стоит на одной линии;
- фон **однотонный ярко-зелёный `#00FF00`** (или прозрачный PNG) — зелёный я вырезаю;
- без теней под ногами, без текста и рамок.

Пример промпта:
> pixel art sprite sheet, 16-bit style, side view facing right, full body, 3 poses in a row:
> standing, walking step 1, walking step 2, equal spacing, same size. Young man with short
> dark hair and a beard, grey oversized t-shirt, navy shorts, silver sneakers.
> Solid bright green background #00FF00, no shadows, no text.

Подключение: `tools/char.sh картинка.png a` → `assets/chars/a.png` (лист 96×48, кадр 32×48).
Если персонаж получился другого размера кадра — скажи, поправлю `frameW/frameH` в `js/sprites.js`.

## Что делаю я

Нарезка и подгонка картинок, позиции выхода и встречи, диалоги, выборы, переходы,
меню, финальная карточка, деплой. Присылай картинки — подключу и покажу результат.
