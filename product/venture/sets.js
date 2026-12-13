// Metres, camera-space staging. Art projection and floor picking share a lens.
export const lens = { y: 4.4, z: -10, slope: 0.345, half: 0.32, aspect: 1.5 };
export function projectUV(x, y, z) {
  const d = z - lens.z,
    h = lens.y - y,
    k = d + lens.slope * h;
  return [
    0.5 + (x * Math.hypot(1, lens.slope)) / (2 * lens.half * lens.aspect * k),
    0.5 - (h - d * lens.slope) / (2 * lens.half * k),
  ];
}
// Front corners of desk / lounge, back equipment depth, walking lane.
const plans = [
  [1.25, 1.62, 0.08, 2.78],
  [1.16, 1.55, 0.23, 2.86],
  [1.5, 1.58, -0.06, 2.95],
  [1.03, 1.47, 0.02, 2.57],
  [2.15, 2.22, -0.55, 2.86],
  [2.04, 2.31, -0.45, 2.71],
  [2.15, 2.18, -0.49, 2.62],
  [2.23, 2.43, -0.6, 2.85],
  [1.95, 2.28, -0.62, 2.38],
  [1.88, 2.47, -0.67, 2.71],
  [1.9, 2.28, -0.67, 2.9],
  [1.95, 2.16, -0.48, 2.7],
  [2.03, 1.89, -0.23, 2.12],
  [2.02, 1.89, -0.45, 2.66],
  [2.01, 1.82, -0.22, 2.48],
  [2.12, 1.96, -0.38, 2.76],
  [1.12, 1.23, 0.22, 2.85],
];
// Seat cushions in the room artwork (normalised by a common 275x183
// reference viewport). Unproject at seat height, not at the floor.
const cushions = [
  [188, 131],
  [193, 126],
  [185, 135],
  [226, 129],
  [38, 153],
  [38, 153],
  [37, 153],
  [38, 153],
  [33, 140],
  [31, 137],
  [32, 139],
  [36, 145],
  [35, 139],
  [36, 140],
  [37, 140],
  [38, 141],
  [249, 128],
];
function seatAnchor(i) {
  const [x, y] = cushions[i],
    h = lens.y - 0.43;
  const tangent = ((2 * y) / 183 - 1) * lens.half;
  const d = (h * (1 - tangent * lens.slope)) / (tangent + lens.slope);
  return [
    (((2 * x) / 275 - 1) * lens.half * lens.aspect * (d + lens.slope * h)) /
      Math.hypot(1, lens.slope),
    lens.z + d,
  ];
}
export function layout(i, count) {
  const [left, right, edge, back] = plans[i],
    reverse = i < 4 || i === 16;
  // Keep the middle aisle free, with staggered conversation groups between
  // the front furniture and equipment at the rear of each individual venue.
  const near = edge + 1.5,
    far = back - 0.43;
  const people = [
    [-1.86, near + 0.1],
    [1.92, far],
    [-3.34, far],
    [3.48, near],
    [-0.78, 3.38],
    [0.79, 3.06],
  ];
  const blocks = [
    [
      -(6 + left) / 2,
      (edge - 5) / 2,
      6 - left,
      edge + 5,
      reverse ? 0.82 : 0.68,
    ],
    [
      (6 + right) / 2,
      (edge - 5) / 2,
      6 - right,
      edge + 5,
      reverse ? 0.68 : 0.82,
    ],
    [-3.95, (back + 6) / 2, 4.5, 6 - back, 1.95],
    [3.95, (back + 6) / 2, 4.5, 6 - back, 2.05],
  ];
  const seat = seatAnchor(i);
  const approach = reverse ? [right - 0.53, -2.27] : [-left + 0.53, -2.49];
  return {
    blocks,
    people,
    seat,
    approach,
    reverse,
    colliders: [
      ...blocks,
      ...people.slice(0, count).map(([x, z]) => [x, z, 0.74, 0.74]),
    ],
  };
}
