// Software rasterizer for devices where WebGL is disabled. Babylon still drives the
// scene graph, picked rays, skeletons and face morphs.
export async function textures(bytes) {
  const data = new DataView(bytes.buffer),
    length = data.getUint32(12, true);
  const doc = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, 20 + length)),
  );
  const maps = {};
  await Promise.all(
    doc.materials.map(async (m) => {
      const slot = m.pbrMetallicRoughness.baseColorTexture;
      if (!slot) return;
      const img = doc.images[doc.textures[slot.index].source];
      const view = doc.bufferViews[img.bufferView],
        start = length + 28 + (view.byteOffset || 0);
      const bitmap = await createImageBitmap(
        new Blob([bytes.subarray(start, start + view.byteLength)], {
          type: img.mimeType,
        }),
      );
      const can = document.createElement("canvas");
      can.width = bitmap.width;
      can.height = bitmap.height;
      const c = can.getContext("2d");
      c.drawImage(bitmap, 0, 0);
      maps[m.name] = c.getImageData(0, 0, can.width, can.height);
      bitmap.close();
    }),
  );
  return maps;
}
export function software(B, canvas, scene, cam, meeting, lite) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let w, h, frame, zBuffer, pixels;
  const vps = new WeakMap(),
    shade = new WeakMap();
  function draw(m) {
    const mat = m.material;
    if (!mat || !m.isEnabled() || !m.isVisible || !m.getTotalVertices()) return;
    m.computeWorldMatrix(true);
    m.skeleton?.prepare(true);
    const points = m.skeleton
      ? m.getPositionData(true, true)
      : m.getVerticesData("position");
    const indices = m.getIndices(),
      uv = m.getVerticesData("uv");
    const world = m.getWorldMatrix(),
      t = world.multiply(scene.getTransformMatrix()).m;
    const tex = mat.cpuMap;
    let rgb = shade.get(mat);
    if (!rgb) {
      const c = mat.diffuseColor || mat.albedoColor || B.Color3.White();
      rgb =
        mat.emissiveColor?.r > 0.9
          ? [255, 187, 50]
          : [c.r * 255, c.g * 255, c.b * 255];
      shade.set(mat, rgb);
    }
    let p = vps.get(m);
    if (!p) {
      p = new Float32Array(points.length);
      vps.set(m, p);
    }
    for (let i = 0; i < p.length; i += 3) {
      const x = points[i],
        y = points[i + 1],
        z = points[i + 2],
        q = t[3] * x + t[7] * y + t[11] * z + t[15];
      p[i] = (1 + (t[0] * x + t[4] * y + t[8] * z + t[12]) / q) * w * 0.5;
      p[i + 1] = (1 - (t[1] * x + t[5] * y + t[9] * z + t[13]) / q) * h * 0.5;
      p[i + 2] = q;
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3;
      const x = p[a],
        y = p[a + 1],
        bx = p[b],
        by = p[b + 1],
        cx = p[c],
        cy = p[c + 1];
      if (p[a + 2] < 0.03 || p[b + 2] < 0.03 || p[c + 2] < 0.03) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(x, bx, cx))),
        x1 = Math.min(w - 1, Math.floor(Math.max(x, bx, cx)));
      if (x0 > x1) continue;
      const y0 = Math.max(0, Math.ceil(Math.min(y, by, cy))),
        y1 = Math.min(h - 1, Math.floor(Math.max(y, by, cy)));
      if (y0 > y1) continue;
      const det = (by - cy) * (x - cx) + (cx - bx) * (y - cy);
      if (Math.abs(det) < 0.00001) continue;
      const ia = indices[i] * 2,
        ib = indices[i + 1] * 2,
        ic = indices[i + 2] * 2;
      const A = 1 / p[a + 2],
        D = 1 / p[b + 2],
        E = 1 / p[c + 2];
      const sh = m.skeleton ? 1.04 : 1;
      for (let j = y0; j <= y1; j++)
        for (let k = x0; k <= x1; k++) {
          const u = ((by - cy) * (k - cx) + (cx - bx) * (j - cy)) / det;
          if (u < -0.0001) continue;
          const v = ((cy - y) * (k - cx) + (x - cx) * (j - cy)) / det,
            r = 1 - u - v;
          if (v < -0.0001 || r < -0.0001) continue;
          const at = j * w + k,
            Z = u * A + v * D + r * E;
          if (Z <= zBuffer[at]) continue;
          let rr = rgb[0],
            gg = rgb[1],
            bb = rgb[2];
          if (tex && uv) {
            const xx = (uv[ia] * u * A + uv[ib] * v * D + uv[ic] * r * E) / Z;
            const yy =
              (uv[ia + 1] * u * A + uv[ib + 1] * v * D + uv[ic + 1] * r * E) /
              Z;
            const tx = mat.clamped
                ? Math.max(0, Math.min(0.999999, xx))
                : xx - Math.floor(xx),
              ty = mat.clamped
                ? Math.max(0, Math.min(0.999999, yy))
                : yy - Math.floor(yy);
            const ix =
              (((ty * tex.height) | 0) * tex.width + ((tx * tex.width) | 0)) *
              4;
            if (tex.data[ix + 3] < 95) continue;
            rr = tex.data[ix];
            gg = tex.data[ix + 1];
            bb = tex.data[ix + 2];
          }
          zBuffer[at] = Z;
          const jx = at * 4;
          if (mat.alpha < 1) {
            rr = pixels[jx] * 0.74;
            gg = pixels[jx + 1] * 0.74;
            bb = pixels[jx + 2] * 0.74;
          }
          pixels[jx] = rr * sh;
          pixels[jx + 1] = gg * sh;
          pixels[jx + 2] = bb * sh;
          pixels[jx + 3] = 255;
        }
    }
  }
  return {
    resize() {
      w = canvas.width = lite
        ? 440
        : Math.min(meeting ? 760 : 840, Math.max(480, canvas.clientWidth));
      h = canvas.height = Math.round(
        (w * canvas.clientHeight) / Math.max(1, canvas.clientWidth),
      );
      frame = ctx.createImageData(w, h);
      pixels = frame.data;
      zBuffer = new Float32Array(w * h);
    },
    render() {
      scene.updateTransformMatrix(true);
      pixels.fill(235);
      zBuffer.fill(0);
      for (const m of scene.meshes) draw(m);
      ctx.putImageData(frame, 0, 0);
    },
    pick(e) {
      const r = canvas.getBoundingClientRect();
      const ray = B.Ray.CreateNew(
        ((e.clientX - r.left) * w) / r.width,
        ((e.clientY - r.top) * h) / r.height,
        w,
        h,
        B.Matrix.Identity(),
        cam.getViewMatrix(),
        cam.getProjectionMatrix(),
      );
      const hit = scene.pickWithRay(ray);
      scene.onPointerDown?.(e, hit);
    },
  };
}
