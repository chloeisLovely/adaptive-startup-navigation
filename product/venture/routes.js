// metres. Boxes are shared by the renderer and the route planner.
export const desks = [
  [-3.35, 2.5, 2.9, 1.05],
  [3.35, 2.5, 2.9, 1.05],
  [3.86, -1.9, 1.85, 1.1],
];
export const plants = [
  [-5, 3.45, 0.6, 0.6],
  [5, 3.45, 0.6, 0.6],
  [-5, -3.35, 0.65, 0.65],
  [5, -3.35, 0.65, 0.65],
];
export const chairs = [
  [-3.5, -1.9, 0.7, 0.72],
  [-1.95, -1.9, 0.7, 0.72],
];
export const people = [
  [-2.25, 1.05],
  [2.25, 1.05],
  [-4.2, 1.05],
  [4.2, 1.05],
  [-0.8, 2.95],
  [0.8, 2.95],
];
export const bounds = [-5.1, 5.1, -3.6, 3.65];
export const obstacles = (count) => [
  ...desks,
  ...chairs,
  ...plants,
  ...people.slice(0, count).map(([x, z]) => [x, z, 0.87, 0.87]),
];
const radius = 0.43;
export function paths(boxes) {
  const rects = boxes.map(([x, z, w, d]) => [
    x - w / 2 - radius,
    x + w / 2 + radius,
    z - d / 2 - radius,
    z + d / 2 + radius,
  ]);
  const valid = ([x, z]) =>
    x >= bounds[0] &&
    x <= bounds[1] &&
    z >= bounds[2] &&
    z <= bounds[3] &&
    !rects.some(([l, r, b, t]) => x >= l && x <= r && z >= b && z <= t);
  function clear(a, b) {
    if (!valid(a) || !valid(b)) return false;
    return !rects.some((r) => {
      let lo = 0,
        hi = 1;
      for (let i = 0; i < 2; i++) {
        const d = b[i] - a[i],
          x = r[i * 2] - a[i],
          y = r[i * 2 + 1] - a[i];
        if (!d) {
          if (x > 0 || y < 0) return false;
          continue;
        }
        lo = Math.max(lo, Math.min(x / d, y / d));
        hi = Math.min(hi, Math.max(x / d, y / d));
        if (lo > hi) return false;
      }
      return true;
    });
  }
  const corners = rects
    .flatMap(([l, r, b, t]) =>
      [l - 0.03, r + 0.03].flatMap((x) => [
        [x, b - 0.03],
        [x, t + 0.03],
      ]),
    )
    .filter(valid);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function route(a, end) {
    if (!valid(end)) return [];
    if (clear(a, end)) return [end];
    const nodes = [a, end, ...corners],
      cost = nodes.map(() => Infinity),
      prev = [],
      seen = new Set();
    cost[0] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < nodes.length; i++)
        if (!seen.has(i) && cost[i] < Infinity && (u < 0 || cost[i] < cost[u]))
          u = i;
      if (u < 0) return [];
      if (u === 1) {
        const path = [];
        while (u) {
          path.unshift(nodes[u]);
          u = prev[u];
        }
        return path;
      }
      seen.add(u);
      nodes.forEach((v, i) => {
        const c = cost[u] + dist(nodes[u], v);
        if (!seen.has(i) && c < cost[i] && clear(nodes[u], v)) {
          cost[i] = c;
          prev[i] = u;
        }
      });
    }
  }
  return { clear, valid, route };
}
