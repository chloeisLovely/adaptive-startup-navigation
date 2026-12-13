// Optional local camera inference. Pin both the loader and its weights before execution.
const base =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/";
const sources = [
  [
    base + "vision_bundle.mjs",
    "3252b10e0fd26c4095e4b6ee545c1c898120b3a3813388ecd4876abe6f1399a9",
    "text/javascript",
  ],
  [
    base + "wasm/vision_wasm_internal.js",
    "4a97e2520ba506c680ecd6ba6acfb146888afa0e2746d57f205352bc6ebb82eb",
    "text/javascript",
  ],
  [
    base + "wasm/vision_wasm_internal.wasm",
    "f00ec4731faa23b3e714d00e88d4d10e2df5c0a427d3a2b4ae6e3526fdd14ef7",
    "application/wasm",
  ],
  [
    "https://storage.googleapis.com/mediapipe-models/holistic_landmarker/holistic_landmarker/float16/1/holistic_landmarker.task",
    "e2dab61191e2dcd0a15f943d8e3ed1dce13c82dfa597b9dd39f562975a50c3f8",
  ],
];
export function capture(status) {
  let stream,
    model,
    controller,
    tick,
    frame,
    serial = 0;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  const stop = () => {
    serial++;
    controller?.abort();
    controller = null;
    cancelAnimationFrame(tick);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    model?.close();
    model = null;
    frame = null;
    status("off");
    document.removeEventListener("visibilitychange", hide);
  };
  function hide() {
    if (document.hidden) stop();
  }
  async function start() {
    if (controller) return stop();
    if (
      !navigator.mediaDevices?.getUserMedia ||
      !document.createElement("canvas").getContext("webgl2")
    )
      return status("unsupported");
    const token = ++serial;
    controller = new AbortController();
    document.addEventListener("visibilitychange", hide);
    status("loading");
    const urls = [];
    try {
      const data = await Promise.all(
        sources.map(async ([url, digest, type]) => {
          const res = await fetch(url, {
            signal: controller.signal,
            credentials: "omit",
            referrerPolicy: "no-referrer",
          });
          if (!res.ok) throw Error("Model unavailable");
          const bytes = await res.arrayBuffer();
          const id = [
            ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          ]
            .map((n) => n.toString(16).padStart(2, "0"))
            .join("");
          if (id !== digest) throw Error("Invalid model");
          return type ? new Blob([bytes], { type }) : new Uint8Array(bytes);
        }),
      );
      if (token !== serial) return;
      urls.push(...data.slice(0, 3).map((b) => URL.createObjectURL(b)));
      const { HolisticLandmarker } = await import(urls[0]);
      if (token !== serial) return;
      const task = await HolisticLandmarker.createFromOptions(
        { wasmLoaderPath: urls[1], wasmBinaryPath: urls[2] },
        {
          baseOptions: { modelAssetBuffer: data[3] },
          runningMode: "VIDEO",
          outputFaceBlendshapes: true,
        },
      );
      if (token !== serial) {
        task.close();
        return;
      }
      model = task;
      status("permission");
      const camera = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
        },
        audio: false,
      });
      if (token !== serial) {
        camera.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = camera;
      stream.getVideoTracks()[0].onended = () => {
        if (token === serial) stop();
      };
      video.srcObject = stream;
      await video.play();
      let prev = -1,
        at = -1,
        signal = "";
      const update = (now) => {
        if (token !== serial) return;
        if (
          now - at >= 65 &&
          video.readyState >= 2 &&
          prev !== video.currentTime
        ) {
          try {
            prev = video.currentTime;
            at = now;
            const r = task.detectForVideo(video, now);
            frame = {
              time: now,
              pose: r.poseWorldLandmarks?.[0],
              left: r.leftHandWorldLandmarks?.[0],
              right: r.rightHandWorldLandmarks?.[0],
              face: r.faceLandmarks?.[0],
              shapes: Object.fromEntries(
                (r.faceBlendshapes?.[0]?.categories || []).map((c) => [
                  c.categoryName,
                  c.score,
                ]),
              ),
            };
            const next = frame.pose || frame.face ? "live" : "align";
            if (signal !== next) {
              signal = next;
              status(signal);
            }
          } catch {
            stop();
            status("error");
            return;
          }
        }
        tick = requestAnimationFrame(update);
      };
      tick = requestAnimationFrame(update);
    } catch (e) {
      if (token === serial) {
        stop();
        status(e.name === "NotAllowedError" ? "denied" : "error");
      }
    } finally {
      urls.forEach((url) => URL.revokeObjectURL(url));
    }
  }
  return {
    start,
    stop,
    read: () => (frame && performance.now() - frame.time < 600 ? frame : null),
  };
}
