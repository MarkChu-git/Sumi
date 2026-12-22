// A name to be cut into the rim of the ink stone (Stone.tsx), drawn on a canvas
// that the stone then reads as a picture.

const SERIF = "'Source Serif 4 Variable', 'Noto Serif SC Variable', 'Songti SC', serif";

/** Once the letters for it are there, or a while has gone by. */
export async function lettersFor(text: string, weight: number, most: number): Promise<void> {
  const come = import('../fonts/font-serif.css').then(() => document.fonts.load(`${weight} 25px 'Source Serif 4 Variable', 'Noto Serif SC Variable'`, text));
  await Promise.race([come, new Promise((resolve) => { window.setTimeout(resolve, most); })]).catch(() => undefined);
}

/** The lower half of the stone, in its own radius. */
const RIM = { wide: 1024, tall: 512 };
const MIDDLE = 0.77;
const CUT_WIDE = 0.125;
/** How far round the rim a name may go, a third of the way at most. */
const MOST_ROUND = 1.9;

/** A name cut along the rim, letter by letter. */
export function engrave(name: string): HTMLCanvasElement {
  const on = document.createElement('canvas').getContext('2d')!;
  on.canvas.width = RIM.wide;
  on.canvas.height = RIM.tall;
  const per = RIM.wide / 2;
  on.fillStyle = '#000';
  on.fillRect(0, 0, RIM.wide, RIM.tall);
  on.fillStyle = '#fff';
  on.textAlign = 'center';
  on.textBaseline = 'alphabetic';
  const letters = [...new Intl.Segmenter().segment(name)].map(({ segment }) => segment);
  const lay = (size: number) => {
    on.font = `600 ${size * per}px ${SERIF}`;
    return letters.map((letter) => (on.measureText(letter).width / per + size * (/[\p{sc=Han}\p{sc=Hira}\p{sc=Kana}\p{sc=Hang}]/u.test(letter) ? 0.32 : 0.06)) / MIDDLE);
  };
  const round = (turns: number[]) => turns.reduce((sum, turn) => sum + turn, 0);
  let turns = lay(CUT_WIDE);
  if (round(turns) > MOST_ROUND) turns = lay(Math.max(0.05, CUT_WIDE * MOST_ROUND / round(turns)));
  const size = Number.parseFloat(on.font.split(' ')[1]!);
  let angle = -round(turns) / 2;
  letters.forEach((letter, index) => {
    const at = angle + turns[index]! / 2;
    angle += turns[index]!;
    on.save();
    on.translate(per * (1 + MIDDLE * Math.sin(at)), per * MIDDLE * Math.cos(at));
    on.rotate(-at);
    on.fillText(letter, 0, size * 0.35);
    on.restore();
  });
  return on.canvas;
}
