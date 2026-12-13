import {
  el,
  button,
  card,
  details,
  note,
  row,
  select,
  field,
} from "../trusted/ui.js";
import { sectors } from "./catalog.js";
const curated = [
  [
    [0, 7, 9, 15],
    "Stanford HAI",
    "2026",
    "https://hai.stanford.edu/ai-index/2026-ai-index-report/economy",
    "AI Index는 조사 조직의 88%가 AI를 사용했다고 보고했습니다.",
    "The AI Index reports AI use in 88% of surveyed organizations.",
    "사용과 유료 도입은 다릅니다. 실제 구매 승인자는 누구인가요?",
    "Use is not purchase. Who signs off on a paid plan?",
  ],
  [
    [1, 4, 14],
    "UNESCO",
    "2026-08-25",
    "https://www.unesco.org/en/articles/education-age-ai-ministerial-statement-be-adopted-unescos-digital-learning-week?hub=66678",
    "UNESCO는 AI 시대 교육을 주제로 디지털 학습 주간 계획을 발표했습니다.",
    "UNESCO announced Digital Learning Week focused on education in the AI age.",
    "한 기관과 도입 전후 학습 성과를 비교할 수 있나요?",
    "Can a partner measure outcomes before and after a pilot?",
  ],
  [
    [2, 6],
    "ESA",
    "2026",
    "https://commercialisation.esa.int/esa-announces-the-laureates-of-the-2026-rising-stars-award/",
    "유럽우주국이 2026년 우주 분야 라이징 스타 선정 기업을 공개했습니다.",
    "ESA released its 2026 Rising Stars selection.",
    "비슷한 기업은 어떤 시험으로 첫 거래를 만들었을까요?",
    "What evidence helped a peer win its first order?",
  ],
  [
    [3, 5, 11, 12],
    "IEA",
    "2026-02-06",
    "https://www.iea.org/reports/electricity-2026",
    "IEA는 데이터센터와 전기화가 전력 수요 증가를 뒷받침할 것으로 전망했습니다.",
    "IEA expects electrification and data centres to drive electricity demand.",
    "전력 비용이 바뀌면 한 건당 얼마가 남나요?",
    "What is left per sale when power costs change?",
  ],
  [
    [8, 10, 13, 16],
    "World Bank",
    "2026-06-11",
    "https://www.worldbank.org/en/news/press-release/2026/06/11/global-economic-prospects-june-2026-press-release",
    "세계은행은 6월 발표에서 2026년 세계 성장률을 2.5%로 전망했습니다.",
    "The June forecast put global growth at 2.5% for 2026.",
    "발주가 한 달 늦어져도 급여를 지급할 수 있나요?",
    "Can payroll survive a one-month order delay?",
  ],
];
export function dailyBrief(c) {
  const { project: p, t, lang, save } = c,
    local = (a) => (lang === "ko" ? a.ko : a.en);
  const prefs = (p.briefPrefs ??= {
    sector:
      sectors.find((a) =>
        a.match.test(p.marketDraft?.topic || p.company?.industry || ""),
      )?.id || 0,
    time: "08:30",
    channel: "app",
    stars: [],
    log: [],
  });
  if (
    !Array.isArray(prefs.stars) ||
    !Array.isArray(prefs.log) ||
    !Number.isInteger(prefs.sector) ||
    !sectors[prefs.sector]
  ) {
    delete p.briefPrefs;
    return dailyBrief(c);
  }
  const host = details(
      "Daily Venture Brief  ·  " +
        t("관심 분야 소식과 기회", "Signals & opportunities"),
    ),
    area = el("div", { class: "tw-stack" }),
    state = note(""),
    preview = note("");
  let feed = curated;
  function generate(record = false, book = false) {
    const interest = local(sectors[prefs.sector]),
      items = feed
        .slice()
        .sort(
          (a, b) =>
            Number(b[0].includes(prefs.sector)) -
            Number(a[0].includes(prefs.sector)),
        );
    const signals = book
      ? items.filter((a) => prefs.stars.includes(a[3]))
      : items.slice(0, 3);
    const stamp = new Date().toLocaleDateString(lang),
      text =
        interest +
        " · " +
        signals.map((s) => s[1] + " — " + t(s[4], s[5])).join(" / ");
    if (record) {
      prefs.log.unshift(stamp + " · " + text);
      prefs.log.length = Math.min(14, prefs.log.length);
      save();
    }
    preview.textContent =
      (prefs.channel === "app"
        ? t("앱에서 확인", "In-app")
        : t("발송 미리보기 · 미발송", "Preview only · not sent")) +
      " / " +
      prefs.time +
      " · " +
      text;
    state.textContent =
      (feed === curated
        ? t(
            "발행 연도·일자가 표시된 선별 자료입니다. 실시간 뉴스가 아닙니다.",
            "Curated reading with source dates. Not live news.",
          )
        : t("업데이트된 자료와 선별 자료", "Updated and curated sources")) +
      " · " +
      interest;
    area.replaceChildren(
      ...signals.map(([ids, source, date, url, ko, en, qk, qe]) => {
        const star = prefs.stars.includes(url),
          question = t(qk, qe);
        const adopt = (mode) => {
          p.briefSignal = {
            title: question,
            url,
            date,
            source,
            sector: prefs.sector,
          };
          p.entryQuestion = question;
          if (!p.company.industry) p.company.industry = interest;
          if (save() !== false) c.go(mode);
        };
        return card(
          el("a", {
            text: source + "  /  " + date + " ↗",
            href: url,
            target: "_blank",
            rel: "noopener noreferrer",
          }),
          el("strong", { text: t(ko, en) }),
          note(t("검토할 가설 · ", "Explore · ") + question),
          row(
            button(
              star ? "★" : "☆",
              () => {
                prefs.stars = star
                  ? prefs.stars.filter((v) => v !== url)
                  : [...prefs.stars, url];
                save();
                generate(false, book);
              },
              { "aria-label": t("북마크 전환", "Toggle bookmark") },
            ),
            button(t("회사 설계에 연결", "Use in builder"), () =>
              adopt("builder"),
            ),
            button(t("회의 질문으로", "Bring to venture"), () =>
              adopt("world"),
            ),
          ),
        );
      }),
      details(
        t("최근 브리핑", "Brief history"),
        ...prefs.log.map((x) => note(String(x))),
      ),
    );
    if (!signals.length)
      area.prepend(note(t("저장한 소식이 없습니다.", "No saved signals.")));
  }
  const opt = select(
    "brief-interest",
    t("관심 분야", "Interest"),
    prefs.sector,
    sectors.map((a) => [a.id, local(a)]),
    (v) => {
      prefs.sector = +v;
      save();
      generate();
    },
  );
  host.append(
    row(
      opt,
      button(t("브리핑 만들기", "Generate brief"), () => generate(true), {
        class: "tw-primary",
      }),
      button(t("★ 보관함", "★ Saved"), () => generate(false, true)),
    ),
    state,
    details(
      t("시간·채널·미리보기", "Time, channel & preview"),
      row(
        field(
          "brief-time",
          t("선호 시간 · 기기 기준", "Preferred device time"),
          prefs.time,
          (v) => {
            prefs.time = v;
            save();
            generate();
          },
          { type: "time" },
        ),
        select(
          "brief-channel",
          t("채널", "Channel"),
          prefs.channel,
          [
            ["app", t("앱", "In-app")],
            ["email", "Email · Preview"],
            ["kakao", "Kakao · Preview"],
          ],
          (v) => {
            prefs.channel = v;
            save();
            generate();
          },
        ),
      ),
      preview,
      note(
        t(
          "외부 발송은 꺼져 있습니다. 앱 알림은 이 화면이 열려 있을 때만 표시됩니다.",
          "No external delivery. In-app reminders require this screen to stay open.",
        ),
      ),
      button(t("이 화면에서 알림 켜기", "Enable reminder here"), () => {
        prefs.enabled = true;
        save();
        c.notify(t("알림 켜짐", "Reminder enabled"));
      }),
      button(t("알림 해제", "Turn off"), () => {
        prefs.enabled = false;
        save();
        c.notify(t("알림 해제됨", "Reminder off"));
      }),
    ),
    area,
  );
  generate();
  const timer = globalThis.window?.setInterval?.(() => {
    if (!host.isConnected) {
      clearInterval(timer);
      return;
    }
    const now = new Date(),
      day = now.toDateString();
    if (
      prefs.enabled &&
      prefs.channel === "app" &&
      prefs.time === now.toTimeString().slice(0, 5) &&
      prefs.sent !== day
    ) {
      prefs.sent = day;
      host.open = true;
      generate(true);
      c.notify(t("오늘의 브리핑이 준비됐습니다.", "Your brief is ready."));
    }
  }, 15000);
  timer?.unref?.();
  const url = globalThis.ASNM_CONFIG?.briefFeedUrl;
  if (url)
    fetch(url, { credentials: "omit" })
      .then((r) => r.json())
      .then((data) => {
        const unique = new Set(curated.map((x) => x[3]));
        const more = data
          .slice(0, 30)
          .filter(
            (x) =>
              Array.isArray(x) &&
              x.length === 8 &&
              Array.isArray(x[0]) &&
              x
                .slice(1)
                .every((y) => typeof y === "string" && y.length < 500) &&
              /^https:\/\//.test(x[3]) &&
              !unique.has(x[3]) &&
              unique.add(x[3]),
          );
        if (more.length) {
          feed = more.concat(curated);
          generate();
        }
      })
      .catch(() => {});
  return host;
}
