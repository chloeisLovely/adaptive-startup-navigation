import { clips } from "./clips.js";
// The bundled cast needs no account or network speech provider.
export function narration(lang, unavailable) {
  const syn = globalThis.speechSynthesis;
  let ctx,
    loading,
    node,
    version = 0,
    paused = false,
    dynamic = false;
  const stop = () => {
    version++;
    if (node) {
      node.onended = null;
      node.stop();
      node.disconnect();
      node = null;
    }
    if (dynamic) {
      syn?.cancel();
      syn?.resume();
      dynamic = false;
    }
    paused = false;
  };
  function toggle() {
    paused = !paused;
    if (dynamic) {
      if (paused) syn.pause();
      else syn.resume();
    } else if (ctx) {
      if (paused) ctx.suspend();
      else ctx.resume();
    }
  }
  function play(lines, show, rate) {
    stop();
    const token = version;
    const next = async (i) => {
      if (token !== version || !lines[i]) return;
      show?.(i);
      const { role, clip, text } = lines[i],
        segment = clips[clip]?.[lang];
      if (segment && segment[0] === text && globalThis.AudioContext) {
        try {
          ctx ??= new AudioContext();
          if (!paused) await ctx.resume();
          loading ??= fetch(new URL("./art/" + lang + ".mp3", import.meta.url))
            .then((r) => r.arrayBuffer())
            .then((bytes) => ctx.decodeAudioData(bytes));
          const buffer = await loading;
          if (token !== version) return;
          node = ctx.createBufferSource();
          node.buffer = buffer;
          node.playbackRate.value = rate;
          node.connect(ctx.destination);
          node.onended = () => {
            if (token === version) {
              node.disconnect();
              node = null;
              next(i + 1);
            }
          };
          node.start(0, segment[1], segment[2] - segment[1]);
          return;
        } catch {
          loading = null;
          if (token !== version) return;
        }
      }
      if (!syn || !globalThis.SpeechSynthesisUtterance) return unavailable();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === "ko" ? "ko-KR" : "en-US";
      u.rate = rate;
      const voices = syn
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith(lang));
      const quality = (v) =>
        /natural|neural|premium|enhanced/i.test(v.name)
          ? 2
          : /google|siri/i.test(v.name)
            ? 1
            : 0;
      const best = voices.filter(
        (v) => quality(v) === Math.max(...voices.map(quality)),
      );
      const idx = [
        "CTO",
        "CFO",
        "Growth",
        "Customer",
        "Product",
        "Investor",
      ].indexOf(role);
      if (best.length) u.voice = best[Math.max(0, idx) % best.length];
      dynamic = true;
      u.onend = () => {
        if (token === version) {
          dynamic = false;
          next(i + 1);
        }
      };
      u.onerror = () => {
        if (token === version) unavailable();
      };
      syn.speak(u);
      if (paused) syn.pause();
    };
    next(0);
  }
  return {
    play,
    toggle,
    stop,
    dispose: () => {
      stop();
      ctx?.close();
    },
  };
}
