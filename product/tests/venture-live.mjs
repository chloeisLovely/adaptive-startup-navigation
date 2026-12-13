import { consult } from "../venture/advisor.js";
import { seedState, start, plan } from "../venture/engine.js";
if (process.env.ASNM_LIVE_CHECK !== "1")
  throw Error("Live test opt-in required");
const s = start(seedState(0));
const r = await consult(
  s,
  plan(s, 1),
  "가상 창업 수업: 개발자 한 명 채용과 보류를 비교해 주세요.",
  "ko",
  "https://asnm-ai.chloehappylee.workers.dev",
  AbortSignal.timeout(35000),
  (url, options) =>
    fetch(url, {
      ...options,
      headers: { ...options.headers, Origin: "http://127.0.0.1:4173" },
    }),
);
console.log(
  "Validated live discussion:",
  r.source,
  r.turns.map((z) => z.role),
);
