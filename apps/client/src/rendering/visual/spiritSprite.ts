export const spiritSpriteAtlas = {
  path: 'assets/spirits/archive-keeper-v1.png',
  width: 1254,
  height: 1254,
  columns: 2,
  rows: 2,
} as const;

const threateningStates = new Set(['Alert', 'Chase', 'Hunt', 'Interact', 'Attacking']);
export function spiritSpriteFrame(state: string, elapsed: number, reducedMotion: boolean): number {
  const threat = threateningStates.has(state);
  const pose = threat ? 2 : 0;
  if (reducedMotion) return pose;
  return pose + (Math.floor(Math.max(0, elapsed) * (threat ? 3.6 : 2)) % 2);
}

/** Three UVs start at the bottom; the atlas is authored top-to-bottom. Inset avoids adjacent cells. */
export function spiritSpriteUv(frame: number) {
  if (!Number.isInteger(frame) || frame < 0 || frame > 3) throw new Error('Invalid spirit frame');
  const inset = 1 / spiritSpriteAtlas.width;
  return {
    x: (frame % 2) / 2 + inset,
    y: (1 - Math.floor(frame / 2)) / 2 + inset,
    width: 0.5 - inset * 2,
    height: 0.5 - inset * 2,
  };
}
