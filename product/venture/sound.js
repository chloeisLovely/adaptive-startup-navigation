import { cues } from "./lips.js";
// Jaw opening, lip rounding and spreading for the timed mouth poses.
const shapes = {
  X: [0, 0, 0],
  A: [0, 0, 0.02],
  B: [0.12, 0, 0.16],
  C: [0.36, 0, 0.35],
  D: [0.65, 0, 0.05],
  E: [0.38, 0.36, 0],
  F: [0.14, 0.62, 0],
  G: [0.09, 0, 0.17],
  H: [0.29, 0, 0.22],
};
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
  let analyser, wave, spectrum, utterance, started, offset, speed, cursor;
  function mouth() {
    if (paused) return null;
    if (node && analyser) {
      analyser.getFloatTimeDomainData(wave);
      analyser.getByteFrequencyData(spectrum);
      const volume = Math.sqrt(
        wave.reduce((a, b) => a + b * b, 0) / wave.length,
      );
      const band = (start, end) => {
        let sum = 0;
        for (let i = start; i < end; i++) sum += spectrum[i];
        return sum / (end - start);
      };
      const open = Math.min(0.66, Math.max(0, (volume - 0.009) * 4.25));
      const hz = ctx.sampleRate / analyser.fftSize;
      const low = band(2, Math.round(950 / hz)),
        high = band(Math.round(1550 / hz), Math.round(3200 / hz));
      const seq = cues[lang];
      if (seq?.length) {
        const now = offset + (ctx.currentTime - started) * speed + 0.03;
        while (cursor + 1 < seq.length && seq[cursor + 1][0] <= now) cursor++;
        const [jaw, round, wide] = shapes[seq[cursor][1]];
        const strength = Math.min(1, 0.45 + open * 1.8);
        return {
          open: jaw * strength,
          round: round * strength,
          wide: wide * strength,
        };
      }
      return {
        open,
        round: open * Math.max(0, Math.min(0.86, (low - high) / 63)),
        wide: open * Math.max(0, (high - 65) / 210),
      };
    }
    if (dynamic && utterance) {
      const { text, at, index } = utterance;
      const i =
        index + Math.floor(((performance.now() - at) / 1000) * utterance.speed);
      const c = text[i] || "";
      if (!c || /[\s.,?!]/.test(c)) return { open: 0, round: 0, wide: 0 };
      const vowel = Math.floor((c.charCodeAt(0) - 44032) / 28) % 21;
      return {
        open: /[bpmt]/i.test(c)
          ? 0.06
          : /[aeiou]/i.test(c) || vowel >= 0
            ? 0.48
            : 0.23,
        round:
          /[ou]/i.test(c) ||
          [8, 9, 10, 11, 12, 13, 14, 15, 16, 17].includes(vowel)
            ? 0.48
            : 0,
        wide: /[ie]/i.test(c) || vowel === 20 ? 0.18 : 0,
      };
    }
    return null;
  }
  const stop = () => {
    utterance = null;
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
          if (!analyser) {
            analyser = ctx.createAnalyser();
            analyser.fftSize = 1024;
            analyser.smoothingTimeConstant = 0.36;
            wave = new Float32Array(analyser.fftSize);
            spectrum = new Uint8Array(analyser.frequencyBinCount);
            analyser.connect(ctx.destination);
          }
          node.connect(analyser);
          node.onended = () => {
            if (token === version) {
              node.disconnect();
              node = null;
              next(i + 1);
            }
          };
          started = ctx.currentTime;
          offset = segment[1];
          cursor = 0;
          speed = rate;
          node.start(started, segment[1], segment[2] - segment[1]);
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
      const sync = (e) => {
        if (token === version)
          utterance = {
            text,
            at: performance.now(),
            index: e.charIndex || 0,
            speed: rate * (lang === "ko" ? 6 : 14),
          };
      };
      u.onstart = sync;
      u.onboundary = sync;
      u.onresume = sync;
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
    mouth,
    play,
    toggle,
    stop,
    dispose: () => {
      stop();
      ctx?.close();
    },
  };
}
