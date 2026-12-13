import { projectUV } from "./sets.js";
import { cut, landmarks } from "./profiles.js";
const photo = (file) =>
  new URL("./art/" + file + ".webp", import.meta.url).href;
const images = new Map();
async function source(file) {
  if (!images.has(file)) {
    const image = new Image();
    image.src = photo(file);
    images.set(
      file,
      image
        .decode()
        .then(() => image)
        .catch((e) => {
          images.delete(file);
          throw e;
        }),
    );
  }
  return images.get(file);
}
export async function prepare(files) {
  return new Map(
    await Promise.all(files.map(async (file) => [file, await source(file)])),
  );
}
function material(
  B,
  scene,
  cpu,
  img,
  x = 0,
  y = 0,
  w = img.width,
  h = img.height,
  transparent = false,
) {
  const m = new B.StandardMaterial("photographic", scene);
  const tx = new B.DynamicTexture(
    "photo",
    { width: w, height: h },
    scene,
    false,
  );
  const c = tx.getContext();
  c.drawImage(img, x, y, w, h, 0, 0, w, h);
  tx.hasAlpha = transparent;
  tx.wrapU = tx.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  m.disableLighting = true;
  m.emissiveTexture = tx;
  m.specularColor.setAll(0);
  m.diffuseColor.setAll(0);
  if (transparent) {
    m.diffuseTexture = tx;
    m.useAlphaFromDiffuseTexture = true;
    m.transparencyMode = B.Material.MATERIAL_ALPHATEST;
    m.alphaCutOff = 0.32;
  }
  m.backFaceCulling = false;
  tx.update();
  if (cpu) {
    c.clearRect(0, 0, w, h);
    c.translate(0, h);
    c.scale(1, -1);
    c.drawImage(img, x, y, w, h, 0, 0, w, h);
    m.cpuMap = c.getImageData(0, 0, w, h);
    m.clamped = true;
  }
  return m;
}
// Project each room photograph onto a subdivided three-dimensional set. The same
// raised surfaces take clicks, occlude actors and bound movement.
export function buildSet(B, scene, cpu, img, layout) {
  const mat = material(B, scene, cpu, img);
  function patch(origin, u, v, meta, n = 12) {
    const mesh = new B.Mesh("architecture", scene),
      data = new B.VertexData();
    const positions = [],
      uvs = [],
      indices = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const p = origin.map((a, k) => a + (u[k] * i) / n + (v[k] * j) / n);
        positions.push(...p);
        uvs.push(...projectUV(...p));
        const k = j * (n + 1) + i;
        if (i * j) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    data.positions = positions;
    data.uvs = uvs;
    data.indices = indices;
    data.normals = new Array(positions.length).fill(0);
    B.VertexData.ComputeNormals(positions, indices, data.normals);
    data.applyToMesh(mesh);
    mesh.material = mat;
    mesh.metadata = meta;
    mesh.isPickable = !!meta;
  }
  patch([-11, 0, 6], [22, 0, 0], [0, 6, 0], null, 18);
  patch([-11, 0, -5], [22, 0, 0], [0, 0, 11], { floor: true }, 30);
  layout.blocks.forEach(([x, z, w, d, height], i) => {
    // Limit the near-edge depth mask to the base of the furniture so the
    // elevated sightline does not cut off feet in the aisle behind it.
    const chair = i === (layout.reverse ? 1 : 0);
    const h = chair ? 0.008 : i < 2 ? 0.24 : height;
    const meta = chair ? { seat: 0 } : { desk: true };
    const left = x - w / 2,
      front = z - d / 2;
    patch([left, h, front], [w, 0, 0], [0, 0, d], meta);
    patch([left, 0, front], [w, 0, 0], [0, h, 0], meta);
    patch([x < 0 ? left + w : left, 0, front], [0, h, 0], [0, 0, d], meta);
  });
}

const clamp = (a, min = 0, max = 1) => Math.max(min, Math.min(max, a));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
function contact(B, scene, cpu, root) {
  const img = document.createElement("canvas");
  img.width = 128;
  img.height = 128;
  const c = img.getContext("2d");
  const blur = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  blur.addColorStop(0, "rgba(24,20,19,.53)");
  blur.addColorStop(0.48, "rgba(31,22,20,.24)");
  blur.addColorStop(1, "rgba(40,28,23,0)");
  c.fillStyle = blur;
  c.fillRect(0, 0, 128, 128);
  const ground = B.MeshBuilder.CreateGround(
    "contact",
    { width: 1.13, height: 0.78 },
    scene,
  );
  ground.parent = root;
  ground.position.set(0.035, 0.012, 0.03);
  ground.isPickable = false;
  const m = (ground.material = material(
    B,
    scene,
    cpu,
    img,
    0,
    0,
    128,
    128,
    true,
  ));
  m.transparencyMode = B.Material.MATERIAL_ALPHABLEND;
  m.contact = true;
  return ground;
}
// Mesh coordinates are bound to one immutable portrait for the actor's
// lifetime. Increase sampling around the lips without subdividing the room.
export function photographicActor(B, scene, cpu, pictures, id, i, initialX) {
  const root = new B.TransformNode("cast", scene),
    head = new B.TransformNode("head", scene);
  const [file, x, y, w, h] = cut(id);
  const [mx, my, look] = landmarks[id];
  const height = [
    1.79, 1.94, 1.76, 1.86, 1.8, 1.94, 1.86, 1.75, 1.85, 1.74, 1.89, 1.73, 1.72,
    1.82, 1.76, 1.86, 1.71, 1.8,
  ][id];
  const feet = [
    0.965, 0.976, 0.954, 0.963, 0.977, 0.968, 0.986, 0.996, 0.996, 0.986, 0.995,
    0.986, 0.99, 0.99, 0.988, 0.988, 0.989, 0.99,
  ][id];
  const drop = height * feet * 0.48 - 0.43;
  const shadow = contact(B, scene, cpu, root);
  const mesh = new B.Mesh("portrait-" + id, scene);
  mesh.parent = root;
  mesh.metadata = { actor: i };
  mesh.material = material(B, scene, cpu, pictures.get(file), x, y, w, h, true);
  mesh.alwaysSelectAsActiveMesh = true;
  head.parent = root;
  const d = new B.VertexData(),
    binding = [],
    indices = [],
    uvs = [];
  const axis = (n, mid, step) =>
    [
      ...new Set([
        ...Array.from({ length: n + 1 }, (_, i) => i / n),
        mid - step,
        mid,
        mid + step,
      ]),
    ].sort((a, b) => a - b);
  const cols = axis(16, mx / w, 0.031),
    rows = axis(28, my / h, 0.009);
  for (const v of rows)
    for (const u of cols) {
      const k = binding.length,
        side = u < 0.5 ? -1 : 1;
      if (u && v)
        indices.push(
          k - cols.length - 1,
          k - cols.length,
          k,
          k - cols.length - 1,
          k,
          k - 1,
        );
      uvs.push(u, 1 - v);
      const px = ((u - 0.5) * height * w) / h;
      binding.push({
        px,
        py: (feet - v) * height,
        side,
        chest: smooth((0.64 - v) / 0.46),
        neck: smooth((0.25 - v) / 0.09),
        arm:
          smooth((Math.abs(u - 0.5) - 0.105) / 0.18) *
          smooth((v - 0.17) / 0.16) *
          smooth((0.59 - v) / 0.16),
        leg: smooth((v - 0.54) / 0.38),
        thigh: smooth((v - 0.53) / 0.2),
        foot: smooth((v - 0.75) / 0.22),
        lip: Math.exp(
          -(((u - mx / w) / 0.044) ** 2 + ((v - my / h - 0.008) / 0.011) ** 2),
        ),
      });
    }
  const positions = new Float32Array(binding.length * 3);
  d.positions = positions;
  d.indices = indices;
  d.uvs = uvs;
  d.normals = new Float32Array(positions.length);
  for (let j = 2; j < positions.length; j += 3) d.normals[j] = -1;
  d.applyToMesh(mesh, true);
  let time = i * 1.79,
    stride = 0,
    greet = 0,
    present = 0,
    turn = 0;
  const facing = i ? -Math.sign(initialX) * look : 1;
  mesh.scaling.x = facing;
  return {
    root,
    head: () => head.getAbsolutePosition(),
    animate(dt, mode, speech, frame, seat, heading = 0) {
      time += dt;
      const ease = 1 - Math.exp(-dt * 8);
      stride += ((mode === "walk" ? 1 : 0) - stride) * ease;
      greet += ((mode === "wave" ? 1 : 0) - greet) * ease;
      present += ((mode === "present" ? 1 : 0) - present) * ease;
      turn += (heading * stride - turn) * ease;
      const inward = -Math.sign(root.position.x);
      const sitting = smooth(seat),
        swing = Math.sin(time * 9.3) * stride;
      const pose = frame?.pose,
        face = frame?.face,
        shapes = frame?.shapes;
      const jaw = speech?.open ?? shapes?.jawOpen ?? 0;
      const wide = speech?.wide ?? shapes?.mouthSmileLeft ?? 0;
      const round = speech?.round ?? shapes?.mouthPucker ?? 0;
      const nod = face?.[152]
        ? clamp((face[152].y - face[1].y - 0.1) * 0.18, -0.025, 0.025)
        : 0;
      const lean = face?.[1]
        ? clamp((face[1].x - 0.5) * 0.3, -0.065, 0.065)
        : 0;
      const breath =
        (mode === "ponder" ? 0.009 * Math.sin(time * 1.45) : 0) +
        0.007 * Math.sin(time * 2) +
        0.024 * Math.abs(swing);
      // Retarget measured shoulder, wrist and ankle displacements, bounded so a
      // missing joint or an edge-on hand cannot stretch the portrait across the room.
      const limbs = [0, 1].map((k) => {
        const hand = k ? frame?.right : frame?.left;
        const span = hand?.[8]
          ? Math.hypot(hand[8].x - hand[0].x, hand[8].y - hand[0].y)
          : 0;
        const delta = (a, b, axis) => {
          const A = pose?.[a + k],
            B = pose?.[b + k];
          return A && B && A.visibility > 0.47 && B.visibility > 0.47
            ? clamp(B[axis] - A[axis], -0.55, 0.55)
            : 0;
        };
        return {
          reach: 0.13 * delta(11, 15, "x") + 0.05 * delta(11, 13, "x"),
          lift:
            pose?.[15 + k]?.visibility > 0.47
              ? 0.12 * (0.48 - delta(11, 15, "y")) + span * 0.1
              : 0,
          step: stride > 0.02 || seat ? 0 : 0.18 * delta(23, 27, "z"),
        };
      });
      shadow.scaling.x = 1 + 0.18 * Math.abs(swing);
      shadow.isVisible = seat < 0.45;
      mesh.rotation.y = 0.23 * turn + (i ? -0.12 * Math.sign(initialX) : 0);
      let j = 0;
      for (const {
        px,
        py,
        side,
        chest,
        neck,
        arm,
        leg,
        thigh,
        foot,
        lip,
      } of binding) {
        const limb = limbs[side > 0 ? 1 : 0];
        const wave = side > 0 ? greet : 0;
        const step = swing * side;
        const reach =
          limb.reach +
          side * (0.045 * present + 0.035 * wave) +
          0.042 * wave * Math.sin(time * 9);
        const lift =
          limb.lift +
          0.09 * wave +
          0.037 * present * (1 + 0.3 * Math.sin(time * 4));
        positions[j++] =
          px +
          chest * (0.012 * Math.sin(time * 1.4) + 0.034 * turn) +
          neck * lean +
          arm * reach +
          leg * step * turn * 0.12 +
          sitting * inward * (0.29 * thigh + 0.035 * foot) +
          lip *
            (wide - round) *
            0.01 *
            (px > ((mx / w - 0.5) * height * w) / h ? 1 : -1);
        positions[j++] =
          py +
          chest * breath +
          neck * nod +
          arm * lift +
          leg * 0.062 * Math.max(0, step) -
          drop * sitting * (1 - thigh) -
          0.012 * jaw * lip;
        positions[j++] =
          -0.26 * sitting * (thigh + 0.18 * foot) +
          leg * (0.128 * step + limb.step) -
          arm * (0.09 * present + 0.07 * wave) -
          0.018 * neck;
      }
      mesh.updateVerticesData("position", positions, true);
      head.position.y = height * feet + breath + nod - drop * sitting;
      head.computeWorldMatrix(true);
    },
  };
}
