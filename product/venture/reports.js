import { displayName } from "./profiles.js";
import { aim, groupName } from "./choices.js";
import { playbooks, policy } from "./roles.js";
import { fxNote } from "./currency.js";
import { strategies, markets, sectors } from "./catalog.js";
import { project, breakdown, plan, fixed, revenue, runway } from "./engine.js";
import { download } from "../trusted/ui.js";
export function analysisViews(ui) {
  const {
    t,
    en,
    el,
    div,
    grid,
    stat,
    h,
    b,
    p,
    small,
    row,
    title,
    card,
    btn,
    goBtn,
    money,
    fx,
    fold,
    pct,
    tx,
    stats,
    kpi,
    months,
    risk,
    eventLabel,
    main,
    view,
    current,
    file,
    open,
    ctx,
    review,
    office,
    portfolio,
  } = ui;
  function table(names, rows) {
    return div(
      "vx-table",
      el(
        "table",
        {},
        el(
          "thead",
          {},
          el("tr", {}, ...names.map((text) => el("th", { text }))),
        ),
        el(
          "tbody",
          {},
          ...rows.map((r) =>
            el("tr", {}, ...r.map((text) => el("td", { text }))),
          ),
        ),
      ),
    );
  }
  function lab() {
    const { session, s, choice } = ctx(),
      last = session.history.at(-1),
      base =
        choice || !last ? s : session.history.at(-2)?.state || session.start,
      a = choice || last?.plan || plan(s),
      list = div("vx-stack");
    main.append(
      title(
        "COUNTERFACTUAL LAB",
        t("같은 날, 다른 결정", "Same day, different choice"),
        t(
          "시장과 난수는 고정합니다. 선택이 위험도를 바꾸면 같은 난수에서도 사건은 달라질 수 있습니다.",
          "Same market and random draws. Changed risk can still trigger a different event.",
        ),
      ),
      row(
        b("Day " + base.day + "  →  " + (base.day + a.days)),
        b(tx(markets[a.market])),
        small("Seed " + base.seed),
      ),
      small(
        (a.settings?.role ?? base.role) +
          " · " +
          tx(playbooks[a.settings?.role ?? base.role].policy),
      ),
      list,
    );
    [
      a,
      ...strategies.map((v, i) => ({
        ...plan(base, i),
        days: a.days,
        event: a.event,
        market: a.market,
        ...(a.settings ? { settings: structuredClone(a.settings) } : {}),
        office: a.office,
        staff: a.staff ? structuredClone(a.staff) : null,
      })),
    ].forEach((alt, i) => {
      try {
        const out = project(base, alt),
          q = out.state;
        list.append(
          div(
            "vx-save",
            b(
              (i ? "" : t("기준 · ", "Reference · ")) +
                tx(strategies[alt.action]),
            ),
            row(
              stat(t("현금", "Cash"), money(q.cash)),
              stat(t("고객", "Customers"), q.users),
              stat(t("준비도", "Ready"), pct(q.ready)),
              stat(t("팀", "Team"), pct(q.health)),
              stat(t("보유 지분", "Ownership"), pct(q.equity)),
            ),
            btn(
              choice
                ? t("안건에 반영", "Use draft")
                : t("별도 기록으로 실행", "Fork this path"),
              () => {
                if (choice) {
                  review(alt);
                  return;
                }
                const copy = structuredClone(session);
                if (last) copy.history.pop();
                copy.history.push({
                  ...out,
                  plan: alt,
                  time: new Date().toISOString(),
                  reason: t("대안 비교", "Alternate run"),
                  expected: "",
                  reflection: "",
                  minutes: [],
                });
                copy.tasks = [];
                open(copy);
              },
            ),
          ),
        );
      } catch {
        list.append(
          p(
            tx(strategies[alt.action]) +
              " · " +
              t(
                "공간 정원과 금액을 확인하세요.",
                "Check capacity and amounts.",
              ),
          ),
        );
      }
    });
    if (choice) main.prepend(btn(t("← 편집으로", "← Draft"), () => review(a)));
  }
  function journal() {
    const { session } = ctx(),
      list = div("vx-stack");
    const search = el("input", {
      placeholder: t("회의·결정·메모 검색", "Search minutes, decisions, notes"),
      type: "search",
      oninput: render,
    });
    function render() {
      list.replaceChildren();
      session.history.forEach((z, i) => {
        const label =
          "Day " +
          z.state.day +
          " · " +
          tx(strategies[z.plan.action]) +
          " " +
          z.plan.title;
        if (
          !(label + JSON.stringify(z))
            .toLowerCase()
            .includes(search.value.toLowerCase())
        )
          return;
        list.prepend(
          fold(
            label,
            p(
              z.time.slice(0, 10) +
                " · " +
                z.state.role +
                " · " +
                money(z.state.cash),
            ),
            p(
              t("기대 / 이유 / 회고: ", "Expected / why / reflection: ") +
                [z.expected, z.reason, z.reflection]
                  .map((x) => x || "—")
                  .join(" / "),
            ),
            small(z.origin === "AI" ? "AI" : "Scenario"),
            ...z.minutes.map((v) => p(v.role + " · " + v.text)),
            btn(
              t("이 결정 직전부터 새로 운영", "Fork before this decision"),
              () =>
                open({
                  schema: session.schema,
                  start: session.start,
                  history: session.history.slice(0, i),
                  tasks: [],
                }),
            ),
          ),
        );
      });
      if (!list.childNodes.length)
        list.append(
          p(t("일치하는 결정이 없습니다.", "No matching decisions.")),
        );
    }
    main.append(
      title("DECISION JOURNAL", t("결정 일지", "Decision journal")),
      search,
      list,
    );
    render();
  }
  function classroom() {
    const { teams } = ctx(),
      canon = (d) => JSON.stringify({ ...d.start, teamLabel: "" }),
      same = teams.every(
        (d) =>
          canon(d) === canon(teams[0]) &&
          current(d).day === current(teams[0]).day,
      );
    main.append(
      title(
        "CLASSROOM",
        t("팀별 선택 토론", "Team debrief"),
        same
          ? t(
              "출발 조건과 기간이 같습니다. 선택과 사건을 함께 비교하세요.",
              "Same start and duration. Compare actions and shocks.",
            )
          : t(
              "기간 또는 시작 조건이 달라 직접 순위 비교가 어렵습니다.",
              "Different setup or duration. Avoid ranking these runs.",
            ),
      ),
      table(
        [
          "Team",
          "Day",
          t("현금", "Cash"),
          t("고객", "Customers"),
          t("팀", "Team"),
          t("준비", "Ready"),
          t("지분", "Ownership"),
        ],
        teams.map((d) => {
          const q = current(d);
          return [
            q.teamLabel || q.name,
            q.day,
            money(q.cash),
            q.users,
            pct(q.health),
            pct(q.ready),
            pct(q.equity),
          ];
        }),
      ),
      card(
        h(t("토론 질문", "Discuss")),
        p(
          t(
            "고객이 가장 많이 늘어난 팀은 무엇을 포기했나요? 투자금을 제외해도 현금이 늘었나요?",
            "What did the fastest growing team sacrifice? Did cash grow without funding?",
          ),
        ),
      ),
      ...teams.map((d) =>
        fold(
          current(d).teamLabel || current(d).name,
          ...d.history.map((z) =>
            p(
              z.state.day +
                " · " +
                tx(strategies[z.plan.action]) +
                " / " +
                z.ledger.events.map((e) => eventLabel(z.state, e)).join(", ") +
                " / " +
                z.reason +
                " / " +
                z.reflection,
            ),
          ),
        ),
      ),
      btn(t("다시 비교", "Compare again"), () => file(true)),
    );
  }
  function knowledge() {
    const { s } = ctx(),
      a = sectors[s.sector];
    main.append(
      title("KNOWLEDGE", s.industry, en ? a.taskEn : a.task),
      card(
        h(t("다음 검증", "Next check")),
        p(risk(s)),
        p(t("업종별 차질: ", "Industry shock: ") + (en ? a.eventEn : a.event)),
        p(
          t("한 건당 기본 기여액: ", "Base unit contribution: ") +
            money(s.price * (1 - s.cogs / 100)),
        ),
      ),
      ...[
        [
          t("자금이 버틸 기간", "Runway"),
          t(
            "현재 현금을 월 순소진액으로 나눕니다. 순소진액은 고정비와 이자에서 매출총이익을 뺀 값입니다. 현금이 마이너스일 때는 부족액을 뜻합니다.",
            "Cash divided by fixed expenses plus interest minus gross profit. Negative cash means unmet obligations.",
          ),
        ],
        [
          t("시장과 돌발 사건", "Market & shocks"),
          t(
            "시장 배수는 수요와 원가에 적용합니다. 준비도·신뢰·인력·가격은 월말 신규 고객을 바꾸며, 보안과 팀 상태는 사고·퇴사 위험을 바꿉니다.",
            "Market scales prospects and costs. Readiness, trust, staffing and price affect acquisitions; security and morale affect shocks.",
          ),
        ],
        [
          t("이 수치는 얼마나 믿을 수 있나요?", "How to interpret it"),
          t(
            "입력값과 규칙에 따른 가정 실험입니다. 업종 평균이나 실제 성공률이 아닙니다. 세금·상환일·매출채권은 별도로 검토하세요.",
            "Conditional exercise, not empirical sector benchmarks or odds of success. Review taxes, principal repayments and receivables separately.",
          ),
        ],
      ].map(([q, a]) => fold(q, p(a))),
    );
  }
  function outlook(s) {
    const book = playbooks[s.role];
    const cases = [s.market, s.market === 2 ? 0 : 2];
    return card(
      h(t("지금처럼 90일 더 운영하면", "Another 90 days on this plan")),
      b(
        s.role +
          " · " +
          tx(book.policy) +
          " · " +
          [t("미적용", "Off"), t("기본", "Standard"), t("집중", "Intensive")][
            s.focus ?? 0
          ] +
          " · " +
          money(policy(s).monthly) +
          t("/월", "/mo"),
      ),
      small(
        t(
          "같은 출발점과 사건 조건에서 추가 투자나 채용 없이 운영한 가정입니다.",
          "Same starting point and event settings, without new funding or hiring.",
        ),
      ),
      table(
        [
          t("시장", "Market"),
          t("90일 후 현금", "Cash at 90d"),
          t("고객", "Customers"),
          t("팀 상태", "Team"),
          t("준비도", "Readiness"),
          t("점검", "Review"),
        ],
        cases.map((market) => {
          try {
            const q = project(s, { ...plan(s), market, days: 90 }).state;
            return [
              tx(markets[market]),
              money(q.cash),
              q.users,
              pct(q.health),
              pct(q.ready),
              risk(q),
            ];
          } catch {
            return [
              tx(markets[market]),
              "—",
              "—",
              "—",
              "—",
              t("계산 범위를 초과했습니다.", "Outside modeling limits."),
            ];
          }
        }),
      ),
      en ? small(fxNote) : document.createTextNode(""),
    );
  }
  function reports() {
    const { session: d, s } = ctx(),
      history = d.history,
      all = [d.start, ...history.map((z) => z.state)],
      last = history.at(-1),
      sum = (k) => history.reduce((v, z) => v + z.ledger[k], 0);
    const cash = all.map((z) => z.cash),
      lo = Math.min(0, ...cash),
      hi = Math.max(1, ...cash),
      ns = "http://www.w3.org/2000/svg",
      svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 700 150");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", t("현금 흐름", "Cash trend"));
    const line = (points, color) => {
      const path = document.createElementNS(ns, "polyline");
      for (let [k, v] of Object.entries({
        points,
        fill: "none",
        stroke: color,
        "stroke-width": 3,
      }))
        path.setAttribute(k, v);
      svg.append(path);
    };
    const y = (v) => 140 - (130 * (v - lo)) / (hi - lo);
    line("0," + y(0) + " 700," + y(0), "#cedbd4");
    line(
      all
        .map((z, i) =>
          [(700 * z.day) / Math.max(1, s.day), y(z.cash)].join(","),
        )
        .join(" "),
      "#117456",
    );
    const totals = [0, 0, 0, 0];
    history.forEach((z, i) =>
      breakdown(all[i], z.plan).forEach((v, j) => (totals[j] += v)),
    );
    const rows = history.map((z) => [
      z.state.day,
      tx(strategies[z.plan.action]),
      fx.value(z.state.cash),
      fx.value(z.ledger.revenue),
      fx.value(z.ledger.cost),
      z.state.users,
      Math.round(z.state.ready),
      Math.round(z.state.health),
    ]);
    const names = [
      "Day",
      t("결정", "Action"),
      t("현금", "Cash (USD)"),
      t("매출", "Sales (USD)"),
      t("비용", "Cost (USD)"),
      t("고객", "Customers"),
      t("준비도", "Ready"),
      t("팀", "Team"),
    ];
    main.append(
      title(
        "VENTURE EXPERIENCE REPORT  /  DAY " + s.day,
        s.name + "   ·   " + displayName(s) + " / " + s.role,
        s.goal || s.item,
      ),
      stats(s),
      s.mode === 3 || s.mode === 2
        ? card(
            h(
              s.mode === 3
                ? t("수업 돌아보기", "Class debrief")
                : t("위기 대응 점검", "Crisis review"),
            ),
            p(
              s.mode === 3
                ? t("출발 대비 고객 변화: ", "Customers vs start: ") +
                    (s.users - d.start.users) +
                    t(
                      " · 자금 조달 제외 현금 변화: ",
                      " · Cash change before funding: ",
                    ) +
                    money(s.cash - d.start.cash - sum("funding"))
                : s.cash >= 0 && (runway(s) === null || runway(s) >= 3)
                  ? t(
                      "3개월 운영 자금이 확보됐습니다. 지분과 팀 상태도 비교하세요.",
                      "Three months covered. Inspect dilution and morale.",
                    )
                  : t(
                      "아직 3개월분이 부족합니다. 비용과 투자 대안을 비교하세요.",
                      "Under three months. Compare cuts and financing.",
                    ),
            ),
            p(
              t(
                "어떤 가정이 틀리면 이 결정을 뒤집겠습니까?",
                "What would reverse this decision?",
              ),
            ),
          )
        : document.createTextNode(""),
      row(
        btn(t("인쇄 · PDF", "Print · PDF"), () => window.print()),
        btn("CSV", () =>
          download(
            "\uFEFF" + [names, ...rows].map((r) => r.join(",")).join("\n"),
            "ASNM.csv",
            "text/csv",
          ),
        ),
        btn("JSON", () =>
          download(JSON.stringify(d), "ASNM-run.json", "application/json"),
        ),
        btn(t("결정 일지", "Journal"), () => view(journal)),
      ),
      outlook(s),
      card(
        h(t("다음 주 우선순위", "Priorities for next week")),
        p(risk(s)),
        p(
          t("현재 우선순위: ", "Current focus: ") +
            (aim(s, en) || tx(playbooks[s.role].policy)),
        ),
        p(tx(playbooks[s.role].next)),
        p(
          t("7일 안에 확인할 항목: ", "Within 7 days: ") +
            (en ? sectors[s.sector].taskEn : sectors[s.sector].task),
        ),
        p(
          t("점검할 위험: ", "Watch for: ") +
            (en ? sectors[s.sector].eventEn : sectors[s.sector].event),
        ),
        ...d.tasks.map((z) =>
          p(z.who + " / " + z.text + " · " + (z.result || "Day " + z.due)),
        ),
      ),
      card(
        h(t("현금 흐름 · 원", "Cash bridge · USD")),
        p(money(d.start.cash) + "  →  " + money(s.cash)),
        last
          ? svg
          : p(
              t(
                "첫 결정을 확정하면 추세가 나타납니다.",
                "Confirm a decision to see the trend.",
              ),
            ),
        grid(
          ...[
            ["revenue", "매출", "Sales"],
            ["cogs", "원가", "COGS"],
            ["payroll", "급여", "Payroll"],
            ["space", "공간", "Space"],
            ["other", "기타 고정비", "Other"],
            ["expense", "실행비", "Actions"],
            ["extra", "사건 비용", "Events"],
            ["profit", "영업손익", "Operating result"],
            ["interest", "이자", "Interest"],
            ["funding", "투자 유입", "Funding"],
            ["capex", "설비", "Equipment"],
            ["depositChange", "보증금 증감", "Deposit change"],
          ].map(([k, ko, eng]) => stat(t(ko, eng), money(sum(k)))),
        ),
        p(
          t("보유 지분 ", "Ownership ") +
            pct(s.equity) +
            " / " +
            t(
              "시작 현금은 입주비 차감 후 금액입니다.",
              "Opening cash is net of setup.",
            ),
        ),
      ),
      card(
        h(t("현금 변화의 원인", "What changed cash?")),
        grid(
          ...totals.map((v, i) =>
            stat(
              t(
                ["기본 운영", "결정 효과", "시장 환경", "돌발 사건"][i],
                ["Baseline", "Decision", "Market", "Shock"][i],
              ),
              money(v),
            ),
          ),
        ),
        p(
          t(
            "매 결정마다 안정 시장에서 유지한 경우 → 결정 적용 → 시장 적용 → 사건 적용 순으로 잔액 차이를 더했습니다. 자금 조달도 결정 효과에 포함됩니다.",
            "Per turn: stable baseline, then decision, then market, then shock. Funding is part of decisions.",
          ),
        ),
        goBtn(t("다른 선택 비교", "Compare paths"), () => view(lab)),
      ),
      card(
        h(t("결정별 변화", "Decision history")),
        table(names, rows),
        ...history.map((z) =>
          p(
            "Day " +
              z.state.day +
              " · " +
              [
                z.state.role +
                  " · " +
                  tx(playbooks[z.state.role].policy) +
                  " ×" +
                  (z.state.focus ?? 0),
                z.plan.title,
                z.reason,
                z.expected,
                z.reflection,
                ...z.ledger.events.map((v) => eventLabel(z.state, v)),
              ]
                .filter(Boolean)
                .join(" / "),
          ),
        ),
      ),
      card(
        h(t("출발 조건과 내 가정", "Starting assumptions")),
        p(
          [
            d.start.industry,
            d.start.item,
            groupName(d.start, en),
            d.start.model,
            d.start.region,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
        p(
          [d.start.tech, d.start.culture, d.start.notes]
            .filter(Boolean)
            .join(" / "),
        ),
        p(
          t("창업 관점 / 역할: ", "Founder lens / role: ") +
            (d.start.founder || "—") +
            " / " +
            d.start.role,
        ),
        p(
          t(
            "시작 현금 / 보증금 / 설치비: ",
            "Pre-entry cash / deposit / setup: ",
          ) +
            [d.start.initial, d.start.deposit, d.start.equipment]
              .map(money)
              .join(" / "),
        ),
        p(
          t("매출원가율 / 유지율: ", "Cost ratio / retention: ") +
            [s.cogs, s.retention].map(pct).join(" / "),
        ),
        p("Seed " + d.start.seed + " · " + tx(markets[s.market])),
      ),
      small(
        t(
          "조건에 따른 모의 결과입니다. 실제 매출 예측이나 성공 확률이 아닙니다.",
          "Scenario outcomes, not real-world forecasts or odds.",
        ),
      ),
    );
  }
  return { lab, knowledge, journal, classroom, reports };
}
