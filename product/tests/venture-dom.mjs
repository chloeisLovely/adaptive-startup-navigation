// Offline DOM and recognition lifecycle tests, not a claim of rendered browser QA.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { parseHTML } = createRequire(import.meta.url)("linkedom");
const { window } = parseHTML(
  '<html><head></head><body><main id="host"></main></body></html>',
);
for (const k of ["document", "HTMLElement", "Event", "CustomEvent"])
  globalThis[k] = window[k];
globalThis.window = window;
globalThis.dispatchEvent = window.dispatchEvent.bind(window);
globalThis.addEventListener = window.addEventListener.bind(window);
globalThis.location = new URL(
  "https://example.org/product/trusted/index.html?mode=market",
);
globalThis.history = { replaceState() {} };
globalThis.matchMedia = () => ({ matches: true });
const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) || null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i],
    get length() {
      return m.size;
    },
  };
};
globalThis.localStorage = memory();
globalThis.sessionStorage = memory();
window.HTMLElement.prototype.scrollIntoView = () => {};
Object.defineProperty(window.HTMLSelectElement.prototype, "value", {
  get() {
    return (
      this._value ?? this.querySelector("option")?.getAttribute("value") ?? ""
    );
  },
  set(v) {
    this._value = String(v);
  },
  configurable: true,
});
const records = [];
class Recognition {
  constructor() {
    records.push(this);
  }
  start() {
    this.started = true;
  }
  abort() {
    this.aborted = true;
  }
  result(text) {
    this.onresult?.({ results: [[{ transcript: text }]] });
  }
}
globalThis.SpeechRecognition = Recognition;
const { mountWorkspace, setActiveProject } =
  await import("../trusted/workspace.js");
const { newProject, importProject } = await import("../trusted/model.js");
const p = newProject("pipeline");
setActiveProject(p);
const host = document.querySelector("main"),
  render = (mode) => mountWorkspace(host, mode, "ko");
function press(text) {
  const button = [...document.querySelectorAll("button")].find(
    (v) => v.textContent.trim() === text,
  );
  assert.ok(button && !button.disabled, text);
  button.click();
}
render("market");
host.querySelector('[data-sector="ai"]').click();
press("브리핑 만들기");
press("회사 설계에 연결");
assert.equal(p.company.industry, "AI · SaaS");
assert.ok(p.entryQuestion);
assert.equal(p.company.idea, undefined);
render("founder");
host.querySelector("#service-start-quiz").click();
for (let i = 0; i < 10; i++) {
  host.querySelector("[data-quick-answer]").click();
  host.querySelector("#service-quiz-next").click();
}
render("builder");
for (let i = 0; i < 5; i++) {
  if (i === 2) host.querySelector('[data-industry="ai"]').click();
  if (i === 4) {
    const select = [...host.querySelectorAll("select")].find((z) =>
      z.textContent.includes("공유오피스"),
    );
    select.value = 1;
    select.dispatchEvent(new Event("change"));
  }
  host.querySelector("#tw-builder-next").click();
}
assert.equal(p.company.spaceId, 1);
host.querySelector("#tw-enter-world").click();
for (let i = 0; i < 50 && !document.querySelector(".vx"); i++)
  await new Promise((ok) => setTimeout(ok, 20));
const ui = () => document.querySelector(".vx").textContent;
assert.ok(ui().includes("내 설계 확인 및 수정"));
assert.ok(ui().includes(p.entryQuestion));
assert.ok(ui().includes(p.quickCheck.type));
const pre = structuredClone(p.company);
press("+ 팀원 추가");
press("사무실 입장  →");
press("경영회의 시작  →");
const combo = document.querySelector(".vx select:last-child");
const proposal = [...document.querySelectorAll(".vx select")].find((v) =>
  v.textContent.includes("전문 인력 채용"),
);
proposal.value = 1;
proposal.dispatchEvent(new Event("change"));
press("실행안 검토  →");
const change = [...document.querySelectorAll(".vx select")].find((v) =>
  v.textContent.includes("계약 기회"),
);
change.value = 2;
change.dispatchEvent(new Event("change"));
press("다른 선택과 비교");
press("← 편집으로");
press("확정하고 시간 진행  →");
assert.match(ui(), /Day 30 · 계약 기회/);
press("결과 분석");
assert.match(ui(), /현금 변화의 원인/);
assert.deepEqual(p.company, pre);
press("기업 보관함");
press("열기");
assert.ok(ui().includes("DAY 31"));
press("결정 일지  1");
assert.match(ui(), /전문 인력 채용/);
assert.match(ui(), /Investor/);
console.log(
  "PASS M1 → M2 → M3 → M4 → hire, compare, event, report, restore and minutes",
);
const { start, seedState, plan, project } =
  await import("../venture/engine.js");
const classRun = (teamLabel, action, days = 90) => {
  const s = start({ ...seedState(1), teamLabel, mode: 3 });
  const a = { ...plan(s, action), days };
  const run = {
    schema: "asnm-venture",
    start: s,
    history: [
      {
        ...project(s, a),
        time: "now",
        plan: a,
        reason: "Compare",
        expected: "",
        reflection: "",
        minutes: [],
      },
    ],
    tasks: [],
  };
  return { size: 5000, text: async () => JSON.stringify(run) };
};
const supply = async (files) => {
  const proto = window.HTMLInputElement.prototype;
  const prior = proto.click;
  let pending;
  proto.click = function () {
    Object.defineProperty(this, "files", { value: files });
    pending = this.onchange();
  };
  press("팀 결과 비교");
  proto.click = prior;
  await pending;
};
press("기업 보관함");
await supply([classRun("Team A", 2), classRun("Team B", 3)]);
assert.match(ui(), /출발 조건과 기간이 같습니다/);
assert.match(ui(), /Team B/);
press("기업 보관함");
await supply([classRun("Team A", 2), classRun("Team B", 3, 30)]);
assert.match(ui(), /직접 순위 비교가 어렵습니다/);
console.log(
  "PASS classroom multi-file ingest, 90-day comparison, different horizon warning",
);
