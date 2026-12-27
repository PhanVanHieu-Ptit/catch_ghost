import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const requireClient = createRequire(new URL('../apps/client/package.json', import.meta.url));
const THREE = await import(
  requireClient.resolve('three').replace('/build/three.cjs', '/build/three.module.js')
);
const { mergeGeometries } = await import(
  requireClient.resolve('three/addons/utils/BufferGeometryUtils.js')
);
const { GLTFExporter } = await import(
  requireClient.resolve('three/addons/exporters/GLTFExporter.js')
);
const {
  Group,
  Bone,
  Skeleton,
  SkinnedMesh,
  Mesh,
  MeshStandardMaterial,
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  SphereGeometry,
  BoxGeometry,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  Matrix4,
  Quaternion,
  Euler,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
  AnimationClip,
} = THREE;

// Texture-free, reproducible original sculpt/rig. Geometry is merged by material,
// not by body part, so the exported skeleton does not require a draw per joint.
function atelier(low = false) {
  const buckets = new Map(),
    materials = new Map();
  const resolution = low ? 10 : 18;
  const material = (name, color, extra = {}) => {
    if (!materials.has(name)) {
      const value = new MeshStandardMaterial({ color, roughness: 0.85, ...extra });
      value.name = name;
      materials.set(name, value);
    }
    return materials.get(name);
  };
  const paint = {
    skin: material('warm-skin', '#bb8b75'),
    blush: material('warm-shadow', '#b87561'),
    hair: material('blue-black-hair', '#202b32'),
    coat: material('rain-teal', '#397e78'),
    seam: material('seam-and-shadow', '#24524f'),
    trim: material('reflective-canvas', '#b8c9b9'),
    ink: material('work-trousers', '#2c3b43'),
    brass: material('aged-brass', '#c99d57', { metalness: 0.35, roughness: 0.55 }),
    leather: material('worn-leather', '#70523c'),
    rubber: material('boot-rubber', '#202a2e'),
    paper: material('ticket-paper', '#decfac'),
    eye: material('eye-white', '#ded8c9', { roughness: 0.45 }),
    iris: material('brown-iris', '#503d32'),
    pupil: material('pupil', '#161f26', { roughness: 0.4 }),
    glow: material('steady-jade', '#9cd2bc', { emissive: '#7ebfa8', emissiveIntensity: 0.6 }),
  };
  function part(
    geometry,
    color,
    position = [0, 0, 0],
    scale = [1, 1, 1],
    joint = 0,
    rotation = [0, 0, 0],
  ) {
    const transform = new Matrix4().compose(
      new Vector3(...position),
      new Quaternion().setFromEuler(new Euler(...rotation)),
      new Vector3(...scale),
    );
    geometry.applyMatrix4(transform);
    geometry.deleteAttribute('uv');
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute(
      'skinIndex',
      new Uint16BufferAttribute(Array.from({ length: count }, () => [joint, 0, 0, 0]).flat(), 4),
    );
    geometry.setAttribute(
      'skinWeight',
      new Float32BufferAttribute(Array.from({ length: count }, () => [1, 0, 0, 0]).flat(), 4),
    );
    if (!buckets.has(color)) buckets.set(color, []);
    buckets.get(color).push(geometry);
  }
  const ellipsoid = (color, p, size, joint = 0, rotation) =>
    part(
      new SphereGeometry(1, resolution, Math.max(8, resolution - 4)),
      color,
      p,
      size,
      joint,
      rotation,
    );
  const box = (color, p, size, joint = 0, rotation) =>
    part(new BoxGeometry(1, 1, 1), color, p, size, joint, rotation);
  function line(color, points, radius, joint = 0) {
    part(
      new TubeGeometry(
        new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
        low ? 8 : 16,
        radius,
        low ? 4 : 6,
        false,
      ),
      color,
      undefined,
      undefined,
      joint,
    );
  }
  // Ring lofts author shoulders, lapels, tapered sleeves and folded trousers.
  function loft(color, rows, joint = 0, offset = [0, 0, 0], start = 0, length = Math.PI * 2) {
    const positions = [],
      indices = [],
      segments = resolution;
    rows.forEach(([y, width, depth, shift = 0], row) => {
      for (let i = 0; i <= segments; i++) {
        const angle = start + (i / segments) * length;
        const fold = 1 + Math.sin(angle * 5 + row * 0.5) * 0.018;
        positions.push(
          offset[0] + Math.sin(angle) * width * fold,
          offset[1] + y,
          offset[2] + Math.cos(angle) * depth * fold + shift,
        );
        if (row < rows.length - 1 && i < segments) {
          const a = row * (segments + 1) + i,
            b = a + segments + 1;
          indices.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    part(geo, color, undefined, undefined, joint);
  }
  function merged(name, skeleton) {
    const geos = [],
      mats = [];
    for (const [mat, list] of buckets) {
      geos.push(mergeGeometries(list, false));
      mats.push(mat);
      for (const geo of list) geo.dispose();
    }
    const geometry = mergeGeometries(geos, true);
    for (const geo of geos) geo.dispose();
    if (!skeleton) {
      geometry.deleteAttribute('skinIndex');
      geometry.deleteAttribute('skinWeight');
    }
    const mesh = skeleton ? new SkinnedMesh(geometry, mats) : new Mesh(geometry, mats);
    mesh.name = name;
    if (skeleton) mesh.bind(skeleton, new Matrix4());
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return mesh;
  }
  return { paint, part, ellipsoid, box, line, loft, merged, resolution };
}

function bone(name, p, parent) {
  const value = new Bone();
  value.name = name;
  value.position.set(...p);
  parent.add(value);
  return value;
}

export function buildMaiKhue(low = false) {
  const model = new Group();
  model.name = 'MaiKhue';
  model.userData = {
    identity: 'mai-khue',
    provenance: 'dh-nightshift-slice-001',
    units: 'metres',
    forward: '+Z',
    collider: 'none',
  };
  const rig = bone('rig', [0, 0, 0], model);
  const spine = bone('spine', [0, 1.05, 0], rig);
  const head = bone('head', [0, 0.62, 0.015], spine);
  const leftArm = bone('leftArm', [-0.265, 0.36, 0], spine);
  const leftForearm = bone('leftForearm', [-0.025, -0.265, 0], leftArm);
  const rightArm = bone('rightArm', [0.265, 0.36, 0], spine);
  const rightForearm = bone('rightForearm', [0.025, -0.265, 0], rightArm);
  const leftLeg = bone('leftLeg', [-0.122, 0.93, 0], rig);
  const leftShin = bone('leftShin', [0, -0.41, 0], leftLeg);
  const rightLeg = bone('rightLeg', [0.122, 0.93, 0], rig);
  const rightShin = bone('rightShin', [0, -0.41, 0], rightLeg);
  const bones = [
    rig,
    spine,
    head,
    leftArm,
    leftForearm,
    rightArm,
    rightForearm,
    leftLeg,
    leftShin,
    rightLeg,
    rightShin,
  ];
  model.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  skeleton.calculateInverses();
  const { paint: c, part, ellipsoid, box, line, loft, merged, resolution } = atelier(low);

  // A fitted jacket with shoulder yoke, waist, uneven hem and visible front opening.
  loft(
    c.coat,
    [
      [0.89, 0.227, 0.126],
      [0.97, 0.211, 0.126],
      [1.08, 0.183, 0.12],
      [1.25, 0.218, 0.134],
      [1.38, 0.253, 0.122],
      [1.45, 0.185, 0.1],
    ],
    1,
  );
  loft(
    c.ink,
    [
      [0.82, 0.19, 0.123],
      [0.97, 0.208, 0.126],
      [1.07, 0.185, 0.12],
    ],
    1,
  );
  ellipsoid(c.skin, [0, 1.505, 0.01], [0.069, 0.105, 0.068], 2);
  // The hood rests behind the neck instead of hiding the face.
  part(
    new TorusGeometry(0.119, 0.043, 8, resolution, Math.PI * 1.65),
    c.seam,
    [0, 1.439, -0.005],
    [1, 0.75, 1],
    1,
    [Math.PI / 2, 0, 0.6],
  );
  for (const side of [-1, 1]) {
    box(c.seam, [side * 0.078, 1.36, 0.13], [0.085, 0.16, 0.012], 1, [0.05, 0, side * -0.35]);
    box(c.trim, [side * 0.146, 1.235, 0.133], [0.085, 0.018, 0.01], 1);
    box(c.seam, [side * 0.132, 1.1, 0.132], [0.09, 0.09, 0.015], 1, [0, 0, side * -0.1]);
    box(c.coat, [side * 0.13, 1.148, 0.145], [0.105, 0.025, 0.018], 1, [0, 0, side * -0.1]);
    line(
      c.brass,
      [
        [side * 0.055, 1.44, 0.12],
        [side * 0.037, 1.31, 0.155],
        [side * 0.019, 1.22, 0.15],
      ],
      0.004,
      1,
    );
  }
  line(
    c.brass,
    [
      [0, 0.96, 0.135],
      [0.005, 1.12, 0.136],
      [0, 1.29, 0.145],
    ],
    0.0045,
    1,
  );
  box(c.paper, [-0.128, 1.3, 0.158], [0.057, 0.075, 0.009], 1, [0, 0, -0.12]);
  box(c.ink, [-0.13, 1.315, 0.164], [0.035, 0.013, 0.004], 1);
  box(c.brass, [-0.12, 1.342, 0.164], [0.025, 0.006, 0.004], 1);
  // Asymmetric rain tails and backpack straps make the outline recognizable.
  loft(
    c.coat,
    [
      [0.7, 0.18, 0.09],
      [0.86, 0.214, 0.115],
      [0.97, 0.208, 0.12],
    ],
    1,
    [0, 0, -0.035],
    Math.PI / 2,
    Math.PI,
  );
  for (const side of [-1, 1]) {
    line(
      c.leather,
      [
        [side * 0.18, 1.38, 0.06],
        [side * 0.15, 1.27, 0.146],
        [side * 0.115, 1.02, 0.14],
      ],
      0.017,
      1,
    );
    box(c.brass, [side * 0.135, 1.15, 0.16], [0.033, 0.039, 0.012], 1);
  }
  ellipsoid(c.ink, [0, 1.24, -0.17], [0.165, 0.23, 0.065], 1);
  box(c.leather, [0, 1.01, -0.215], [0.24, 0.025, 0.012], 1);
  part(
    new TorusGeometry(0.095, 0.009, 6, resolution),
    c.brass,
    [-0.23, 1.01, 0.135],
    [0.75, 1, 0.75],
    1,
    [0, 0.2, 0],
  );
  part(
    new TorusGeometry(0.082, 0.008, 6, resolution),
    c.brass,
    [-0.23, 1.01, 0.143],
    [0.75, 1, 0.75],
    1,
  );
  box(c.leather, [0.23, 0.965, 0.035], [0.085, 0.13, 0.115], 1);
  box(c.brass, [0.23, 0.997, 0.099], [0.028, 0.023, 0.009], 1);

  for (const side of [-1, 1]) {
    const arm = side === -1 ? 3 : 5,
      forearm = arm + 1,
      thigh = side === -1 ? 7 : 9,
      shin = thigh + 1;
    const x = side * 0.29;
    loft(
      c.coat,
      [
        [1.14, 0.072, 0.075],
        [1.22, 0.077, 0.08],
        [1.34, 0.09, 0.085],
        [1.4, 0.084, 0.085],
        [1.438, 0.063, 0.069],
        [1.457, 0.025, 0.038],
      ],
      arm,
      [x, 0, 0],
    );
    loft(
      c.coat,
      [
        [0.92, 0.061, 0.065],
        [1.0, 0.068, 0.072],
        [1.08, 0.075, 0.076],
        [1.15, 0.073, 0.075],
      ],
      forearm,
      [x, 0, 0],
    );
    loft(
      c.trim,
      [
        [1.065, 0.076, 0.077],
        [1.087, 0.076, 0.077],
      ],
      forearm,
      [x, 0, 0],
    );
    ellipsoid(c.leather, [x, 0.865, 0.02], [0.06, 0.082, 0.039], forearm);
    ellipsoid(c.leather, [x - side * 0.041, 0.879, 0.052], [0.022, 0.044, 0.022], forearm, [
      0,
      0,
      side * -0.4,
    ]);
    for (let f = 0; f < 3; f++)
      line(
        c.ink,
        [
          [x + (f - 1) * 0.021, 0.84, 0.052],
          [x + (f - 1) * 0.021, 0.81, 0.05],
        ],
        0.0025,
        forearm,
      );
    const lx = side * 0.122;
    loft(
      c.ink,
      [
        [0.52, 0.083, 0.084],
        [0.62, 0.09, 0.094],
        [0.79, 0.111, 0.112],
        [0.92, 0.105, 0.106],
      ],
      thigh,
      [lx, 0, 0],
    );
    loft(
      c.ink,
      [
        [0.17, 0.065, 0.07],
        [0.29, 0.076, 0.08],
        [0.43, 0.078, 0.087],
        [0.53, 0.083, 0.084],
      ],
      shin,
      [lx, 0, 0],
    );
    loft(
      c.leather,
      [
        [0.065, 0.086, 0.13, 0.03],
        [0.13, 0.086, 0.1, 0.015],
        [0.23, 0.073, 0.075],
      ],
      shin,
      [lx, 0, 0],
    );
    ellipsoid(c.leather, [lx, 0.088, 0.072], [0.091, 0.065, 0.154], shin);
    box(c.rubber, [lx, 0.035, 0.055], [0.184, 0.04, 0.3], shin);
    for (let i = 0; i < 3; i++)
      line(
        c.paper,
        [
          [lx - 0.037, 0.12 + i * 0.026, 0.115 - i * 0.024],
          [lx + 0.037, 0.12 + i * 0.026, 0.115 - i * 0.024],
        ],
        0.003,
        shin,
      );
  }
  box(c.ink, [0.29, 0.85, 0.09], [0.065, 0.14, 0.05], 6);
  box(c.glow, [0.29, 0.862, 0.118], [0.045, 0.07, 0.004], 6);
  box(c.brass, [0.29, 0.804, 0.118], [0.028, 0.012, 0.005], 6);
  // One continuous facial surface: jaw, cheekbones, sockets and nose are sculpted
  // into the head, rather than separate intersecting spheres at portrait distance.
  const face = new SphereGeometry(1, low ? 24 : 40, low ? 20 : 32);
  const points = face.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const sy = points.getY(i),
      front = Math.max(0, points.getZ(i));
    const x = points.getX(i) * 0.148 * (1 - Math.max(0, -sy) * 0.24);
    const y = 1.691 + sy * 0.197;
    let z = points.getZ(i) * 0.132 + 0.008;
    if (front > 0) {
      const ridge = Math.exp(-Math.pow(x / 0.019, 2) - Math.pow((y - 1.66) / 0.044, 2));
      const cheeks = Math.exp(
        -Math.pow((Math.abs(x) - 0.075) / 0.042, 2) - Math.pow((y - 1.647) / 0.047, 2),
      );
      const socket = Math.exp(
        -Math.pow((Math.abs(x) - 0.06) / 0.035, 2) - Math.pow((y - 1.711) / 0.024, 2),
      );
      z += front * (ridge * 0.038 + cheeks * 0.008 - socket * 0.009);
    }
    points.setXYZ(i, x, y, z);
  }
  face.computeVertexNormals();
  part(face, c.skin, undefined, undefined, 2);
  for (const side of [-1, 1]) {
    ellipsoid(c.skin, [side * 0.145, 1.667, 0.01], [0.024, 0.044, 0.022], 2);
    ellipsoid(c.blush, [side * 0.151, 1.665, 0.026], [0.012, 0.026, 0.008], 2);
    ellipsoid(c.eye, [side * 0.06, 1.71, 0.125], [0.037, 0.022, 0.01], 2);
    ellipsoid(c.iris, [side * 0.058, 1.709, 0.135], [0.015, 0.019, 0.005], 2);
    ellipsoid(c.pupil, [side * 0.058, 1.709, 0.139], [0.007, 0.014, 0.003], 2);
    ellipsoid(c.eye, [side * 0.058 - 0.004, 1.715, 0.143], [0.0035, 0.004, 0.002], 2);
    line(
      c.hair,
      [
        [side * 0.026, 1.714, 0.132],
        [side * 0.061, 1.73, 0.13],
        [side * 0.093, 1.716, 0.114],
      ],
      0.003,
      2,
    );
  }
  part(
    new SphereGeometry(1, resolution, 10, 0, Math.PI * 2, 0, 1.35),
    c.hair,
    [0, 1.738, 0.0],
    [0.162, 0.167, 0.151],
    2,
  );
  loft(
    c.hair,
    [
      [1.52, 0.153, 0.127, -0.018],
      [1.61, 0.171, 0.145],
      [1.76, 0.161, 0.147],
      [1.82, 0.133, 0.127],
    ],
    2,
    [0, 0, 0],
    0.95,
    Math.PI * 2 - 1.9,
  );
  for (let i = 0; i < (low ? 5 : 9); i++) {
    const t = i / (low ? 4 : 8);
    const points = [
      [0.09 - t * 0.1, 1.867, 0.07],
      [-0.01 - t * 0.08, 1.82 - t * 0.026, 0.14],
      [-0.11 - t * 0.026, 1.72 - t * 0.065, 0.1],
      [-0.14 + t * 0.015, 1.57 - t * 0.025, 0.047],
    ];
    line(c.hair, points, 0.012 + t * 0.001, 2);
  }
  line(
    c.hair,
    [
      [0.1, 1.85, 0.08],
      [0.15, 1.78, 0.09],
      [0.153, 1.67, 0.065],
      [0.14, 1.58, 0.01],
    ],
    0.024,
    2,
  );

  model.add(merged('MaiKhueSkin', skeleton));
  // Small expression meshes are bone attachments, avoiding six full-body morph buffers.
  for (const side of [-1, 1]) {
    const brow = new Mesh(new BoxGeometry(0.067, 0.009, 0.008), c.hair);
    brow.name = side < 0 ? 'browLeft' : 'browRight';
    brow.position.set(side * 0.06, 0.077, 0.107);
    brow.rotation.z = side * -0.1;
    head.add(brow);
  }
  const mouth = new Mesh(new SphereGeometry(1, 12, 8), c.blush);
  mouth.name = 'mouth';
  mouth.position.set(0, -0.071, 0.113);
  mouth.scale.set(0.025, 0.005, 0.005);
  head.add(mouth);
  model.updateMatrixWorld(true);
  return { scene: model, clips: investigatorClips() };
}

export function investigatorClips() {
  const states = [
    'Idle',
    'Walking',
    'Running',
    'Crouching',
    'Jumping',
    'Falling',
    'Interacting',
    'Carrying',
    'Capturing',
    'Hiding',
    'Captured',
    'Incapacitated',
  ];
  return states.map((state) => {
    const moving = state === 'Walking' || state === 'Running',
      hold = state === 'Carrying' || state === 'Capturing';
    const crouch = state === 'Crouching' || state === 'Hiding',
      down = state === 'Captured' || state === 'Incapacitated';
    const duration = state === 'Running' ? 0.48 : state === 'Idle' ? 3.2 : 0.8;
    const amplitude = state === 'Running' ? 0.65 : 0.35,
      times = [0, duration / 2, duration];
    const rotations = (name, values, axis = 'x') =>
      new QuaternionKeyframeTrack(
        name + '.quaternion',
        times,
        values.flatMap((v) =>
          new Quaternion()
            .setFromEuler(new Euler(axis === 'x' ? v : 0, 0, axis === 'z' ? v : 0))
            .toArray(),
        ),
      );
    const pose = (name, value, axis) => rotations(name, [value, value, value], axis);
    return new AnimationClip(state, duration, [
      rotations(
        'leftLeg',
        moving
          ? [amplitude, -amplitude, amplitude]
          : [crouch ? -0.65 : 0, crouch ? -0.65 : 0, crouch ? -0.65 : 0],
      ),
      rotations(
        'rightLeg',
        moving
          ? [-amplitude, amplitude, -amplitude]
          : [crouch ? -0.65 : 0, crouch ? -0.65 : 0, crouch ? -0.65 : 0],
      ),
      pose('leftShin', crouch ? 1.1 : 0),
      pose('rightShin', crouch ? 1.1 : 0),
      rotations(
        'leftArm',
        hold
          ? [-0.78, -0.78, -0.78]
          : moving
            ? [-amplitude * 0.65, amplitude * 0.65, -amplitude * 0.65]
            : [0.025, -0.025, 0.025],
      ),
      rotations(
        'rightArm',
        hold
          ? [-0.78, -0.78, -0.78]
          : state === 'Interacting'
            ? [-0.4, -1.15, -0.4]
            : moving
              ? [amplitude * 0.65, -amplitude * 0.65, amplitude * 0.65]
              : [-0.025, 0.025, -0.025],
      ),
      pose('leftForearm', hold ? -0.7 : -0.08),
      pose('rightForearm', hold ? -0.7 : -0.08),
      pose('rig', down ? 1.18 : crouch ? 0.15 : 0),
      new VectorKeyframeTrack('rig.position', times, [
        0,
        crouch ? -0.25 : down ? -0.24 : 0,
        0,
        0,
        crouch ? -0.25 : down ? -0.24 : state === 'Idle' ? 0.006 : 0,
        0,
        0,
        crouch ? -0.25 : down ? -0.24 : 0,
        0,
      ]),
    ]);
  });
}

export function buildBellSpirit(low = false) {
  const scene = new Group();
  scene.name = 'MaChuong';
  scene.userData = {
    provenance: 'dh-nightshift-slice-001',
    identity: 'ma-chuong',
    collider: 'none',
    forward: '+Z',
  };
  const { paint: c, part, ellipsoid, box, line, merged } = atelier(low);
  // Hollow offset bell segments, suspended tickets and a visible gap: no human shroud.
  const segments = new Group();
  segments.name = 'bellSegments';
  for (let i = 0; i < 4; i++) {
    const y = -0.44 + i * 0.24,
      radius = 0.48 - i * 0.075;
    const a = atelier(low);
    a.loft(
      a.paint.brass,
      [
        [-0.065, radius, radius],
        [0.015, radius * 0.93, radius * 0.93],
        [0.055, radius * 0.83, radius * 0.83],
      ],
      0,
      [0, 0, 0],
      i * 0.52,
      Math.PI * 1.65,
    );
    const mesh = a.merged('bellSegment' + i);
    mesh.position.set(Math.sin(i * 1.7) * 0.08, y, 0);
    mesh.rotation.z = (i - 1.5) * 0.08;
    segments.add(mesh);
  }
  scene.add(segments);
  ellipsoid(c.ink, [0, 0.42, 0], [0.17, 0.18, 0.16]);
  part(new TorusGeometry(0.12, 0.024, 6, 18), c.brass, [0, 0.64, 0]);
  ellipsoid(c.glow, [-0.067, 0.44, 0.152], [0.028, 0.013, 0.015]);
  ellipsoid(c.glow, [0.067, 0.44, 0.152], [0.028, 0.013, 0.015]);
  ellipsoid(c.brass, [0, -0.41, 0], [0.065, 0.11, 0.065]);
  line(
    c.ink,
    [
      [0, 0.3, 0],
      [0.02, 0, 0],
      [0, -0.4, 0],
    ],
    0.016,
  );
  for (let i = 0; i < 7; i++) {
    const x = Math.sin(i * 2.1) * 0.34,
      z = Math.cos(i * 2.1) * 0.3;
    line(
      c.ink,
      [
        [x * 0.6, 0.22, z],
        [x, -0.15, z],
        [x * 1.2, -0.72 - (i % 3) * 0.1, z],
      ],
      0.004,
    );
    box(c.paper, [x * 1.2, -0.76 - (i % 3) * 0.1, z], [0.1, 0.22, 0.009], 0, [
      0.12,
      i * 0.7,
      0.12 * (i - 3),
    ]);
    for (let j = 0; j < 3; j++)
      box(c.ink, [x * 1.2, -0.71 - (i % 3) * 0.1 - j * 0.035, z + 0.007], [0.053, 0.009, 0.004]);
  }
  scene.add(merged('BellFrame'));
  return { scene, clips: [] };
}

export function buildTicketCabinet(low = false) {
  const scene = new Group();
  scene.name = 'TicketCabinet';
  scene.userData = {
    provenance: 'dh-nightshift-slice-001',
    bounds: [3.6, 2.1, 1.1],
    collider: 'existing-cover-shelf',
    originDescription: 'ground-centre',
  };
  const { paint: c, box, merged } = atelier(low);
  box(c.seam, [0, 1.05, 0], [3.6, 2.1, 1.1]);
  for (const side of [-1, 1]) {
    const rows = low ? 3 : 5,
      columns = low ? 6 : 10;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < columns; col++) {
        const x = -1.79 + ((col + 0.5) * 3.58) / columns,
          y = 0.05 + ((row + 0.5) * 1.95) / rows,
          z = side * 0.52;
        box(
          (row + col) % 4 === 0 ? c.leather : c.ink,
          [x, y, z],
          [3.58 / columns - 0.02, 1.95 / rows - 0.025, 0.012],
        );
        box(c.brass, [x, y + 0.018, z + side * 0.009], [0.135, 0.07, 0.008]);
        box(c.paper, [x, y + 0.018, z + side * 0.015], [0.108, 0.042, 0.004]);
        box(c.brass, [x, y - 0.095, z + side * 0.018], [0.1, 0.018, 0.018]);
      }
    box(c.leather, [0, 2.07, 0], [3.6, 0.06, 1.1]);
  }
  scene.add(merged('TicketDrawers'));
  return { scene, clips: [] };
}

// GLTFExporter uses FileReader for the binary container even without images.
// Keep this adapter local to this Node-only generator; no browser polyfill ships.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      void blob.arrayBuffer().then((result) => {
        this.result = result;
        this.onloadend?.();
      });
    }
  };
}

export async function exportNightshiftModel(factory, low = false) {
  const { scene, clips } = factory(low);
  const binary = await new GLTFExporter().parseAsync(scene, {
    binary: true,
    trs: true,
    animations: clips,
  });
  const geometries = new Set(),
    materials = new Set(),
    skeletons = new Set();
  scene.traverse((object) => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material])
      materials.add(material);
    if (object.isSkinnedMesh) skeletons.add(object.skeleton);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
  return Buffer.from(binary);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const check = process.argv.includes('--check');
  const folder = new URL('../apps/client/public/assets/models/nightshift/', import.meta.url);
  if (!check) await mkdir(folder, { recursive: true });
  for (const [name, factory] of [
    ['mai-khue', buildMaiKhue],
    ['ma-chuong', buildBellSpirit],
    ['ticket-cabinet', buildTicketCabinet],
  ]) {
    for (const low of [false, true]) {
      const filename = name + (low ? '-low' : '') + '.glb';
      const bytes = await exportNightshiftModel(factory, low);
      if (check) {
        const actual = await readFile(new URL(filename, folder));
        if (!actual.equals(bytes)) throw new Error('Stale nightshift asset: ' + filename);
      } else await writeFile(new URL(filename, folder), bytes);
      console.log(`${check ? 'Verified' : 'Generated'} ${filename}: ${bytes.length} bytes`);
    }
  }
}
