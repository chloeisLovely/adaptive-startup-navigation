export const groups = [
  [
    "개인 소비자",
    "Consumers",
    "결제 전 망설이는 이유를 물어보세요.",
    "Ask what stops first purchases.",
  ],
  [
    "소상공인·자영업자",
    "Small businesses",
    "월 사용료보다 아끼는 시간이 큰지 확인하세요.",
    "Check time saved against the monthly fee.",
  ],
  [
    "스타트업·중소기업",
    "Startups & SMEs",
    "구매 결정권자와 첫 유료 시험을 잡으세요.",
    "Arrange a paid pilot with a decision maker.",
  ],
  [
    "대기업",
    "Enterprises",
    "납품 기준과 대금 지급일을 먼저 확인하세요.",
    "Confirm delivery standards and payment dates.",
  ],
  [
    "정부·공공기관",
    "Public sector",
    "조달 일정과 예산을 집행할 수 있는 시점을 확인하세요.",
    "Check procurement and budget windows.",
  ],
  [
    "학교·교육기관",
    "Schools & training",
    "한 반에서 효과를 확인하고 재계약 조건을 정하세요.",
    "Run one class and agree on renewal criteria.",
  ],
  [
    "병원·의료기관",
    "Healthcare providers",
    "도입 전 담당자와 현장 검증 조건을 정하세요.",
    "Agree on field validation before rollout.",
  ],
  [
    "해외 고객·유통사",
    "International buyers",
    "현지 유통 비용과 정산 주기를 확인하세요.",
    "Confirm local distribution costs and settlement dates.",
  ],
  [
    "비영리·지역사회",
    "Nonprofits & communities",
    "수혜자와 비용을 부담할 기관을 구분하세요.",
    "Identify both beneficiaries and payers.",
  ],
];
export const groupName = (s, en) =>
  [
    ...(s.segments || []).map((i) => groups[i][en ? 1 : 0]),
    s.otherBuyer?.trim(),
  ]
    .filter(Boolean)
    .join(" · ") || s.customer;
export const prompts = {
  CTO: [
    ["시제품", "Prototype"],
    ["품질 검증", "Quality"],
    ["개발 일정", "Delivery"],
  ],
  CFO: [
    ["고정비", "Overhead"],
    ["현금 회수", "Collections"],
    ["투자·지분", "Funding"],
  ],
  CMO: [
    ["고객 확보 비용", "Acquisition costs"],
    ["매출총이익", "Margin"],
    ["재구매", "Repeat sales"],
  ],
  CPO: [
    ["사용성", "Usability"],
    ["기능 개선", "Features"],
    ["이탈 방지", "Retention"],
  ],
  COO: [
    ["공급망", "Supply"],
    ["원가", "Costs"],
    ["납기", "Delivery"],
  ],
  CHRO: [
    ["채용", "Hiring"],
    ["업무량", "Workload"],
    ["대체 인력", "Backup staff"],
  ],
  CISO: [
    ["접근 권한", "Access"],
    ["데이터 보호", "Data protection"],
    ["사고 대응", "Incidents"],
  ],
  CXO: [
    ["첫 경험", "Onboarding"],
    ["고객 지원", "Support"],
    ["재이용", "Renewals"],
  ],
};
export const aim = (s, en) =>
  s.role === "CEO"
    ? groupName(s, en)
    : [
        ...(s.priorities?.[s.role]?.items || []).map(
          (i) => prompts[s.role][i][en ? 1 : 0],
        ),
        s.priorities?.[s.role]?.custom,
      ]
        .filter(Boolean)
        .join(" · ");
export function resizeTeam(q, total, person, sectors, en) {
  if (!Number.isInteger(total) || total < 1 || total > 100)
    throw Error("Team size");
  q.staff.splice(total - 1);
  while (q.staff.length < total - 1) {
    const i = q.staff.length;
    const item = person(
      q,
      i,
      i === 0 ? "CFO" : en ? sectors[q.sector].jobEn : sectors[q.sector].job,
    );
    item.avatar = [
      6, 9, 12, 13, 15, 14, 8, 2, 10, 7, 5, 11, 0, 4, 3, 1, 16, 17,
    ][i % 18];
    q.staff.push(item);
  }
  q.teamChosen = true;
}
