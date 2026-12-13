import { paths } from "./routes.js";
import { layout, lens } from "./sets.js";
import { displayName } from "./profiles.js";
import { prepare, buildSet, photographicActor } from "./scenery.js";
import { modelURL, poses, rig } from "./rig.js";
import { capture } from "./capture.js";
const url = (n) => new URL(n, import.meta.url).href;
const scripts = new Map();
function script(src) {
  if (!scripts.has(src))
    scripts.set(
      src,
      new Promise((ok, fail) => {
        const tag = document.createElement("script");
        tag.src = url(src);
        tag.onload = ok;
        tag.onerror = () => {
          scripts.delete(src);
          fail(Error("3D runtime"));
        };
        document.head.append(tag);
      }),
    );
  return scripts.get(src);
}
async function engine() {
  if (!globalThis.BABYLON) await script("../../module4/vendor/babylon.js");
  if (!BABYLON.SceneLoader.IsPluginForExtensionAvailable(".glb"))
    await script("../../module4/assets/humans/babylonjs.loaders.min.js");
  return BABYLON;
}
export function studio({
  failed,
  motion,
  lite,
  host,
  s,
  art,
  t,
  talk,
  lip,
  notice,
  meeting = false,
  position = [0, -1.1],
  onPlace = () => {},
  status = () => "",
}) {
  const roster = meeting
    ? [0, 10, 9, 8, 7, 6]
    : [s.avatar, ...s.staff.slice(0, 6).map((p) => p.avatar)];
  let dead = false,
    runtime,
    scene,
    observer,
    cam,
    chosen = 0,
    actors = [],
    time = 0,
    zoom = 1;
  let pos = position,
    heading = Math.PI,
    path = [],
    seat = -1,
    targetSeat = -1,
    seated = 0,
    gesture = "",
    until = 0;
  const set = layout(s.sector, s.staff.length),
    { people, approach, seat: anchor } = set;
  const map = paths(set.colliders);
  let liveRig, loadingRig, portrait;
  async function perform(fn) {
    if (motion || liveRig) {
      fn();
      return;
    }
    if (!actors[0]) return;
    if (!loadingRig) {
      label.textContent = t("3D 동작 준비 중…", "Preparing 3D motion…");
      host.append(label);
      loadingRig = loadRig()
        .then((actor) => {
          if (dead || !actor) return;
          liveRig = actor;
          liveRig.root.setEnabled(false);
        })
        .catch(() => {
          loadingRig = null;
          if (!dead)
            notice(t("동작을 불러오지 못했습니다.", "Motion unavailable."));
        })
        .finally(() => label.remove());
    }
    await loadingRig;
    if (liveRig && !dead) fn();
  }
  let loadRig,
    tracking = false;
  if (!map.valid(pos)) pos = [0, -1.1];
  const canvas = document.createElement("canvas"),
    label = document.createElement("span");
  canvas.className = "vx-viewport";
  canvas.setAttribute(
    "aria-label",
    meeting
      ? t("3D 경영회의", "3D meeting")
      : t(
          "3D 사무실 · 바닥 터치 또는 방향키",
          "3D office · tap floor or use arrows",
        ),
  );
  label.className = "vx-loading";
  label.textContent = t("3D 공간 준비 중…", "Loading 3D…");
  const controls = document.createElement("div");
  controls.className = "vx-row vx-controls";
  host.append(canvas, label);
  const tags = [];
  function button(title, fn) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = title;
    b.onclick = fn;
    controls.append(b);
    return b;
  }
  function route(to, chair = -1) {
    const points = map.route(pos, to);
    if (!points.length) {
      notice(t("빈 바닥을 선택하세요.", "Choose a clear spot on the floor."));
      return;
    }
    gesture = "";
    targetSeat = chair;
    path = points;
  }
  function sit(i) {
    if (seat !== -1 || targetSeat !== -1) {
      targetSeat = -1;
      path = [];
      return;
    }
    perform(() => route(approach, 0));
  }
  const keys = new Set();
  function key(e) {
    if (e.type === "keyup") {
      keys.delete(e.key.toLowerCase());
      return;
    }
    if (
      dead ||
      meeting ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest?.("input, textarea, select, [contenteditable]")
    )
      return;
    const k = e.key.toLowerCase();
    if (
      ![
        "w",
        "a",
        "s",
        "d",
        "arrowleft",
        "arrowright",
        "arrowup",
        "arrowdown",
      ].includes(k)
    )
      return;

    e.preventDefault();
    keys.add(k);
    path = [];
    targetSeat = -1;
    gesture = "";
    if (!e.repeat && seat === -1) manual(0.055);
  }
  function manual(dt) {
    const down = (a, b) => +(keys.has(a) || keys.has(b));
    const x = down("d", "arrowright") - down("a", "arrowleft"),
      z = down("w", "arrowup") - down("s", "arrowdown");
    if (!x && !z) return false;
    const d = (dt * 2) / Math.hypot(x, z);
    for (const p of [
      [pos[0] + x * d, pos[1] + z * d],
      [pos[0] + x * d, pos[1]],
      [pos[0], pos[1] + z * d],
    ])
      if ((p[0] !== pos[0] || p[1] !== pos[1]) && map.clear(pos, p)) {
        heading = Math.atan2(p[0] - pos[0], p[1] - pos[1]);
        pos = p;
        return true;
      }
    return false;
  }
  function reset() {
    keys.clear();
  }
  const captureText = document.createElement("small");
  let camButton, chairButton;
  const mocap = capture((state) => {
    if (!camButton) return;
    const active = (tracking = ![
      "off",
      "denied",
      "error",
      "unsupported",
    ].includes(state));
    camButton.textContent = active
      ? t("카메라 끄기", "Stop camera")
      : t("내 동작 따라 하기", "Mirror my movements");
    camButton.setAttribute("aria-pressed", String(active));
    captureText.textContent = {
      off: t(
        "선택 · 카메라 영상은 이 기기에서만 처리합니다.",
        "Optional · video stays on this device.",
      ),
      loading: t("동작 모델을 불러오는 중…", "Loading motion tracking…"),
      permission: t("카메라 권한을 확인하세요.", "Allow camera access."),
      live: t(
        "동작 인식 중 · 전신을 비추면 다리도 움직여요.",
        "Live · step back for full-body tracking.",
      ),
      align: t(
        "얼굴과 어깨를 카메라 중앙에 맞추세요.",
        "Center your face and shoulders.",
      ),
      denied: t(
        "카메라 접근이 차단됐습니다. 브라우저 권한을 확인하세요.",
        "Camera blocked. Check browser permissions.",
      ),
      unsupported: t(
        "동작 인식에는 WebGL 2와 카메라가 필요합니다.",
        "Tracking requires WebGL 2 and a camera.",
      ),
      error: t(
        "카메라나 동작 모델을 열지 못했습니다. 기본 동작으로 계속합니다.",
        "Camera or model unavailable. Using standard poses.",
      ),
    }[state];
  });
  if (!meeting) {
    button("−", () => (zoom = Math.max(1, zoom - 0.16)));
    button("+", () => (zoom = Math.min(1.85, zoom + 0.16)));
    chairButton = button(t("의자에 앉기", "Sit down"), () => sit(0));
    button(t("인사", "Wave"), () => perform(() => act("wave", 2.7)));
    button(t("발표", "Present"), () => perform(() => act("present", 6)));
    button(t("내 자리", "Desk"), () => route([set.reverse ? -1.1 : 1.1, 0.75]));
    button(t("작업 구역", "Project area"), () => route([0, 1.42]));
    camButton = button(t("내 동작 따라 하기", "Mirror my movements"), () => {
      heading = Math.PI;
      perform(() => mocap.start());
    });
    controls.append(captureText);
    mocap.stop();
    document.addEventListener("keydown", key);
    document.addEventListener("keyup", key);
    window.addEventListener("blur", reset);
  }
  function act(name, duration) {
    path = [];
    targetSeat = -1;
    heading = Math.PI;
    gesture = name;
    until = time + duration;
  }
  function move(dt) {
    if (seat !== -1 && targetSeat !== seat) {
      seated = Math.max(0, seated - dt * 1.8);
      if (seated === 0) seat = -1;
      return false;
    }
    if (seat !== -1) {
      seated = Math.min(1, seated + dt * 1.7);
      heading = Math.PI;
      return false;
    }
    if (keys.size) return manual(dt);
    if (!path.length) return false;
    const dx = path[0][0] - pos[0],
      dz = path[0][1] - pos[1],
      d = Math.hypot(dx, dz);
    if (d > 0.001) heading = Math.atan2(dx, dz);
    if (d <= dt * 2) {
      pos = path.shift();
      if (!path.length) {
        heading = Math.PI;
        seat = targetSeat;
      }
    } else pos = [pos[0] + (dx / d) * dt * 2, pos[1] + (dz / d) * dt * 2];
    return true;
  }
  function choose(i) {
    chosen = i + 1;
    if (i >= 0 && people[i]) {
      const [x, z] = people[i];
      route([x, z - 1.04]);
    }
  }
  function focus(i) {
    chosen = i;
    actors.forEach((a, j) => a?.root.setEnabled(i === j));
  }
  function dispose() {
    dead = true;
    reset();
    mocap.stop();
    observer?.disconnect();
    document.removeEventListener("keydown", key);
    document.removeEventListener("keyup", key);
    window.removeEventListener("blur", reset);
    onPlace(pos);
    runtime?.stopRenderLoop();
    scene?.dispose();
    runtime?.dispose();
    canvas.remove();
    label.remove();
    controls.remove();
    tags.forEach((n) => n.remove());
  }

  async function init() {
    const [B, pictures] = await Promise.all([
      engine(),
      prepare(motion ? [art] : [art, "people", "founders", "gestures"]),
    ]);
    if (dead) return;
    const V = B.Vector3;
    const isGPU =
      canvas.getContext("webgl2", { antialias: true, stencil: true }) ||
      canvas.getContext("webgl", { antialias: true, stencil: true });
    const cpu = !isGPU ? await import("./cpu.js") : null;
    if (dead) return;
    runtime = cpu
      ? new B.NullEngine({
          renderWidth: 840,
          renderHeight: 535,
          textureSize: 512,
          deterministicLockstep: false,
          lockstepMaxSteps: 4,
        })
      : new B.Engine(isGPU, true, {
          preserveDrawingBuffer: false,
          stencil: true,
        });
    if (cpu) {
      runtime.getRenderWidth = () => canvas.width;
      runtime.getRenderHeight = () => canvas.height;
    }
    scene = new B.Scene(runtime);
    scene.clearColor = new B.Color4(0.9, 0.89, 0.85, 1);
    cam = new B.FreeCamera("camera", new V(0, 6.85, -9.2), scene);
    cam.minZ = 0.035;
    cam.fov = 0.75;
    const sky = new B.HemisphericLight("sky", new V(0.15, 1, -0.4), scene);
    sky.groundColor = new B.Color3(0.66, 0.62, 0.57);
    sky.intensity = 1.05;
    const keyLight = new B.DirectionalLight(
      "key",
      new V(0.45, -0.75, 0.5),
      scene,
    );
    keyLight.intensity = 1.12;
    buildSet(B, scene, cpu, pictures.get(art), set, meeting);
    const raster = cpu?.software(B, canvas, scene, cam, meeting, lite);
    if (raster && !meeting) canvas.addEventListener("pointerdown", raster.pick);
    if (meeting) {
      cam.position.set(0, 1.64, -1.38);
      cam.fov = 0.48;
      cam.setTarget(new V(0, 1.52, 0));
    } else cam.setTarget(new V(0, 0.78, 0));
    function resize() {
      if (dead) return;
      if (raster) {
        raster.resize();
        return;
      }
      runtime.setHardwareScalingLevel(
        lite ? 1.6 : Math.max(0.8, canvas.clientWidth / 1150),
      );
      runtime.resize();
    }
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const assets = new Map();
    async function makeRig(i) {
      const library = await poses();
      if (dead) return;
      const id = roster[i];
      if (!assets.has(id))
        assets.set(
          id,
          (async () => {
            if (!cpu) {
              const a = await B.SceneLoader.LoadAssetContainerAsync(
                "",
                modelURL(id),
                scene,
              );
              for (const m of a.materials) {
                m.metallic = 0;
                m.roughness = 0.85;
                m.emissiveColor?.setAll(0.025);
              }
              return a;
            }
            const bytes = new Uint8Array(
              await (await fetch(modelURL(id))).arrayBuffer(),
            );
            if (dead) return;
            const [a, maps] = await Promise.all([
              B.SceneLoader.LoadAssetContainerAsync(
                "",
                bytes,
                scene,
                null,
                ".glb",
              ),
              cpu.textures(bytes),
            ]);
            for (const m of a.materials) m.cpuMap = maps[m.name];
            return a;
          })(),
        );
      const asset = await assets.get(id);
      if (dead) return;
      return rig(B, scene, asset, library, i);
    }
    loadRig = () => makeRig(0);
    async function add(i) {
      const person = motion
        ? await makeRig(i)
        : photographicActor(B, scene, cpu, pictures, roster[i], i);
      if (!person || dead) return;
      if (!i && !motion) portrait = person;
      actors[i] = person;
      person.root.rotation.y = motion ? Math.PI : 0;
      if (meeting)
        person.root.position.y = [0, -0.055, 0, -0.055, 0, -0.055][i] || 0;
      if (meeting) person.root.setEnabled(i === chosen);
      else {
        const [x, z] = i === 0 ? pos : people[i - 1];
        person.root.position.set(x, 0, z);
        const disc = B.MeshBuilder.CreateDisc(
          "contact",
          { radius: 0.31, tessellation: 30 },
          scene,
        );
        disc.rotation.x = Math.PI / 2;
        disc.parent = person.root;
        disc.position.y = 0.023;
        disc.isPickable = false;
        const shade = new B.StandardMaterial("shade", scene);
        shade.diffuseColor = new B.Color3(0.065, 0.12, 0.09);
        shade.alpha = 0.29;
        shade.cpuMap = null;
        disc.material = shade;
        if (!i) {
          const circle = B.MeshBuilder.CreateTorus(
            "you",
            { diameter: 0.83, thickness: 0.045, tessellation: 48 },
            scene,
          );
          circle.position.y = 0.033;
          circle.parent = person.root;
          circle.isPickable = false;
          circle.material = new B.StandardMaterial("gold", scene);
          circle.material.emissiveColor = new B.Color3(1, 0.71, 0.21);
        }
        const tag = document.createElement(i ? "button" : "span");
        tag.className = "vx-id" + (i ? "" : " owner");
        tag.textContent = i
          ? s.staff[i - 1].name + status(s.staff[i - 1])
          : displayName(s);
        if (i) {
          tag.type = "button";
          tag.onclick = () => talk(i - 1);
        }
        host.append(tag);
        tags[i] = tag;
      }
      person.animate(0.04, "idle", null, null, false);
      if (!i) label.remove();
    }
    if (!meeting)
      scene.onPointerDown = (e, hit) => {
        const meta = hit.pickedMesh?.metadata;
        if (meta?.seat != null) sit(meta.seat);
        else if (meta?.actor > 0) talk(meta.actor - 1);
        else if (meta?.floor) route([hit.pickedPoint.x, hit.pickedPoint.z]);
        else if (meta?.desk)
          notice(
            t(
              "책상 앞의 빈 바닥을 누르세요.",
              "Tap the floor beside the desk.",
            ),
          );
      };
    let previous = 0;
    function render() {
      if (dead) return;
      const now = performance.now();
      if ((cpu || lite) && now - previous < (lite ? 75 : 45)) return;
      const dt = Math.min(0.12, (now - previous) / 1000 || 0.016);
      previous = now;
      time += dt;
      const moving = !meeting && move(dt),
        speech = lip();
      if (!meeting) {
        cam.fov = 2 * Math.atan(lens.half / zoom);
        const pan = Math.min(1, (1 - 1 / zoom) * 1.7);
        cam.position.set(0, lens.y, lens.z);
        cam.setTarget(
          new V(pos[0] * pan, lens.y + lens.z * lens.slope, pos[1] * pan),
        );

        const text =
          seat !== -1 || targetSeat !== -1
            ? t("일어서기", "Stand up")
            : t("의자에 앉기", "Sit down");
        if (chairButton.textContent !== text) chairButton.textContent = text;
      }
      if (liveRig) {
        const use = tracking || seat !== -1 || (!!gesture && time < until);
        portrait.root.setEnabled(!use);
        liveRig.root.setEnabled(use);
        actors[0] = use ? liveRig : portrait;
      }
      for (const [i, h] of actors.entries()) {
        if (!h || (meeting && i !== chosen)) continue;
        const me = !meeting && !i,
          speaking = i === chosen ? speech : null;
        if (me) {
          h.root.position.set(
            pos[0] + (anchor[0] - pos[0]) * seated,
            0,
            pos[1] + (anchor[1] - pos[1]) * seated,
          );
          if (h === portrait) {
            if (moving) h.root.scaling.x = Math.sin(heading) < -0.1 ? -1 : 1;
          } else {
            const angle =
              (seat !== -1 ? Math.PI + (set.reverse ? 0.8 : -0.8) : heading) -
              h.root.rotation.y;
            h.root.rotation.y +=
              Math.atan2(Math.sin(angle), Math.cos(angle)) *
              Math.min(1, dt * 13);
          }
        }
        const sitting = me && seat !== -1 && seated > 0.5;
        if (me && moving) gesture = "";
        const mode = sitting
          ? time % 15 > 8
            ? "ponder"
            : "sit"
          : me && moving
            ? "walk"
            : me && time < until
              ? gesture
              : speaking
                ? "talk"
                : meeting || me
                  ? "idle"
                  : (time + i * 5) % 21 < 3
                    ? "wave"
                    : (time + i * 4) % 23 < 6
                      ? "present"
                      : "idle";
        h.animate(dt, mode, speaking, me ? mocap.read() : null, sitting);
      }
      if (raster) raster.render();
      else scene.render();
      if (!meeting) {
        const view = cam.viewport.toGlobal(
          canvas.clientWidth,
          canvas.clientHeight,
        );
        tags.forEach((tag, i) => {
          const p = actors[i]
            .head()
            .add(new V(0, motion || actors[i] === liveRig ? 0.25 : 0.03, 0));
          const a = V.Project(
            p,
            B.Matrix.Identity(),
            scene.getTransformMatrix(),
            view,
          );
          tag.style.left = a.x + "px";
          tag.style.top = a.y + "px";
          tag.hidden = a.z < 0 || a.z > 1;
        });
      }
    }
    runtime.runRenderLoop(() => {
      try {
        render();
      } catch (e) {
        fail(e);
      }
    });
    await add(0);
    for (let i = 1; i < roster.length && !dead; i++)
      try {
        await add(i);
      } catch (e) {
        if (!dead)
          notice(
            t(
              "일부 인물을 로드하지 못했습니다.",
              "A character could not load.",
            ),
          );
      }
  }
  function fail(error) {
    if (dead) return;
    console.warn("3D scene", error);
    dispose();
    failed();
    host.classList.add("vx-lite");
    notice(
      t(
        "3D를 실행할 수 없어 경량 화면으로 전환했습니다.",
        "3D unavailable. Switched to lite view.",
      ),
    );
  }
  init().catch(fail);
  return { controls, dispose, choose, focus };
}
