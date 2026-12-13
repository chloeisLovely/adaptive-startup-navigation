import test from "node:test";
import assert from "node:assert/strict";
import { sectors, rooms } from "../venture/catalog.js";
import {
  start,
  seedState,
  plan,
  project,
  breakdown,
  replay,
  fromProject,
  fixed,
  revenue,
  runway,
} from "../venture/engine.js";
import { newProject, buildState } from "../trusted/model.js";
import { consult } from "../venture/advisor.js";
test("M3 handoff preserves zero values and does not bill baseline seats twice", () => {
  const p = newProject("handoff");
  Object.assign(p.company, {
    name: "Shop",
    industry: "AI SaaS",
    mrr: 0,
    cash: 30000000,
    team: "small",
    spaceId: 1,
    burn: 7000000,
    retention: 83,
  });
  const original = structuredClone(p),
    q = start(fromProject(p, buildState(p.company).venture));
  assert.equal(q.cash, 30000000);
  assert.equal(fixed(q), 7000000);
  assert.equal(q.recurring, 0);
  const change = plan(q, 1);
  change.settings = { name: "Copy" };
  const out = project(q, change);
  assert.equal(out.state.name, "Copy");
  assert.deepEqual(p, original);
  assert.equal(out.ledger.payroll, 3500000);
  assert.equal(q.name, "Shop");
});
test("Each sector reconciles cash, explains change and reproduces shocks including a move", () => {
  for (const a of sectors) {
    const q = start(seedState(a.id)),
      copy = structuredClone(q),
      action = { ...plan(q, 1), days: 90, market: 2, office: 10 };
    const { state: s, ledger: f } = project(q, action);
    assert.deepEqual(q, copy);
    assert.equal(
      s.cash - q.cash,
      f.profit - f.interest + f.funding - f.capex - f.depositChange,
    );
    assert.equal(
      s.cash - q.cash,
      breakdown(q, action).reduce((a, b) => a + b),
    );
    assert.deepEqual(project(q, action).state, s);
    assert.equal(f.depositChange, rooms[10].deposit - q.deposit);
  }
});
test("A SaaS hire and signing affect payroll now but sales the next period", () => {
  const s = start(seedState());
  s.role = "CTO";
  const a = { ...plan(s, 1), event: 2 };
  const r = project(s, a);
  assert.equal(r.ledger.revenue, 1800000);
  assert.equal(r.state.cash, 48176000);
  assert.ok(revenue(r.state) > r.ledger.revenue);
  const noHire = project(s, { ...plan(s), event: 2 });
  assert.equal(noHire.state.cash - r.state.cash, 4000000);
  assert.throws(() => project(s, { ...a, count: 8 }));
});
test("B aerospace must qualify; C education rollovers and pilot contracts", () => {
  const lab = start(seedState(2)),
    school = start(seedState(1));
  assert.equal(lab.office, 5);
  assert.equal(school.office, 7);
  assert.equal(project(lab, { ...plan(lab), event: 2 }).state.users, 0);
  const delay = project(lab, { ...plan(lab, 2), event: 3 });
  assert.ok(delay.ledger.extra > 0);
  const pilot = project(school, { ...plan(school, 2), event: 2 });
  assert.equal(pilot.ledger.events[0].bonus, 20);
  assert.ok(pilot.ledger.lost > 0);
  const sales = project(pilot.state, { ...plan(pilot.state, 1), market: 1 });
  assert.ok(sales.ledger.revenue > pilot.ledger.revenue);
});
test("D crisis loses staff, funding restores runway but dilutes ownership", () => {
  const s = start({ ...seedState(), cash: 7500000, market: 2, event: 4 });
  const q = project(s, plan(s)).state;
  assert.equal(q.staff.length, 1);
  assert.equal(q.event, 0);
  assert.ok(q.cash < 0);
  const r = project(q, { ...plan(q, 5), event: 1 });
  assert.ok(runway(r.state) > 3);
  assert.ok(r.state.equity < 100);
});
test("CEO, CTO and CFO give different prospects, progress or cost; short turns do not trigger a full month", () => {
  const run = (role, days = 30) => {
    const s = start({ ...seedState(), role });
    return project(s, { ...plan(s), event: 1, days });
  };
  const ceo = run("CEO"),
    cto = run("CTO"),
    cfo = run("CFO");
  assert.ok(run("CEO", 90).state.users > run("CFO", 90).state.users);
  assert.ok(cfo.state.cash > ceo.state.cash);
  assert.ok(cto.state.ready > ceo.state.ready);
  const s = start(seedState()),
    short = project(s, { ...plan(s), days: 14 });
  assert.equal(short.ledger.events.length, 0);
  assert.equal(short.ledger.payroll, 2940000);
});
test("Reject tampered team results and invalid charges before restore", () => {
  const s = start(seedState()),
    a = plan(s, 3),
    d = {
      schema: "asnm-venture",
      start: s,
      history: [
        {
          ...project(s, a),
          plan: a,
          time: "",
          reason: "",
          expected: "",
          reflection: "",
          minutes: [],
        },
      ],
      tasks: [],
    };
  assert.deepEqual(replay(JSON.parse(JSON.stringify(d))), d);
  d.history[0].state.cash += 1;
  assert.throws(() => replay(d));
  assert.throws(() => project(s, { ...a, expense: -1 }));
});
test("Advisory request omits identity, rejects bad output and cannot commit", async () => {
  const s = start(seedState()),
    a = plan(s, 1);
  s.name = "Private venture";
  const before = structuredClone(s);
  let body;
  await assert.rejects(
    consult(
      s,
      a,
      "hire?",
      "en",
      "https://example.com",
      undefined,
      async (url, req) => {
        body = req.body;
        return { ok: true, json: async () => ({ discussion: { turns: [] } }) };
      },
    ),
  );
  assert.ok(body && !body.includes(s.name));
  assert.deepEqual(s, before);
});
import { clean } from "../../backend/venture-brief.mjs";
test("E: scheduled feed drops stale, duplicate, untrusted and future items", () => {
  const record = [
    [0],
    "Example",
    "2026-12-11",
    "https://example.org/article",
    "가상",
    "Fiction",
    "가설",
    "Question",
  ];
  const dated = (date) => [record[0], record[1], date, ...record.slice(3)];
  const at = (url) => [...record.slice(0, 3), url, ...record.slice(4)];
  assert.deepEqual(
    clean(
      [
        dated("2025-10-10"),
        dated("2027-10-10"),
        at("https://other.example"),
        at(record[3] + "?utm_source=a"),
        record,
      ],
      "example.org",
      Date.parse("2026-12-13"),
    ),
    [record],
  );
});

import { playbooks } from "../venture/roles.js";
import { units } from "../venture/currency.js";
test("Nine executive policies affect the shared company on the same timeline", () => {
  const s = start(seedState(0));
  assert.equal(Object.keys(playbooks).length, 9);
  for (const role of Object.keys(playbooks)) {
    const base = { ...s, role, focus: 0, ready: 5, trust: 40, security: 30 };
    const run = (focus) =>
      project(base, { ...plan(base), days: 90, settings: { role, focus } });
    const a = run(0),
      b = run(1);
    assert.notEqual(a.state.cash, b.state.cash, role);
    if (role === "CFO")
      assert.ok(b.state.cash > a.state.cash && b.state.health < a.state.health);
    if (role === "CHRO") assert.ok(b.state.health > a.state.health);
    if (role === "CTO") assert.ok(b.state.ready > a.state.ready);
    if (role === "CISO") assert.ok(b.state.security > a.state.security);
    if (role === "COO") assert.ok(b.ledger.cogs < a.ledger.cogs);
    if (role === "CXO") assert.ok(b.state.trust > a.state.trust);
    if (role === "CMO") assert.ok(b.ledger.newUsers > a.ledger.newUsers);
    assert.throws(() => run(3));
  }
});
test("USD entry preserves KRW replay units and leaves noncash fields and blanks untouched", () => {
  const fx = units("en");
  assert.equal(fx.money(1400000), "$1,000");
  assert.equal(fx.save("pay", 1500.35), 2100490);
  assert.equal(fx.input("cash", 2100490), 1500.35);
  assert.equal(fx.input("cash", ""), "");
  assert.equal(fx.save("users", 20), 20);
  assert.equal(units("en", "USD").money(1500), "$1,500");
  assert.equal(units("ko").money(1400000), "₩1,400,000");
});
