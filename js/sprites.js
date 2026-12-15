// Спрайты персонажей.
//
// Вариант 1 (основной): PNG-лист кадров в ряд, см. ASSETS.md:
//   image: 'assets/chars/a.png', frameW: 160, frameH: 450,   — размер кадра в файле
//   frameIndex: { idle: 0, walk1: 1, walk2: 2 }
// Если файл не найден, движок рисует запасной вариант из строк ниже.
//
// Вариант 2 (запасной): кадр — массив строк, символ = цвет из палитры, '.' = прозрачно.

const SPRITES = {
  // Персонаж A: он — короткие тёмные волосы, борода, серая оверсайз-футболка,
  // тёмно-синие шорты, серебристые кроссовки
  a: {
    name: 'МЕЙР',
    color: '#9a9888',
    image: 'assets/chars/a.png', frameW: 169, frameH: 452, height: 45,   // на голову выше неё
    frameIndex: { idle: 0, walk1: 0, walk2: 0 },   // одна поза: шаг = покачивание
    palette: {
      H: '#1f1a17', // волосы
      S: '#d9a97c', // кожа
      E: '#1a1a2e', // глаза
      B: '#2e241f', // борода
      T: '#7d7a6a', // футболка
      t: '#67645a', // футболка тень
      P: '#1c2340', // шорты
      F: '#d2d2d8', // кроссовки
      f: '#8e8e96', // кроссовки тень
    },
    frames: {
      idle: [
        '.....HHHHHH.....',
        '....HHHHHHHH....',
        '....HHHHHHHH....',
        '....HSSSSSSH....',
        '....SSESSESS....',
        '....SSSSSSSS....',
        '....SBBSSBBS....',
        '....SBBBBBBS....',
        '.....BBBBBB.....',
        '......SSSS......',
        '...TTTTTTTTTT...',
        '..TTTTTTTTTTTT..',
        '.TTTTTTTTTTTTTT.',
        '.TTTTTTTTTTTTTT.',
        '.TTTTTTTTTTTTTT.',
        '.STTtTTTTTTtTTS.',
        '.STTTTTTTTTTTTS.',
        '..TTTTTTTTTTTT..',
        '...PPPPPPPPPP...',
        '...PPPPPPPPPP...',
        '...PPPP..PPPP...',
        '...SSSS..SSSS...',
        '...SSSS..SSSS...',
        '..FFFFf..fFFFF..',
      ],
      walk1: [
        '.....HHHHHH.....',
        '....HHHHHHHH....',
        '....HHHHHHHH....',
        '....HSSSSSSH....',
        '....SSESSESS....',
        '....SSSSSSSS....',
        '....SBBSSBBS....',
        '....SBBBBBBS....',
        '.....BBBBBB.....',
        '......SSSS......',
        '...TTTTTTTTTT...',
        '..TTTTTTTTTTTT..',
        '.TTTTTTTTTTTTTT.',
        '.TTTTTTTTTTTTTT.',
        '.TTTTTTTTTTTTTT.',
        '..TTtTTTTTTtTTS.',
        '.STTTTTTTTTTTT..',
        '..TTTTTTTTTTTT..',
        '...PPPPPPPPPP...',
        '...PPPPPPPPPP...',
        '..PPPP....PPPP..',
        '..SSSS....SSSS..',
        '.SSSS......SSSS.',
        'FFFFf......fFFFF',
      ],
      walk2: [
        '.....HHHHHH.....',
        '....HHHHHHHH....',
        '....HHHHHHHH....',
        '....HSSSSSSH....',
        '....SSESSESS....',
        '....SSSSSSSS....',
        '....SBBSSBBS....',
        '....SBBBBBBS....',
        '.....BBBBBB.....',
        '......SSSS......',
        '...TTTTTTTTTT...',
        '..TTTTTTTTTTTT..',
        '.TTTTTTTTTTTTTT.',
        '.TTTTTTTTTTTTTT.',
        '.TTTTTTTTTTTTTT.',
        '.STTtTTTTTTtTT..',
        '..TTTTTTTTTTTTS.',
        '..TTTTTTTTTTTT..',
        '...PPPPPPPPPP...',
        '...PPPPPPPPPP...',
        '.....PPPPPP.....',
        '.....SSSSSS.....',
        '.....SSSSSS.....',
        '....FFFFffFF....',
      ],
    },
  },

  // Персонаж B: она — длинные тёмные волосы назад, тёмно-синяя футболка
  // с принтом, голубые джинсы, коричневые кеды с белыми полосками
  b: {
    name: 'АЙЖАН',
    color: '#8fb2d6',
    image: 'assets/chars/b.png', frameW: 145, frameH: 460, height: 40,
    frameIndex: { idle: 0, walk1: 0, walk2: 0 },   // одна поза: шаг = покачивание
    palette: {
      H: '#2b1a12', // волосы
      S: '#e8c0a0', // кожа
      E: '#1a1a2e', // глаза
      M: '#c9566b', // рот
      T: '#1e2a44', // футболка
      G: '#e9d8b5', // принт
      R: '#c0392b', // зонтик на принте
      J: '#8fb2d6', // джинсы
      j: '#7196bb', // джинсы тень
      F: '#6b4a2f', // кеды
      W: '#f0f0f0', // полоски
    },
    frames: {
      idle: [
        '....HHHH....',
        '...HHHHHH...',
        '...HHHHHH...',
        '...HSSSSH...',
        '..HSESSESH..',
        '..HSSSSSSH..',
        '...SSMMSSH..',
        '....SSSS.H..',
        '.....SS..H..',
        '..TTTTTTTTH.',
        '.TTTTGGTTTH.',
        '.STTTGGTTTS.',
        '.STTTRGTTTS.',
        '..TTTGGTTT..',
        '..TTTTTTTT..',
        '..STTTTTTS..',
        '..SJJJJJJS..',
        '...JJJJJJ...',
        '...JJJJJJ...',
        '...JJJjJJ...',
        '...JJJ.JJJ..',
        '...JJJ.JJJ..',
        '...JJJ.JJJ..',
        '..FFWF.FWFF.',
      ],
      walk1: [
        '....HHHH....',
        '...HHHHHH...',
        '...HHHHHH...',
        '...HSSSSH...',
        '..HSESSESH..',
        '..HSSSSSSH..',
        '...SSMMSSH..',
        '....SSSS.H..',
        '.....SS..H..',
        '..TTTTTTTTH.',
        '.TTTTGGTTTH.',
        '..TTTGGTTTS.',
        '.STTTRGTTT..',
        '..TTTGGTTT..',
        '..TTTTTTTT..',
        '..STTTTTTS..',
        '..SJJJJJJS..',
        '...JJJJJJ...',
        '...JJJJJJ...',
        '...JJJjJJ...',
        '..JJJ...JJJ.',
        '.JJJ.....JJJ',
        '.JJJ.....JJJ',
        'FFWF.....FWF',
      ],
      walk2: [
        '....HHHH....',
        '...HHHHHH...',
        '...HHHHHH...',
        '...HSSSSH...',
        '..HSESSESH..',
        '..HSSSSSSH..',
        '...SSMMSSH..',
        '....SSSS.H..',
        '.....SS..H..',
        '..TTTTTTTTH.',
        '.TTTTGGTTTH.',
        '.STTTGGTTT..',
        '..TTTRGTTTS.',
        '..TTTGGTTT..',
        '..TTTTTTTT..',
        '..STTTTTTS..',
        '..SJJJJJJS..',
        '...JJJJJJ...',
        '...JJJJJJ...',
        '...JJJjJJ...',
        '....JJJJ....',
        '....JJJJ....',
        '....JJJJ....',
        '...FWFFWF...',
      ],
    },
  },
};

// Маленькое сердечко для финала
const HEART = [
  '.AA..AA.',
  'AAAAAAAA',
  'AAAAAAAA',
  '.AAAAAA.',
  '..AAAA..',
  '...AA...',
];
