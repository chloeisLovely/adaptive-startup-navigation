import { projectUV } from "./sets.js";
import { cut } from "./profiles.js";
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
export function buildSet(B, scene, cpu, img, layout, meeting) {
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
  if (meeting) return;
  layout.blocks.forEach(([x, z, w, d, height], i) => {
    // Limit the near-edge depth mask to the base of the furniture so the
    // elevated sightline does not cut off feet in the aisle behind it.
    const h = i < 2 ? 0.24 : height;
    const meta = i === (layout.reverse ? 1 : 0) ? { seat: 0 } : { desk: true };
    const left = x - w / 2,
      front = z - d / 2;
    patch([left, h, front], [w, 0, 0], [0, 0, d], meta);
    patch([left, 0, front], [w, 0, 0], [0, h, 0], meta);
    patch([x < 0 ? left + w : left, 0, front], [0, h, 0], [0, 0, d], meta);
  });
}
export function photographicActor(B, scene, cpu, pictures, id, i) {
  const root = new B.TransformNode("cast", scene),
    head = new B.TransformNode("head", scene);
  const [file, x, y, w, h] = cut(id);
  const height = 1.92;
  const plane = B.MeshBuilder.CreatePlane(
    "figure",
    { width: (height * w) / h, height },
    scene,
  );
  plane.parent = root;
  plane.position.y = height / 2;
  plane.metadata = { actor: i };
  plane.material = material(
    B,
    scene,
    cpu,
    pictures.get(file),
    x,
    y,
    w,
    h,
    true,
  );
  head.parent = root;
  head.position.y = height;
  const normal = plane.material,
    steps = [];
  function stance(type) {
    if (!type || id >= 6) {
      plane.material = normal;
      plane.scaling.x = 1;
      return;
    }
    const left = [88, 208, 326, 441, 559, 685][id];
    const width = type === 1 ? 106 : 92;
    // Walking, speaking and note-taking poses on a three-row strip.
    const atlas = pictures.get("gestures"),
      scale = atlas.width / 760;
    const sx = Math.round((left - width / 2) * scale),
      sy = Math.round(((type - 1) * atlas.height) / 3);
    const sw = Math.round(width * scale),
      sh = Math.floor(atlas.height / 3);
    steps[type] ??= material(B, scene, cpu, atlas, sx, sy, sw, sh, true);
    plane.material = steps[type];
    plane.scaling.x = sw / sh / (w / h);
  }
  let phase = i * 1.7;
  return {
    root,
    head: () => head.getAbsolutePosition(),
    animate(dt, mode, speech) {
      phase += dt;
      const walk = mode === "walk",
        speak = !!speech;
      stance(walk ? 1 : speak ? 2 : mode === "present" ? 3 : 0);
      const bob = walk
        ? 0.055 * Math.abs(Math.sin(phase * 10))
        : 0.006 * Math.sin(phase * 2);
      plane.position.y = height / 2 + bob - (id < 6 ? 0.045 : 0.012);
      plane.position.x = walk ? 0.025 * Math.sin(phase * 10) : 0;
      plane.rotation.z = walk
        ? 0.03 * Math.sin(phase * 10)
        : speak
          ? 0.02 * Math.sin(phase * 4)
          : 0.006 * Math.sin(phase);
      plane.scaling.y = 1 + bob * 0.3;
      plane.computeWorldMatrix(true);
      head.computeWorldMatrix(true);
    },
  };
}
