/** Seeded local fabric/skin maps. No image downloads, canvas, or browser globals. */
export function spiritMaterialPixels(kind: 'cloth' | 'skin', size = 128) {
  if (!Number.isInteger(size) || size < 8 || size > 256 || (size & (size - 1)) !== 0)
    throw new Error('Spirit maps require a power-of-two size from 8 to 256.');
  const color = new Uint8Array(size * size * 4),
    bump = new Uint8Array(size * size * 4);
  const hash = (x: number, y: number) => {
    const value = Math.sin(x * 127.1 + y * 311.7 + 13.0) * 43758.5453;
    return value - Math.floor(value);
  };
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = x - ix,
      fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    return (
      (hash(ix, iy) * (1 - sx) + hash(ix + 1, iy) * sx) * (1 - sy) +
      (hash(ix, iy + 1) * (1 - sx) + hash(ix + 1, iy + 1) * sx) * sy
    );
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        index = (y * size + x) * 4;
      const coarse = noise(u * 13, v * 17),
        grain = hash(x, y);
      const stain = noise(u * 24, v * 4);
      let base: number[], height: number;
      if (kind === 'cloth') {
        const weave = ((x % 3 === 0 ? -1 : 1) + (y % 3 === 0 ? -1 : 1)) * 0.7;
        const damp = Math.max(0, 0.57 - stain) * 140 + Math.max(0, 0.4 - v) * 36;
        base = [
          148 + coarse * 34 - damp + weave,
          160 + coarse * 29 - damp + weave,
          149 + coarse * 31 - damp * 0.75 + weave,
        ];
        height = 112 + weave * 3 + grain * 13 + coarse * 22;
      } else {
        const vein =
          Math.max(0, 0.07 - Math.abs(Math.sin(u * 62 + noise(u * 9, v * 12) * 4))) * 120;
        base = [
          192 + coarse * 35 - vein,
          192 + coarse * 32 - vein * 0.65,
          184 + coarse * 35 - vein * 0.3,
        ];
        height = 118 + grain * 13 + coarse * 12;
      }
      for (let channel = 0; channel < 3; channel++) {
        color[index + channel] = Math.max(0, Math.min(255, Math.round(base[channel]!)));
        bump[index + channel] = Math.round(height);
      }
      color[index + 3] = bump[index + 3] = 255;
    }
  return { color, bump, size };
}
