import { cut, landmarks } from "./profiles.js";
import { prepare } from "./scenery.js";

// One camera angle, two seats. The founder stays in frame while the other
// seat follows the agenda. No stock meeting portraits or substitute models.
export function meetingView(host, cast, room, mouth) {
  const backdrop = document.createElement("div");
  backdrop.className = "vx-meeting-room";
  backdrop.style.backgroundImage =
    "url(" + new URL("./art/" + room + ".webp", import.meta.url).href + ")";
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 490;
  canvas.setAttribute("role", "img");
  host.append(backdrop, canvas);
  const ctx = canvas.getContext?.("2d");
  let active = 0,
    images,
    request,
    dead = false,
    last = 0;
  const reduced = globalThis.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  function draw(index, side, time) {
    const id = cast[index].avatar;
    const [file, x, y, w, h] = cut(id),
      [mx, my, look] = landmarks[id];
    const speaking = index === active,
      voice = speaking ? mouth() : null;
    const scale = (speaking ? 1020 : 940) / h;
    const dy = reduced
      ? 0
      : Math.sin(time * 1.7 + index) * 2 + (voice?.open || 0) * 4;
    ctx.save();
    ctx.translate(540 + side * 217, 50 + dy);
    ctx.scale(side ? -side * look * scale : scale, scale);
    ctx.translate(-w / 2, 0);
    const img = images.get(file);
    ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    if (voice?.open > 0.025) {
      // Move the lower lip in the same source pixels as the face.
      const rx = h * (0.019 + 0.006 * voice.wide - 0.005 * voice.round),
        ry = h * 0.008 * voice.open;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(mx, my, rx, ry + h * 0.01, 0, 0, 2 * Math.PI);
      ctx.clip();
      ctx.drawImage(
        img,
        x + mx - rx,
        y + my,
        2 * rx,
        h * 0.014,
        mx - rx,
        my + ry,
        2 * rx,
        h * 0.014,
      );
      ctx.fillStyle = "rgba(60,22,22,.78)";
      ctx.beginPath();
      ctx.ellipse(mx, my, rx * 0.84, ry, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function paint(time) {
    if (!images || dead) return;
    ctx.clearRect(0, 0, 1080, 490);
    draw(0, active ? -1 : 0, time / 1000);
    if (active) draw(active, 1, time / 1000);
  }
  function tick(time) {
    if (dead) return;
    if (time - last >= 40) {
      paint(time);
      last = time;
    }
    request = requestAnimationFrame(tick);
  }
  if (ctx)
    prepare([...new Set(cast.map((p) => cut(p.avatar)[0]))])
      .then((pictures) => {
        if (dead) return;
        images = pictures;
        tick(performance.now());
      })
      .catch(() => {
        if (!dead)
          canvas.replaceWith(
            document.createTextNode(canvas.getAttribute("aria-label")),
          );
      });
  return {
    focus(i) {
      active = i;
      canvas.setAttribute(
        "aria-label",
        (i ? [cast[0], cast[i]] : [cast[0]])
          .map((p) => p.name + " · " + p.job)
          .join(" / "),
      );
      paint(performance.now());
    },
    dispose() {
      dead = true;
      if (request) cancelAnimationFrame(request);
    },
  };
}
