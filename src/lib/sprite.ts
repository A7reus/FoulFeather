import art from '../art.json';
export type Art = keyof typeof art;

/** Inline style that shows one frame of a sprite at a whole-number scale. */
export function sprite(name: Art, scale = 2, frame = 0): string {
  const a = art[name];
  return `--w:${a.w * scale}px;--n:${a.frames};--f:${frame};width:${a.w * scale}px;aspect-ratio:${a.w}/${a.h};background-image:url(/art/${name}.webp)`;
}
