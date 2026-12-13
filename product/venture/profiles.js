export const profiles = [
  ["Maya", 31],
  ["Theo", 33],
  ["Elise", 27],
  ["Alex", 29],
  ["Yuna", 32],
  ["Leo", 28],
  ["Kwame", 29],
  ["Anna", 54],
  ["Omar", 38],
  ["Noor", 33],
  ["Martin", 61],
  ["Jin", 30],
  ["Grace", 67],
  ["Minh", 21],
  ["Priya", 45],
  ["Mateo", 48],
  ["Lia", 24],
  ["Jun", 72],
];
export const displayName = (s) => s.leader?.trim() || profiles[s.avatar][0];
export const venue = (i) =>
  ["studio", "school", "lab", "factory"][i] ??
  (i === 16 ? "home" : "venue" + i);
export const sets = [
  ["제품 개발 스튜디오", "Product studio"],
  ["러닝 센터", "Learning center"],
  ["위성 조립동", "Satellite integration hall"],
  ["스마트 생산라인", "Smart production line"],
  ["영상진단센터", "Imaging center"],
  ["웨이퍼 클린룸", "Wafer cleanroom"],
  ["로봇 개발실", "Robotics lab"],
  ["금융 관제실", "Trading floor"],
  ["주문·배송 센터", "Fulfillment hub"],
  ["촬영 스튜디오", "Film studio"],
  ["여행 라운지", "Travel lounge"],
  ["신재생에너지 설계실", "Clean energy studio"],
  ["스마트 온실", "Smart greenhouse"],
  ["전략 자문실", "Advisory suite"],
  ["커뮤니티 공방", "Community workshop"],
  ["플랫폼 운영실", "Network operations"],
  ["창업가의 작업실", "Founder’s workspace"],
];
// Bounds in the original two photographic cast sheets, in pixels.
export function cut(i) {
  if (i < 6) return ["people", 362 * i + 1, 0, 360, 724, 2172, 724];
  const j = i - 6,
    row = j >= 6 ? 1 : 0;
  const edges = [56, 291, 526, 764, 1010, 1253, 1500],
    k = j % 6;
  return [
    "founders",
    edges[k],
    row ? 516 : 0,
    edges[k + 1] - edges[k],
    row ? 508 : 516,
    1536,
    1024,
  ];
}

// A saved venture can predate the expanded cast. Give the founder priority,
// then preserve the first owner of each face. Never mutate the replay data.
export function castFor(s) {
  const list = [
    { avatar: s.avatar, name: displayName(s), job: s.role },
    ...s.staff,
  ];
  const used = new Set(list.slice(0, profiles.length).map((p) => p.avatar)),
    seen = new Set();
  const spare = [
    10, 14, 7, 6, 12, 9, 15, 13, 17, 8, 16, 11, 0, 1, 2, 3, 4, 5,
  ].filter((i) => !used.has(i));
  return list.map((p) => {
    if (seen.has(p.avatar) && spare.length)
      return { ...p, avatar: spare.shift() };
    seen.add(p.avatar);
    return { ...p };
  });
}
const specialties = {
  CTO: /\bCTO\b|기술|개발|엔지니어|연구|engineer|developer|tech|research/i,
  CFO: /\bCFO\b|재무|회계|financ|accounting/i,
  Growth: /\b(CMO|CRO)\b|성장|마케팅|영업|growth|marketing|sales/i,
  Customer: /\bCXO\b|고객|상담|support|customer/i,
  Product: /\bCPO\b|제품|기획|디자인|product|design/i,
  Investor: /투자|invest/i,
};
// Agenda perspectives aren't additional employees. Assign by role, independently
// of turn order; distribute unfilled perspectives over real participants.
export function speakerMap(cast) {
  const seats = new Map(),
    load = cast.map(() => 0);
  for (const [role, re] of Object.entries(specialties)) {
    const index = cast.findIndex(
      (p) => p.job.toUpperCase() === role.toUpperCase(),
    );
    const match = index < 0 ? cast.findIndex((p) => re.test(p.job)) : index;
    if (match >= 0) {
      seats.set(role, match);
      load[match]++;
    }
  }
  for (const role of Object.keys(specialties)) {
    if (seats.has(role)) continue;
    const i = load.indexOf(Math.min(...load));
    seats.set(role, i);
    load[i]++;
  }
  return seats;
}
// Lip centre in each original portrait crop, plus the direction of its gaze.
export const landmarks = [
  [249, 113, 1],
  [222, 114, 1],
  [166, 118, -1],
  [210, 104, 1],
  [199, 109, 1],
  [130, 104, -1],
  [141, 68, 1],
  [142, 73, 1],
  [149, 71, 1],
  [102, 80, -1],
  [111, 69, -1],
  [99, 78, -1],
  [145, 66, 1],
  [141, 67, 1],
  [137, 61, 1],
  [107, 65, -1],
  [158, 73, 1],
  [102, 71, -1],
];
