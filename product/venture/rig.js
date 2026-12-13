const avatarFiles = [
  "business_female_01",
  "business_male_04",
  "business_female_02",
  "business_male_03",
  "business_female_03",
  "business_male_01",
  "Male_Adult_12",
  "Female_Adult_14",
  "Male_Adult_15",
  "Female_Adult_06",
  "Male_Adult_03",
  "Female_Adult_05",
];
const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export function modelURL(index) {
  if (index >= 12) index = [0, 5, 4, 3, 2, 10][index - 12];
  return new URL(
    (index < 6 ? "../../module4/assets/humans/" : "./art/") +
      avatarFiles[index] +
      ".glb",
    import.meta.url,
  ).href;
}
let poseLibrary;
export function poses() {
  return (poseLibrary ??= fetch(new URL("./art/poses.json", import.meta.url))
    .then((r) => r.json())
    .catch((e) => {
      poseLibrary = null;
      throw e;
    }));
}
// Retarget sampled local joint rotations, then solve measured directions in parent space.
export function rig(B, scene, asset, library, idx) {
  const V = B.Vector3,
    Q = B.Quaternion;
  const root = new B.TransformNode("person" + idx, scene);
  const skin = asset.instantiateModelsToScene((n) => n, false, {
    doNotInstantiate: true,
  });
  for (const g of skin.animationGroups) g.stop();
  for (const r of skin.rootNodes) r.parent = root;
  const bones = new Map(
    root
      .getChildTransformNodes()
      .map((n) => [n.name.replace(/^Bip01 /, ""), n]),
  );
  const morphs = [];
  for (const m of root.getChildMeshes()) {
    m.metadata = { actor: idx };
    const manager = m.morphTargetManager;
    if (manager)
      for (let i = 0; i < manager.numTargets; i++)
        morphs.push(manager.getTarget(i));
  }
  const pelvis = bones.get("Bip01");
  if (!pelvis) throw Error("Missing rig");
  const hip = pelvis.position.y;
  const joints = library.names.map((n) => bones.get(n));
  const parent = joints.map((j) => joints.indexOf(j?.parent));
  const dirs = new Map(),
    world = [],
    samples = [];
  const read = (row, i) => Q.FromArray(row, 4 * i + 1).normalize();
  let elapsed = 0,
    last = "",
    phase = 0,
    first = true,
    step = 0;
  const delta = (a, b) => new V(b.x - a.x, a.y - b.y, a.z - b.z);
  function aim(name, child, d) {
    const i = library.names.indexOf(name),
      k = parent[i],
      j = joints[i],
      tip = bones.get(child);
    if (!j || !tip || d.length() < 0.004) return;
    const current = tip.position
      .normalizeToNew()
      .applyRotationQuaternion(world[i]);
    const align = Q.FromUnitVectorsToRef(current, d.normalize(), Q.Identity());
    const target = align.multiply(world[i]);
    samples[i] = k < 0 ? target : world[k].conjugate().multiply(target);
    world[i] = target;
  }
  function drive(frame, lower) {
    const p = frame.pose;
    if (p) {
      for (const [side, l, hand] of [
        ["L", 0, frame.left],
        ["R", 1, frame.right],
      ]) {
        const a = side + " ";
        const target = (bone, next, x, y) => {
          if (
            (p[x]?.visibility ?? 1) > 0.47 &&
            (p[y]?.visibility ?? 1) > 0.47 &&
            p[x] &&
            p[y]
          )
            dirs.set(a + bone, [a + next, delta(p[x], p[y])]);
        };
        target("UpperArm", "Forearm", 11 + l, 13 + l);
        target("Forearm", "Hand", 13 + l, 15 + l);
        if (lower) {
          target("Thigh", "Calf", 23 + l, 25 + l);
          target("Calf", "Foot", 25 + l, 27 + l);
          target("Foot", "Toe0", 27 + l, 31 + l);
        }
        if (hand?.length === 21) {
          dirs.set(a + "Hand", [a + "Finger2", delta(hand[0], hand[9])]);
          for (let i = 0; i < 5; i++)
            dirs.set(a + "Finger" + i, [
              a + "Finger" + i + "1",
              delta(hand[1 + 4 * i], hand[2 + 4 * i]),
            ]);
        }
      }
      if (p[11] && p[12]) {
        const lean = clamp((p[11].y - p[12].y) * 1.6, -0.36, 0.36),
          yaw = clamp((p[12].z - p[11].z) * 1.8, -0.65, 0.65);
        twist("Spine2", Q.RotationYawPitchRoll(yaw, 0, lean));
      }
    }
    if (frame.face) {
      const f = frame.face,
        a = f[33],
        b = f[263],
        n = f[1],
        span = Math.max(0.025, b.x - a.x);
      twist(
        "Head",
        Q.RotationYawPitchRoll(
          clamp(((n.x - a.x) / span - 0.5) * 1.7, -0.75, 0.75),
          clamp(((n.y - a.y) / span - 0.39) * 1.4, -0.48, 0.48),
          clamp(-Math.atan2(b.y - a.y, span), -0.45, 0.45),
        ),
      );
    }
  }
  function twist(name, q) {
    const i = library.names.indexOf(name);
    const chain = [];
    for (let k = parent[i]; k >= 0; k = parent[k]) chain.unshift(k);
    const basis = chain.reduce((a, k) => a.multiply(samples[k]), Q.Identity());
    samples[i] = basis
      .conjugate()
      .multiply(q)
      .multiply(basis)
      .multiply(samples[i]);
  }
  function animate(dt, mode, speech, frame, seat) {
    elapsed += dt;
    if (last !== mode) {
      last = mode;
      phase = mode === "idle" ? idx * 0.63 : 0;
    }
    phase += dt;
    const walking = mode === "walk",
      clip = library.data[mode] || library.data.idle;
    const u = (phase * 10) % (2 * (clip.length - 1)),
      f = Math.min(u, 2 * (clip.length - 1) - u),
      i = Math.floor(f),
      r = f - i;
    const a = clip[i],
      b = clip[Math.min(clip.length - 1, i + 1)];
    const blend = first ? 1 : 1 - Math.exp(-dt * (walking ? 22 : 10));
    let height = (a[0] * (1 - r) + b[0] * r) * 0.0001;
    if (!seat)
      height +=
        hip - library.data[mode === "talk" ? "talk" : "idle"][0][0] * 0.0001;
    for (let j = 0; j < joints.length; j++)
      samples[j] = Q.Slerp(read(a, j), read(b, j), r);
    if (walking) {
      step += dt * 10.4;
      height += 0.024 * Math.abs(Math.sin(step));
      for (const [side, sign] of [
        ["L", 1],
        ["R", -1],
      ]) {
        const swing = sign * Math.sin(step);
        twist(side + " Thigh", Q.RotationAxis(V.Right(), -0.52 * swing));
        twist(
          side + " Calf",
          Q.RotationAxis(
            V.Right(),
            0.11 + 0.66 * Math.max(0, sign * Math.cos(step)),
          ),
        );
        twist(side + " UpperArm", Q.RotationAxis(V.Right(), 0.35 * swing));
      }
    }
    dirs.clear();
    if (frame) drive(frame, !walking && !seat);
    if (frame?.pose && !walking && !seat) {
      const p = frame.pose;
      if (p[27]?.visibility > 0.6 && p[28]?.visibility > 0.6)
        height = clamp(Math.max(p[27].y, p[28].y) + 0.1, 0.43, hip + 0.06);
    }
    pelvis.position.y += (height - pelvis.position.y) * blend;
    for (let j = 0; j < joints.length; j++) {
      const joint = joints[j];
      if (!joint) continue;
      world[j] =
        parent[j] < 0 ? samples[j] : world[parent[j]].multiply(samples[j]);
      const d = dirs.get(library.names[j]);
      if (d) aim(library.names[j], ...d);
      joint.rotationQuaternion ??= Q.Identity();
      Q.SlerpToRef(
        joint.rotationQuaternion,
        samples[j],
        blend,
        joint.rotationQuaternion,
      );
    }
    first = false;
    const shapes = frame?.shapes || {},
      blink = clamp(
        (0.1 - Math.abs(((elapsed + idx * 0.85) % 4.3) - 2.1)) * 12,
      );
    for (const m of morphs) {
      let v = 0;
      if (m.name.includes("JawOpen")) v = speech?.open ?? shapes.jawOpen ?? 0;
      else if (m.name.includes("MouthFunnel"))
        v = speech?.round ?? shapes.mouthFunnel ?? shapes.mouthPucker ?? 0;
      else if (m.name.includes("EyeBlink"))
        v =
          shapes[m.name.includes("Left") ? "eyeBlinkLeft" : "eyeBlinkRight"] ??
          blink;
      else if (m.name.includes("MouthSmile"))
        v =
          shapes[
            m.name.includes("Left") ? "mouthSmileLeft" : "mouthSmileRight"
          ] ?? (mode === "wave" ? 0.6 : 0.09) + (speech?.wide || 0);
      m.influence += (clamp(v) - m.influence) * Math.min(1, dt * 29);
    }
  }
  return {
    root,
    animate,
    head: () => bones.get("Head").getAbsolutePosition(),
    dispose: () => {
      skin.dispose();
      root.dispose();
    },
  };
}
