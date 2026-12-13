import { profiles } from "./profiles.js";
import { groups, prompts } from "./choices.js";
import { playbooks, policy } from "./roles.js";
import { sectors, rooms, markets, strategies } from "./catalog.js";
const clamp = (n, max = 100) => Math.min(max, Math.max(0, n)),
  round = Math.round;
const fail = () => {
  throw Error("Invalid scenario · 조건을 확인하세요");
};
const num = (n, lo = 0, hi = 1e14) => {
  if (!Number.isFinite(n) || n < lo || n > hi) fail();
  return n;
};
const integer = (x, min, max) => {
  if (!Number.isInteger(x)) fail();
  return num(x, min, max);
};
const str = (s, n = 600) => {
  if (typeof s !== "string" || s.length > n) fail();
  return s;
};
export function validate(s) {
  integer(s.sector, 0, sectors.length - 1);
  integer(s.office, 0, rooms.length - 1);
  integer(s.market, 0, markets.length - 1);
  integer(s.event, 0, 6);
  integer(s.mode, 0, 3);
  integer(s.seed, 0, 999999999);
  integer(s.avatar, 0, profiles.length - 1);
  for (const k of [
    "name",
    "goal",
    "role",
    "item",
    "customer",
    "model",
    "region",
    "stage",
    "notes",
    "founder",
    "leader",
    "logo",
    "source",
    "teamLabel",
    "industry",
    "tech",
    "culture",
    "vision",
    "signal",
  ])
    str(s[k], 3000);
  if (s.newLease != null && typeof s.newLease !== "boolean") fail();
  if (!s.name.trim() || !Object.hasOwn(playbooks, s.role)) fail();
  for (const k of [
    "cac",
    "base",
    "price",
    "recurring",
    "debt",
    "deposit",
    "equipment",
    "rent",
    "fees",
    "overhead",
    "initial",
    "annualRate",
  ])
    num(s[k]);
  for (const k of [
    "ready",
    "health",
    "trust",
    "security",
    "retention",
    "cogs",
    "equity",
    "competition",
    "annualRate",
  ])
    num(s[k], 0, 100);
  const check = (items, max) => {
    if (
      !Array.isArray(items) ||
      items.length > max ||
      new Set(items).size !== items.length
    )
      fail();
    for (const i of items) integer(i, 0, max - 1);
  };
  if (s.segments !== undefined) check(s.segments, groups.length);
  if (s.otherBuyer !== undefined) str(s.otherBuyer, 160);
  if (s.priorities !== undefined) {
    if (
      !s.priorities ||
      typeof s.priorities !== "object" ||
      Array.isArray(s.priorities)
    )
      fail();
    for (const [key, v] of Object.entries(s.priorities)) {
      if (!Object.hasOwn(prompts, key) || !v) fail();
      check(v.items, prompts[key].length);
      str(v.custom, 160);
    }
  }
  policy(s);
  num(s.demand, 0, 300);
  num(s.costIndex, 0, 300);
  num(s.growth, -100, 100);
  num(s.cash, -1e16, 1e16);
  integer(s.day, 0, 36000);
  integer(s.users, 0, 1e8);
  integer(s.leads, 0, 1e6);
  if (s.sector === 2 && s.users > 0 && s.day === 0 && s.ready < 65) fail();
  if (
    !Array.isArray(s.staff) ||
    s.staff.length > 99 ||
    s.staff.length + 1 > rooms[s.office].cap
  )
    fail();
  for (let p of s.staff) {
    str(p.name, 60);
    str(p.job, 100);
    str(p.type, 60);
    num(p.pay, 0, 1e10);
    integer(p.avatar, 0, profiles.length - 1);
    num(p.skill, 0, 100);
  }
  return s;
}
export const person = (s, i, job, pay = 3500000) => ({
  name:
    ["민준", "지우", "이든", "하린", "윤호", "수현"][i % 6] +
    (i >= 6 ? " " + (i + 1) : ""),
  job: job || sectors[s.sector].job,
  type: "Full-time",
  pay,
  skill: 75,
  avatar: (i + 1) % 6,
});
export function seedState(id = 0, en = false) {
  const a = sectors[id],
    r = rooms[a.office],
    cash = id === 2 ? 180000000 : 60000000;
  const s = {
    name: a.name,
    item: en ? a.itemEn : a.item,
    industry: en ? a.en : a.ko,
    sector: id,
    office: r.id,
    initial: cash,
    cash,
    cac: 0,
    base: 1200000,
    overhead: 0,
    deposit: 0,
    equipment: 0,
    rent: r.rent,
    fees: r.fees,
    price: a.price,
    users: a.users,
    leads: a.leads,
    cogs: a.cogs * 100,
    retention: id === 1 ? 70 : 93,
    recurring: 0,
    debt: 0,
    annualRate: 6,
    equity: 100,
    model:
      id === 0
        ? "Subscription"
        : id === 1
          ? "Course"
          : id === 2
            ? "Project"
            : "Sales",
    customer: id === 1 ? "B2B2C" : "B2B",
    region: "Seoul",
    stage: "MVP",
    tech: "",
    culture: "",
    vision: "",
    notes: "",
    goal: "",
    founder: "",
    logo: "",
    leader: "",
    source: "sample",
    teamLabel: "",
    ready: id === 2 ? 28 : 56,
    trust: 63,
    health: 76,
    security: 55,
    day: 0,
    market: 0,
    event: 0,
    mode: 0,
    role: "CEO",
    avatar: 0,
    seed: 4173,
    demand: 100,
    costIndex: 100,
    growth: 0,
    competition: 50,
    signal: "",
  };
  s.staff = [person(s, 0, "CFO", 2800000), person(s, 1, en ? a.jobEn : a.job)];
  return s;
}
export function fromProject(p, v, en = false) {
  const b = p.company || {},
    industry = b.industry || p.opportunity?.topic || v.industry || "",
    id = sectors.find((x) => x.match.test(industry))?.id ?? 16,
    s = seedState(id, en);
  const staff = Array.from({ length: v.teamSize - 1 }, (_, i) =>
    person(s, i, i === 0 ? "CFO" : en ? sectors[id].jobEn : sectors[id].job, 0),
  );
  const office = b.spaceId ?? (staff.length ? 1 : 0);
  return {
    ...s,
    industry,
    cac: v.cac,
    name: b.name || (en ? "My venture" : "나의 기업"),
    item: b.idea || industry,
    customer: b.customer || p.opportunity?.customer || "",
    model: b.revenueModel || s.model,
    stage: b.stage || s.stage,
    region: b.region || "",
    vision: b.vision || "",
    notes: b.teamNotes || "",
    source: "M3",
    initial: v.cash,
    cash: v.cash,
    recurring: v.mrr,
    users: 0,
    retention: v.retention,
    ready: v.productProgress,
    base: v.monthlyBurn,
    office,
    rent: 0,
    fees: 0,
    staff,
    market: b.demand == null || b.demand === "" ? 0 : 9,
    founder: p.quickCheck?.type || "",
    goal: p.entryQuestion || "",
    signal: p.briefSignal?.title || "",
    logo: b.mark || "",
    competition: 50,
    demand: b.demand == null || b.demand === "" ? 100 : Number(b.demand),
  };
}
export function start(input) {
  const s = structuredClone(validate(input)),
    r = rooms[s.office];
  num(s.cash);
  if (s.source !== "M3" || s.newLease) {
    s.deposit = r.deposit;
    s.equipment = r.setup;
    s.cash -= r.deposit + r.setup;
  }
  s.initial = input.cash;
  return validate(s);
}
export const payroll = (s) => s.staff.reduce((v, p) => v + p.pay, 0);
export const fixed = (s) =>
  s.base +
  s.overhead +
  payroll(s) +
  s.rent +
  s.fees +
  policy(s).monthly -
  (s.role === "CFO" ? (s.base + s.overhead) * (0.05 + policy(s).saving) : 0);
export const revenue = (s) => s.recurring + s.price * s.users;
export function runway(s) {
  const net =
    fixed(s) +
    (s.debt * s.annualRate) / 1200 -
    revenue(s) * (1 - (s.cogs / 100) * scenario(s)[1] * policy(s).work);
  return s.cash < 0 ? 0 : net > 0 ? Math.max(0, s.cash / net) : null;
}
export function plan(s, action = 0) {
  return {
    action,
    job: sectors[s.sector].job,
    days: 30,
    count: action === 1 ? 1 : 0,
    pay: 3500000,
    investment: action === 5 ? 30000000 : 0,
    expense: [0, 500000, 2500000, 700000, 0, 0, 1200000, 0, 0, 900000, 1600000][
      action
    ],
    monthly: 0,
    price: action === 7 ? round(s.price * 1.1) : s.price,
    progress: action === 2 ? 12 : 0,
    extraLeads:
      action === 3 ? Math.ceil(s.leads * 0.4) : action === 10 ? s.leads : 0,
    office: s.office,
    market: s.market,
    event: s.event,
    title: "",
    staff: null,
  };
}
export function draw(seed, month) {
  let a = (seed + Math.imul(month + 1, 0x9e3779b9)) | 0;
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
export function scenario(s) {
  let m = markets[s.market];
  return s.market === 9
    ? [
        (s.demand / 100) *
          (1 - s.competition / 150 + 1 / 3) *
          Math.pow(1 + s.growth / 100, Math.floor(s.day / 30) / 12),
        s.costIndex / 100,
      ]
    : [m[2], m[3]];
}
export function shock(s, month) {
  if (s.event) return s.event;
  let r = draw(s.seed, month),
    [d] = scenario(s),
    risks = [
      s.staff.length ? 0.018 + (100 - s.health) * 0.002 : 0,
      0.01 + (100 - s.security) * 0.0016,
      0.03 + (100 - s.ready) * 0.0013 + (1 - Math.min(d, 1)) * 0.18,
      0.025 + (s.trust * s.ready) / 65000,
      0.035,
    ];
  for (const [i, type] of [4, 5, 3, 2, 6].entries()) {
    r -= risks[i];
    if (r < 0) return type;
  }
  return 1;
}
export function project(input, a) {
  const s = structuredClone(validate(input)),
    ind = sectors[s.sector];
  integer(a.action, 0, strategies.length - 1);
  integer(a.days, 1, 365);
  integer(a.count, 0, 99);
  integer(a.office, 0, rooms.length - 1);
  integer(a.market, 0, 9);
  integer(a.event, 0, 6);
  for (let k of ["expense", "pay", "price", "investment", "extraLeads"])
    num(a[k], 0, k === "extraLeads" ? 1e5 : 1e12);
  num(a.progress, -100, 100);
  num(a.monthly, -s.base, 1e11);
  str(a.title);
  if (a.job !== undefined) str(a.job, 100);
  if (a.staff !== null) {
    if (!Array.isArray(a.staff) || a.staff.length > 99) fail();
    s.staff = structuredClone(a.staff);
  }
  for (let i = 0; i < a.count; i++)
    s.staff.push(person(s, s.staff.length, a.job, a.pay));
  const f = {
    revenue: 0,
    cogs: 0,
    payroll: 0,
    space: 0,
    other: 0,
    interest: 0,
    expense: a.expense,
    funding: a.investment,
    capex: 0,
    depositChange: 0,
    events: [],
    newUsers: 0,
    lost: 0,
    extra: 0,
  };
  if (a.office !== s.office) {
    const r = rooms[a.office];
    f.depositChange = r.deposit - s.deposit;
    f.capex = r.setup;
    s.equipment += r.setup;
    s.deposit = r.deposit;
    s.rent = r.rent;
    s.fees = r.fees;
    s.office = r.id;
  }
  if (a.settings) {
    if (typeof a.settings !== "object" || Array.isArray(a.settings)) fail();
    for (let k of [
      "base",
      "cac",
      "recurring",
      "leads",
      "cogs",
      "annualRate",
      "competition",
      "growth",
      "costIndex",
      "demand",
      "retention",
      "item",
      "model",
      "customer",
      "segments",
      "otherBuyer",
      "priorities",
      "name",
      "goal",
      "region",
      "avatar",
      "role",
      "focus",
      "tech",
      "culture",
      "leader",
      "logo",
      "vision",
    ])
      if (Object.hasOwn(a.settings, k)) s[k] = a.settings[k];
  }
  s.market = a.market;
  s.event = a.event;
  s.price = a.price;
  s.ready = clamp(s.ready + a.progress);
  s.base += a.monthly;
  if (a.action === 4) {
    s.base = round(s.base * 0.75);
    s.health = clamp(s.health - 8);
  }
  if (a.action === 6) s.security = clamp(s.security + 25);
  if (a.action === 9) s.health = clamp(s.health + 15);
  if (a.action === 3) s.trust = clamp(s.trust + 7);
  if (a.investment) s.equity *= 1e8 / (1e8 + a.investment);
  validate(s);
  const strategy = policy(s);
  for (let i = 0; i < a.days; i++) {
    const [demand, cost] = scenario(s),
      people = s.staff.reduce((n, p) => n + p.skill / 100, 1);
    // A working founder allocates one specialty; capital, engineering and sales compete for time.
    const tech =
      (s.role === "CTO" ? 1 : 0) +
      s.staff.filter((p) =>
        /개발|연구|시험|엔지니어|engineer|cto|developer|research/i.test(p.job),
      ).length;
    const workload = Math.min(
      2,
      s.users / (Math.max(1, ind.users + ind.leads) * people),
    );
    s.ready = clamp(
      s.ready +
        (ind.speed *
          strategy.speed *
          (0.5 + 0.24 * people + 0.15 * tech) *
          (0.5 + s.health / 150)) /
          30,
    );
    s.health = clamp(
      s.health + (0.8 + strategy.morale - workload * 1.8 * strategy.work) / 30,
    );
    s.trust = clamp(s.trust + strategy.trust / 30);
    s.security = clamp(s.security + strategy.security / 30);
    f.payroll += payroll(s) / 30;
    f.space += (s.rent + s.fees) / 30;
    f.other +=
      ((s.base + s.overhead) * (s.role === "CFO" ? 0.95 - strategy.saving : 1) +
        strategy.monthly) /
      30;
    f.interest += (s.debt * s.annualRate) / 36000;
    const turnover = revenue(s) / 30;
    f.revenue += turnover;
    f.cogs += ((turnover * s.cogs) / 100) * cost * strategy.work;
    s.day++;
    if (s.day % 30 === 0) {
      const e = shock(s, s.day / 30),
        before = s.users;
      const priceFit = clamp(1.25 - (0.25 * s.price) / ind.price, 1.25);
      const adLeads =
        a.action === 10 && s.cac ? Math.floor(a.expense / s.cac) : a.extraLeads;
      const prospects =
        (s.leads + adLeads) *
        demand *
        strategy.leads *
        (s.role === "CEO" ? 1.12 : 1) *
        priceFit *
        (s.trust / 100 + 0.2) *
        (0.5 + Math.min(people, 6) / 5);
      const acquired =
        s.sector === 2 && s.ready < 65 ? 0 : round((prospects * s.ready) / 100);
      // Courses expire by cohort. Manufacturing, commerce and project volumes renew through orders.
      const retention = clamp(s.retention + strategy.retention);
      const renewal =
        s.sector === 1
          ? Math.min(0.98, (retention / 100) * (0.72 + (0.28 * s.ready) / 100))
          : retention / 100;
      const lost = Math.min(
        s.users,
        round(s.users * (1 - renewal) * (1.5 - s.trust / 100)),
      );
      s.users += acquired - lost;
      f.newUsers += acquired;
      f.lost += lost;
      let added = 0,
        removed = "",
        bonus = 0;
      if (e === 2 || e === 6) {
        bonus =
          s.sector === 2 && s.ready < 65
            ? 0
            : Math.max(
                1,
                Math.ceil(
                  ind.leads * (e === 6 ? 1.5 : s.sector === 1 ? 1.25 : 0.6),
                ),
              );
        s.users += bonus;
        f.newUsers += bonus;
        if (e === 6) {
          s.health = clamp(s.health - 16);
          added = 600000;
        }
      }
      if (e === 3) {
        s.ready = clamp(s.ready - (s.sector === 2 ? 14 : 8));
        added = round(500000 + ind.price * 0.25);
      }
      if (e === 4 && s.staff.length) {
        removed = s.staff.pop().name;
        s.health = clamp(s.health - 12);
        s.ready = clamp(s.ready - 4);
      }
      if (e === 5) {
        added = round(3000000 * (1 - s.security / 120));
        s.trust = clamp(s.trust - 15);
      }
      f.extra += added;
      f.events.push({
        day: s.day,
        type: e === 4 && !removed ? 1 : e,
        added,
        removed,
        bonus,
        before,
        acquired,
        lost,
        demand,
        cost,
      });
    }
  }
  for (let k of ["revenue", "cogs", "payroll", "space", "other", "interest"])
    f[k] = round(f[k]);
  f.cost = f.cogs + f.payroll + f.space + f.other + f.expense + f.extra;
  f.profit = f.revenue - f.cost;
  s.cash += f.profit - f.interest + f.funding - f.capex - f.depositChange;
  if (f.events.length) s.event = 0;
  return { state: validate(s), ledger: f };
}
export function breakdown(s, a) {
  const baseline = plan(s);
  baseline.days = a.days;
  baseline.market = 0;
  baseline.event = 1;
  const neutral = project(s, baseline).state.cash;
  const action = project(s, { ...a, market: 0, event: 1 }).state.cash;
  const market = project(s, { ...a, event: 1 }).state.cash;
  const result = project(s, a).state.cash;
  return [neutral - s.cash, action - neutral, market - action, result - market];
}
export function replay(data) {
  if (
    data?.schema !== "asnm-venture" ||
    !Array.isArray(data.history) ||
    data.history.length > 360 ||
    JSON.stringify(data).length > 4500000
  )
    fail();
  const copy = structuredClone(data);
  let state = validate(copy.start);
  for (const row of copy.history) {
    str(row.reason);
    str(row.expected);
    str(row.reflection);
    str(row.time);
    if (!Array.isArray(row.minutes) || row.minutes.length > 50) fail();
    for (const line of row.minutes) {
      str(line.role, 80);
      str(line.text, 2000);
    }
    const out = project(state, row.plan);
    if (
      JSON.stringify(out.state) !== JSON.stringify(row.state) ||
      JSON.stringify(out.ledger) !== JSON.stringify(row.ledger)
    )
      fail();
    state = out.state;
  }
  if (copy.start.day !== 0) fail();
  if (!Array.isArray(copy.tasks) || copy.tasks.length > 500) fail();
  for (const task of copy.tasks) {
    str(task.who, 160);
    str(task.text);
    str(task.result, 2000);
    integer(task.due, 0, 37000);
  }
  return copy;
}
