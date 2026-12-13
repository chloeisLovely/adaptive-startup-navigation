import test from "node:test";
import assert from "node:assert/strict";
import { paths, obstacles, chairs, people } from "../venture/routes.js";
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

test("Floor paths reach both seats and all visible colleagues without crossing furniture", () => {
  const map = paths(obstacles(6)),
    origin = [0, -1.1];
  assert.equal(map.clear([-4.7, -1.9], [0.5, -1.9]), false);
  for (const [x, z] of obstacles(6))
    assert.deepEqual(map.route(origin, [x, z]), []);
  for (const goal of [
    ...chairs.map(([x, z]) => [x, z - 0.86]),
    ...people.map(([x, z]) => [x, z - 1.04]),
    [-4, -3.3],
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
