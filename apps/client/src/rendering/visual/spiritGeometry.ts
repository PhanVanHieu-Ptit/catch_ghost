/** Original sculpted surfaces. Arrays stay CPU-only until R3F owns their GPU resources. */
export interface SpiritSurface {
  positions: Float32Array;
  colors: Float32Array;
  uvs: Float32Array;
  indices: Uint16Array;
}
type Point = readonly [number, number, number];
type Vertex = { position: Point; color?: Point };
const tau = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const spot = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) =>
  Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

function surface(
  columns: number,
  rows: number,
  vertex: (u: number, v: number) => Vertex,
  omit: (column: number, row: number) => boolean = () => false,
): SpiritSurface {
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const u = column / columns,
        v = row / rows;
      const point = vertex(u, v);
      positions.push(...point.position);
      colors.push(...(point.color ?? [1, 1, 1]));
      uvs.push(u, 1 - v);
      if (column < columns && row < rows && !omit(column, row)) {
        const a = row * (columns + 1) + column,
          b = a + columns + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}
function combine(parts: SpiritSurface[]): SpiritSurface {
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (const part of parts) {
    const offset = positions.length / 3;
    positions.push(...part.positions);
    colors.push(...part.colors);
    uvs.push(...part.uvs);
    indices.push(...Array.from(part.indices, (index) => index + offset));
  }
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}
function ellipsoid(center: Point, scale: Point, columns = 12, rows = 8) {
  return surface(columns, rows, (u, v) => ({
    position: [
      center[0] + Math.sin(u * tau) * Math.sin(v * Math.PI) * scale[0],
      center[1] + Math.cos(v * Math.PI) * scale[1],
      center[2] + Math.cos(u * tau) * Math.sin(v * Math.PI) * scale[2],
    ],
  }));
}
/** Curved bone/fabric tubes; each ring follows the path tangent rather than a world axis. */
function tube(points: readonly Point[], radii: readonly number[], columns = 8) {
  return surface(columns, points.length - 1, (u, v) => {
    const row = Math.round(v * (points.length - 1)),
      p = points[row]!;
    const a = points[Math.max(0, row - 1)]!,
      b = points[Math.min(points.length - 1, row + 1)]!;
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz);
    const tx = dx / length,
      ty = dy / length,
      tz = dz / length;
    const nLength = Math.hypot(ty, tz);
    // All authored paths run predominantly down the arm/finger, never parallel to X.
    const ny = -tz / nLength,
      nz = ty / nLength;
    const bx = ty * nz - tz * ny,
      by = -tx * nz,
      bz = tx * ny;
    const radius = radii[row]!,
      s = Math.sin(u * tau) * radius,
      c = Math.cos(u * tau) * radius;
    return { position: [p[0] + bx * s, p[1] + by * s + ny * c, p[2] + bz * s + nz * c] };
  });
}

export function spiritShroud(variant: number, detailed = true): SpiritSurface {
  const columns = detailed ? 72 : 48,
    rows = detailed ? 24 : 16;
  return surface(
    columns,
    rows,
    (u, v) => {
      const angle = u * tau;
      const profile = [0.13, 0.36, 0.29, 0.23, 0.25, 0.34, 0.44];
      const index = v * (profile.length - 1),
        lo = Math.floor(index),
        mix = index - lo;
      const radius =
        profile[lo]! * (1 - mix) + profile[Math.min(lo + 1, profile.length - 1)]! * mix;
      const fold = Math.sin(angle * 11 + Math.sin(v * 5 + variant) * 0.7);
      const fine = Math.sin(angle * 23 + v * 4) * 0.006;
      const r = radius + fold * (0.012 + v * 0.025) + fine;
      const hem = v ** 7 * (0.075 * Math.sin(angle * 9 + variant) + 0.055 * Math.sin(angle * 17));
      const sag = Math.sin(angle) * 0.045 * (1 - v);
      const shade = 0.82 - v * 0.34 + fold * 0.065;
      const stain = 0.1 * spot(u, v, 0.68, 0.66, 0.12, 0.25);
      return {
        position: [
          Math.sin(angle) * r + v * v * 0.07,
          0.53 - v * 1.47 + hem + sag,
          Math.cos(angle) * r * 0.68 - v * v * 0.095,
        ],
        color: [shade * 0.91 - stain, shade - stain, shade * 0.88 - stain],
      };
    },
    (column, row) =>
      row >= rows - 3 &&
      ((column + variant * 7) % 19 < 2 || (row === rows - 1 && column % 7 === 0)),
  );
}

/** Open-front cowl: a drape around the skull, not a solid black sphere. */
export function spiritCowl(variant: number, detailed = true): SpiritSurface {
  return surface(detailed ? 48 : 32, detailed ? 16 : 12, (u, v) => {
    const opening = 0.83 * Math.min(1, v * 4);
    const angle = opening + u * (tau - opening * 2);
    const radius = Math.sin((Math.min(1, v * 5) * Math.PI) / 2) * (0.23 + v * 0.08);
    const fold = Math.sin(angle * 13 + v * 7 + variant) * 0.01;
    return {
      position: [
        Math.sin(angle) * (radius + fold) - (1 - v) * 0.055,
        1.105 - v * 0.83 + v ** 5 * Math.sin(angle * 5) * 0.04,
        Math.cos(angle) * (radius * 0.91 + fold) + 0.008,
      ],
      color: [0.4 - v * 0.06, 0.46 - v * 0.06, 0.4 - v * 0.06],
    };
  });
}

/** Sculpt the continuous face around orbital cavities, cheekbones, nose, lips and a crooked jaw. */
export function spiritFace(detailed = true): SpiritSurface {
  return surface(detailed ? 64 : 40, detailed ? 48 : 30, (u, v) => {
    const angle = u * tau,
      polar = v * Math.PI;
    let x = Math.sin(angle) * Math.sin(polar) * 0.192;
    const y = Math.cos(polar) * 0.293;
    const jaw = y < -0.07 ? 1 - (-y - 0.07) * 1.4 : 1;
    x = x * jaw + Math.max(0, -y - 0.08) * 0.12;
    let z = Math.cos(angle) * Math.sin(polar) * 0.17;
    let socket = 0,
      mouth = 0;
    if (Math.cos(angle) > 0) {
      socket = spot(x, y, -0.077, 0.044, 0.049, 0.038) + spot(x, y, 0.077, 0.052, 0.049, 0.038);
      const brow = spot(x, y, -0.076, 0.1, 0.07, 0.028) + spot(x, y, 0.076, 0.108, 0.07, 0.028);
      const cheek =
        spot(x, y, -0.118, -0.035, 0.04, 0.034) + spot(x, y, 0.118, -0.035, 0.04, 0.034);
      const nose = spot(x, y, 0, 0.005, 0.025, 0.083);
      mouth = spot(x, y, 0.012, -0.147 + x * 0.12, 0.07, 0.022);
      const lips = spot(x, y, 0.01, -0.121, 0.072, 0.01) + spot(x, y, 0.012, -0.173, 0.064, 0.014);
      z +=
        -socket * 0.042 +
        brow * 0.021 +
        cheek * 0.028 +
        nose * 0.078 -
        mouth * 0.037 +
        lips * 0.013;
    }
    const hollow = clamp(socket * 0.87 + mouth * 0.91);
    const skin = 0.86 - hollow * 0.71 - Math.max(0, -y) * 0.27;
    return { position: [x, y, z], color: [skin * 0.95, skin, skin * 0.9] };
  });
}

export function spiritSleeve(side: number): SpiritSurface {
  return tube(
    [
      [0, 0, 0],
      [side * 0.045, -0.12, -0.015],
      [side * 0.07, -0.28, 0.015],
      [side * 0.085, -0.43, 0.055],
      [side * 0.09, -0.48, 0.06],
    ],
    [0.145, 0.14, 0.1, 0.115, 0.13],
    20,
  );
}

export function spiritHand(side: number): SpiritSurface {
  const parts = [
    tube(
      [
        [side * 0.085, -0.42, 0.055],
        [side * 0.09, -0.52, 0.07],
        [side * 0.09, -0.6, 0.085],
      ],
      [0.039, 0.035, 0.035],
      10,
    ),
    ellipsoid([side * 0.09, -0.615, 0.08], [0.068, 0.1, 0.036]),
  ];
  for (let finger = 0; finger < 4; finger++) {
    const x = side * (0.035 + finger * 0.036),
      y = -0.66 + Math.abs(finger - 1.3) * 0.014;
    const length = 0.2 - Math.abs(finger - 1.3) * 0.028;
    parts.push(
      tube(
        [
          [x, y, 0.085],
          [x + side * 0.008, y - length * 0.4, 0.11],
          [x + side * 0.006, y - length * 0.8, 0.145],
          [x - side * 0.01, y - length, 0.18],
        ],
        [0.015, 0.0165, 0.012, 0.004],
        8,
      ),
    );
    parts.push(ellipsoid([x + side * 0.008, y - length * 0.4, 0.11], [0.018, 0.022, 0.017], 8, 6));
  }
  parts.push(
    tube(
      [
        [side * 0.035, -0.58, 0.085],
        [side * -0.015, -0.63, 0.12],
        [side * -0.025, -0.7, 0.16],
      ],
      [0.023, 0.02, 0.007],
      8,
    ),
  );
  return combine(parts);
}

/** Ragged overlapping shoulder mantle; a real second surface catches the torch at its edge. */
export function spiritMantle(variant: number): SpiritSurface {
  return surface(48, 8, (u, v) => {
    const angle = u * tau,
      radius = 0.16 + Math.sin((v * Math.PI) / 2) * 0.25;
    return {
      position: [
        Math.sin(angle) * radius,
        0.54 - v * 0.5 + v ** 4 * Math.sin(angle * 9 + variant) * 0.045,
        Math.cos(angle) * radius * 0.7 - 0.015,
      ],
      color: [0.6 - v * 0.12, 0.64 - v * 0.12, 0.55 - v * 0.12],
    };
  });
}
