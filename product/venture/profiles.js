export const profiles = [
  ["Maya", 34],
  ["Theo", 47],
  ["Elise", 55],
  ["Alex", 39],
  ["Yuna", 43],
  ["Leo", 29],
  ["Kwame", 26],
  ["Anna", 49],
  ["Omar", 36],
  ["Noor", 32],
  ["Martin", 62],
  ["Jin", 28],
  ["Grace", 68],
  ["Minh", 21],
  ["Priya", 43],
  ["Mateo", 47],
  ["Lia", 22],
  ["Jun", 71],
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
