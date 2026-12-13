import test from "node:test";
import assert from "node:assert/strict";
import { paths } from "../venture/routes.js";
import { layout } from "../venture/sets.js";
import {
  castFor,
  speakerMap,
  profiles,
  displayName,
  venue,
} from "../venture/profiles.js";
import { sectors } from "../venture/catalog.js";
import { groupName, aim, resizeTeam } from "../venture/choices.js";
import {
  seedState,
  start,
  plan,
  project,
  person,
  payroll,
} from "../venture/engine.js";

test("Each venue has clear routes to its lounge and six coworkers", () => {
  assert.equal(new Set(sectors.map((_, i) => venue(i))).size, sectors.length);
  for (const [i] of sectors.entries()) {
    const { colliders, people, approach } = layout(i, 6),
      origin = [0, -1.1];
    const map = paths(colliders);
    for (const [x, z] of colliders)
      assert.deepEqual(map.route(origin, [x, z]), []);
    for (const goal of [
      approach,
      [0, 1.42],
      ...people.map(([x, z]) => [x, z - 1.04]),
    ]) {
      const route = map.route(origin, goal);
      assert.deepEqual(route.at(-1), goal);
      let a = origin;
      for (const b of route) {
        for (let i = 0; i <= 100; i++)
          assert.ok(map.valid(a.map((v, j) => v + ((b[j] - v) * i) / 100)));
        a = b;
      }
    }
  }
});
test("Identity follows a renamed founder through an office edit without altering the initial state", () => {
  const s = start({ ...seedState(), avatar: 17 });
  assert.equal(displayName(s), "Jun");
  const a = plan(s);
  a.settings = { leader: "Chloe", avatar: 12 };
  const out = project(s, a).state;
  assert.equal(displayName(JSON.parse(JSON.stringify(out))), "Chloe");
  assert.equal(displayName(s), "Jun");
  assert.equal(displayName({ ...out, leader: " " }), "Grace");
});
test("Headcount includes founder, respects room capacity and accounts for each new salary", () => {
  const q = seedState();
  q.office = 1;
  resizeTeam(q, 1, person, sectors, false);
  assert.equal(payroll(q), 0);
  resizeTeam(q, 6, person, sectors, false);
  assert.equal(payroll(start(q)), 17500000);
  resizeTeam(q, 7, person, sectors, false);
  assert.throws(() => start(q));
  for (const n of [1.5, 0, 101])
    assert.throws(() => resizeTeam(q, n, person, sectors, false));
  q.office = 9;
  resizeTeam(q, 100, person, sectors, false);
  assert.equal(start(q).staff.length, 99);
});
test("Audience choices survive plan edits, switch languages and keep role-specific answers separate", () => {
  const s = start({ ...seedState(), role: "CEO", avatar: 11 });
  const a = plan(s);
  a.settings = {
    segments: [0, 4],
    otherBuyer: "Co-ops",
    priorities: { CTO: { items: [1], custom: "QA" } },
  };
  const out = JSON.parse(JSON.stringify(project(s, a).state));
  assert.equal(groupName(out, true), "Consumers · Public sector · Co-ops");
  assert.equal(aim(out, false), "개인 소비자 · 정부·공공기관 · Co-ops");
  assert.equal(aim({ ...out, role: "CTO" }, true), "Quality · QA");
  assert.equal(s.otherBuyer, undefined);
  for (const segments of [[-1], [9], [2, 2]])
    assert.throws(() => start({ ...s, segments }));
});

test("Every founder keeps the same portrait across office and meeting, including legacy duplicates", () => {
  for (let avatar = 0; avatar < profiles.length; avatar++) {
    const q = seedState();
    q.avatar = avatar;
    q.staff = Array.from({ length: 17 }, (_, i) =>
      person(q, i, i === 0 ? "CFO" : "CTO"),
    );
    const saved = JSON.stringify(q);
    const cast = castFor(q);
    assert.equal(cast[0].avatar, avatar);
    assert.equal(new Set(cast.map((p) => p.avatar)).size, 18);
    assert.equal(JSON.stringify(q), saved);
    const speakers = speakerMap(cast);
    assert.equal(speakers.get("CFO"), 1);
    assert.equal(speakers.get("CTO"), 2);
    assert.deepEqual(cast, castFor(JSON.parse(saved)));
  }
});
test("No synthetic speakers in a solo company or after a team edit", () => {
  const q = seedState();
  q.staff = [];
  assert.deepEqual([...speakerMap(castFor(q)).values()], Array(6).fill(0));
  q.staff = [
    { job: "개발자", name: "윤", avatar: 14 },
    { job: "재무", name: "현", avatar: 17 },
  ];
  const cast = castFor(q);
  const people = speakerMap(cast);
  assert.equal(cast[people.get("CTO")].name, "윤");
  assert.equal(cast[people.get("CFO")].avatar, 17);
  for (const i of people.values()) assert.ok(cast[i]);
});
