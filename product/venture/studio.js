import { paths } from "./routes.js";
import { layout, lens } from "./sets.js";
import { castFor } from "./profiles.js";
import { prepare, buildSet, photographicActor } from "./scenery.js";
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
  return BABYLON;
}
export function studio({
  failed,
  lite,
  host,
  s,
  art,
  t,
  talk,
  lip,
  notice,
  position = [0, -1.1],
  onPlace = () => {},
  status = () => "",
}) {
  const cast = castFor(s).slice(0, 7),
    roster = cast.map((p) => p.avatar);
  let dead = false,
    runtime,
    scene,
    observer,
    cam,
    chosen = 0,
    actors = [],
    time = 0,
    zoom = 1,
    targetZoom = 1;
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
  if (!map.valid(pos)) pos = [0, -1.1];
  const canvas = document.createElement("canvas"),
    label = document.createElement("span");
  canvas.className = "vx-viewport";
  canvas.setAttribute(
    "aria-label",
    t(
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
  function sit() {
    if (seat !== -1 || targetSeat !== -1) {
      targetSeat = -1;
      path = [];
      return;
    }
    route(approach, 0);
  }
  const keys = new Set();
  function key(e) {
    if (e.type === "keyup") {
      keys.delete(e.key.toLowerCase());
      return;
    }
    if (
      dead ||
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
    const active = !["off", "denied", "error", "unsupported"].includes(state);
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
  button("−", () => (targetZoom = Math.max(1, targetZoom - 0.16)));
  button("+", () => (targetZoom = Math.min(1.85, targetZoom + 0.16)));
  chairButton = button(t("의자에 앉기", "Sit down"), sit);
  button(t("인사", "Wave"), () => act("wave", 2.7));
  button(t("발표", "Present"), () => act("present", 6));
  button(t("내 자리", "Desk"), () => route([set.reverse ? -1.1 : 1.1, 0.75]));
  button(t("작업 구역", "Project area"), () => route([0, 1.42]));
  camButton = button(t("내 동작 따라 하기", "Mirror my movements"), () => {
    heading = Math.PI;
    mocap.start();
  });
  controls.append(captureText);
  mocap.stop();
  document.addEventListener("keydown", key);
  document.addEventListener("keyup", key);
  window.addEventListener("blur", reset);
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
      prepare([art, "people", "founders"]),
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
    buildSet(B, scene, cpu, pictures.get(art), set);
    const raster = cpu?.software(B, canvas, scene, cam, lite);
    if (raster) canvas.addEventListener("pointerdown", raster.pick);
    cam.setTarget(new V(0, 0.78, 0));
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
    function add(i) {
      const [x, z] = i === 0 ? pos : people[i - 1];
      const person = photographicActor(
        B,
        scene,
        cpu,
        pictures,
        roster[i],
        i,
        x,
      );
      actors[i] = person;
      person.root.position.set(x, 0, z);
      const tag = document.createElement(i ? "button" : "span");
      tag.className = "vx-id" + (i ? "" : " owner");
      tag.textContent = i
        ? s.staff[i - 1].name + status(s.staff[i - 1])
        : cast[0].name;
      if (i) {
        tag.type = "button";
        tag.onclick = () => talk(i - 1);
      }
      host.append(tag);
      tags[i] = tag;
      person.animate(0.04, "idle", null, null, false);
      if (!i) label.remove();
    }
    scene.onPointerDown = (e, hit) => {
      const meta = hit.pickedMesh?.metadata;
      if (meta?.seat != null) sit();
      else if (meta?.actor > 0) talk(meta.actor - 1);
      else if (meta?.floor) route([hit.pickedPoint.x, hit.pickedPoint.z]);
      else if (meta?.desk)
        notice(
          t("책상 앞의 빈 바닥을 누르세요.", "Tap the floor beside the desk."),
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
      const moving = move(dt),
        speech = lip();
      zoom += (targetZoom - zoom) * (1 - Math.exp(-8 * dt));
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
      for (const [i, h] of actors.entries()) {
        if (!h) continue;
        const me = !i,
          speaking = i === chosen ? speech : null;
        if (me) {
          const slide = seated * seated * (3 - 2 * seated);
          h.root.position.set(
            pos[0] + (anchor[0] - pos[0]) * slide,
            0,
            pos[1] + (anchor[1] - pos[1]) * slide,
          );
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
                : me
                  ? "idle"
                  : (time + i * 5) % 21 < 3
                    ? "wave"
                    : (time + i * 4) % 23 < 6
                      ? "present"
                      : "idle";
        h.animate(
          dt,
          mode,
          speaking,
          me ? mocap.read() : null,
          me ? seated : 0,
          me ? Math.sin(heading) : 0,
        );
      }
      if (raster) raster.render();
      else scene.render();
      const view = cam.viewport.toGlobal(
        canvas.clientWidth,
        canvas.clientHeight,
      );
      tags.forEach((tag, i) => {
        const p = actors[i].head().add(new V(0, 0.042, 0));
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
    runtime.runRenderLoop(() => {
      try {
        render();
      } catch (e) {
        fail(e);
      }
    });
    add(0);
    for (let i = 1; i < roster.length && !dead; i++)
      try {
        add(i);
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
  return { controls, dispose, choose };
}
