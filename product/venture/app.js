import { meetingView } from "./meeting.js";
import {
  castFor,
  speakerMap,
  profiles,
  venue,
  displayName,
  sets,
  cut,
} from "./profiles.js";
import { groups, aim, prompts, resizeTeam, groupName } from "./choices.js";
import { studio } from "./studio.js";
import { playbooks } from "./roles.js";
import { units, fxNote } from "./currency.js";
import { clips } from "./clips.js";
import { narration } from "./sound.js";
import { consult } from "./advisor.js";
import { el, download } from "../trusted/ui.js";
import { buildState } from "../trusted/model.js";
import { designRows } from "../service/design.js";
import { voiceControls } from "../v6/speech.js";
import {
  sectors,
  rooms,
  markets,
  strategies,
  events,
  modes,
  jobs,
} from "./catalog.js";
import {
  plan,
  start,
  project,
  seedState,
  fromProject,
  person,
  runway,
  revenue,
  fixed,
  breakdown,
  replay,
  scenario,
} from "./engine.js";
import { analysisViews } from "./reports.js";
const assets = new URL("./art/", import.meta.url);
const key = "asnm:" + new URL("../../", import.meta.url).pathname + ":venture:";
const uid = () => crypto.randomUUID();
const clone = structuredClone;
const current = (d) => d.history.at(-1)?.state || d.start;
const art = (id) => new URL(id + ".webp", assets).href;
const div = (cls, ...items) =>
  el(
    "div",
    { class: cls },
    ...items.flat().filter((x) => x != null && x !== false),
  );
const row = (...items) => div("vx-row", ...items),
  grid = (...items) => div("vx-grid", ...items);
const tag = (k, text) => el(k, { text }),
  h = (x) => tag("h2", x),
  p = (x) => tag("p", x),
  small = (x) => tag("small", x),
  b = (x) => tag("strong", x);
const card = (...items) => div("vx-card", ...items);
const fold = (label, ...nodes) =>
  el("details", {}, tag("summary", label), ...nodes.filter(Boolean));
const btn = (text, onclick, cls = "") =>
  el("button", { type: "button", text, onclick, class: cls });
const goBtn = (text, f) => btn(text + "  →", f, "solid");
const face = (i) => {
  const [file, x, y, w, h, W, H] = cut(i);
  const crop = w * 0.93,
    px = x + w * 0.035,
    py = y + h * 0.005;
  return el("span", {
    class: "vx-cast",
    style:
      "background-image:url(" +
      art(file) +
      ");background-size:" +
      (100 * W) / crop +
      "% " +
      (100 * H) / crop +
      "%;background-position:" +
      (100 * px) / (W - crop) +
      "% " +
      (100 * py) / (H - crop) +
      "%",
  });
};
const body = (i) => {
  const [file, x, y, w, h, W, H] = cut(i);
  return el("div", {
    class: "vx-body",
    style: `background-image:url(${art(file)});background-size:${(100 * W) / w}% ${(100 * H) / h}%;background-position:${(100 * x) / (W - w)}% ${(100 * y) / (H - h || 1)}%;aspect-ratio:${w}/${h}`,
  });
};
const n = (x) => Math.round(x).toLocaleString("en-US");

const pct = (x) => Math.round(x) + "%";
const stat = (name, v) => div("vx-stat", small(name), b(v));
const pick = (label, value, options, change) => {
  const node = el(
    "select",
    { onchange: () => change(node.value) },
    ...options.map((v, i) => el("option", { value: i, text: v })),
  );
  node.value = value;
  return el("label", {}, label, node);
};
const field = (label, obj, k, type = "text", change = null, max = 500) => {
  const input = el("input", {
    type,
    value: obj[k] ?? "",
    maxlength: max,
    step: "any",
    oninput: () => {
      obj[k] = type === "number" ? input.valueAsNumber : input.value;
      change?.();
    },
  });
  return el("label", {}, label, input);
};
export function renderWorld(c) {
  const { t, lang, project: source } = c,
    en = lang === "en",
    loc = (x) => (en ? x.en : x.ko),
    tx = (x) => t(x[0], x[1]);
  const ageOf = (i) => profiles[i][1] + t("세", "");
  const names = profiles.map(([name], i) => name + " · " + ageOf(i));
  const root = el("div", { class: "vx", lang }),
    toast = el("div", { class: "vx-toast", role: "status" }),
    main = el("main");
  const style = el("link", {
    rel: "stylesheet",
    href: new URL("venture.css", import.meta.url).href,
  });
  document.head.append(style);
  document.body.append(root);
  document.body.classList.add("in-venture");
  const fx = units(lang),
    money = fx.money;
  const sound = narration(lang, () =>
    toastMsg(
      t(
        "재생할 수 없습니다. 자막을 확인하세요.",
        "Audio unavailable. Follow the captions.",
      ),
    ),
  );
  let session,
    id,
    draft,
    choice,
    s,
    meta,
    minute = [],
    route,
    focus,
    warning = "",
    zoom = 1,
    x = 49,
    y = 66,
    rate = 1,
    stopRequest,
    timer,
    voices = [],
    light = false,
    selected = 0,
    teams = [];
  function toastMsg(msg) {
    clearTimeout(timer);
    toast.textContent = msg;
    timer = setTimeout(() => (toast.textContent = ""), 5200);
  }
  let world, place;
  function stop() {
    world?.dispose();
    world = null;
    sound.stop();
    stopRequest?.abort();
    voices.forEach((x) => x.dispose());
    voices = [];
  }
  function dispose() {
    stop();
    sound.dispose();
    clearTimeout(timer);
    style.remove();
    root.remove();
    document.body.classList.remove("in-venture");
    document.removeEventListener("keydown", keys);
  }
  let lastSaved = null;
  function write() {
    try {
      const stored = localStorage.getItem(key + id);
      if (stored !== lastSaved) {
        id = uid();
        toastMsg(
          t(
            "다른 창의 변경을 보존하고 새 기록으로 저장합니다.",
            "Changes in another tab preserved; saving as a new run.",
          ),
        );
      }
      const payload = JSON.stringify(session);
      localStorage.setItem(key + id, payload);
      lastSaved = payload;
      warning = "";
    } catch {
      warning = t(
        "자동 저장 실패 · JSON으로 내려받으세요.",
        "Autosave failed. Download JSON.",
      );
    }
  }
  function list() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith(key)) {
          try {
            let d = JSON.parse(localStorage.getItem(k));
            out.push([k.slice(key.length), current(d)]);
          } catch {}
        }
      }
    } catch {}
    return out;
  }
  function read(k) {
    return replay(JSON.parse(localStorage.getItem(key + k)));
  }
  function open(data, k = uid()) {
    session = data;
    id = k;
    lastSaved = null;
    try {
      lastSaved = localStorage.getItem(key + k);
    } catch {}
    write();
    s = current(session);
    choice = null;
    minute = [];
    place = undefined;
    x = 49;
    y = 66;
    zoom = 1;
    selected = 0;
    view(office);
  }
  function view(fn) {
    stop();
    if (fn === lab) main.dataset.origin = route === decide ? "plan" : "history";
    route = fn;
    main.oninput = null;
    main.replaceChildren();
    root.replaceChildren(
      div(
        "vx-top",
        el("a", {
          href: new URL(en ? "../../en/" : "../../", import.meta.url).href,
          text: "ASNM",
        }),
        small("VENTURE  /  04"),
        row(
          btn(t("기업 보관함", "Ventures"), () => view(lobby)),
          session && fn !== office
            ? btn(t("사무실", "Office"), () => view(office))
            : null,
          session ? btn(t("리포트", "Report"), () => view(reports)) : null,
          btn(en ? "한국어" : "EN", () => {
            location.href =
              c.projectURL("world", en ? "ko" : "en") +
              (c.demo && !session ? "&problem=demo" : "&problem=office") +
              (session ? "&run=" + encodeURIComponent(id) : "");
          }),
        ),
      ),
      toast,
      main,
    );
    if (warning) main.append(p(warning));
    fn();
    root.scrollTop = 0;
  }
  function voice(label, obj, k) {
    const l = field(label, obj, k);
    const v = voiceControls(l.querySelector("input"), lang);
    voices.push(v);
    return div("vx-say", l, v);
  }
  function months(q) {
    return runway(q) === null
      ? t("순소진 없음", "No burn")
      : runway(q).toFixed(1) + t("개월", " mo");
  }
  function kpi(q) {
    return q.sector === 0
      ? money(revenue(q))
      : q.sector === 2
        ? Math.min(9, 1 + Math.floor(q.ready * 0.089)) + "/9"
        : n(q.users);
  }
  function stats(q) {
    const a = sectors[q.sector];
    return div(
      "vx-stats",
      stat(t("보유 현금", "Cash"), money(q.cash)),
      stat(t("버틸 기간", "Runway"), months(q)),
      stat(en ? a.kpiEn : a.kpi, kpi(q)),
      stat(t("제품 준비도", "Readiness"), pct(q.ready)),
      stat(t("팀 컨디션", "Team health"), pct(q.health)),
    );
  }
  const title = (label, text, desc = "") =>
    div("vx-title", small(label), tag("h1", text), desc ? p(desc) : null);
  const roles = Object.keys(playbooks);
  function begin(i, mode = 0, trial = false) {
    draft = seedState(i, en);
    draft.mode = mode;
    draft.trial = trial;
    if (mode === 0) draft.focus = 1;
    if (mode === 2) {
      draft.market = 2;
      draft.event = 4;
      draft.cash =
        6500000 + rooms[draft.office].deposit + rooms[draft.office].setup;
      draft.goal = t(
        "핵심 인력 이탈 후 현금 3개월분 확보",
        "Restore three months of runway after a resignation",
      );
    }
    if (mode === 3) {
      draft.goal = t(
        "90일 후 현금과 고객을 함께 지키세요",
        "Protect cash and customers over 90 days",
      );
      draft.teamLabel = "Team A";
    }
    if (mode === 1) {
      draft.name = "";
      draft.item = "";
      draft.source = "direct";
    }
    draft.goal =
      draft.goal || (mode === 0 && c.demo ? "" : source.entryQuestion) || "";
    view(setup);
  }
  function connect() {
    try {
      draft = fromProject(source, buildState(source.company).venture, en);
      for (const r of designRows(source, lang))
        draft[
          { technology: "tech", talent: "notes", culture: "culture" }[r.key]
        ] = r.text;
      draft.role = roles.includes(source.founderContext?.role)
        ? source.founderContext.role
        : draft.founder === "T"
          ? "CTO"
          : draft.founder === "A"
            ? "CFO"
            : "CEO";
      draft.mode = 1;
      view(setup);
    } catch {
      toastMsg(
        t(
          "설계의 금액과 팀을 확인하세요.",
          "Check your builder amounts and team.",
        ),
      );
    }
  }
  const hasProject = () =>
    source.company?.idea ||
    source.company?.industry ||
    (source.company?.name && source.entryKind !== "demo") ||
    source.opportunity?.topic;
  function lobby() {
    const saved = list(),
      direct = hasProject() && !c.demo;
    main.append(
      div(
        "vx-hero",
        div(
          "vx-intro",
          small("ASNM / VENTURE DIGITAL TWIN"),
          tag(
            "h1",
            t(
              "우리 회사는 계속\n성장할 수 있을까요?",
              "Can your venture\nsustain its growth?",
            ),
          ),
          p(
            t(
              "팀의 이야기를 듣고 다음 수를 정하세요. 같은 상황에서 다른 선택을 해보고, 90일 뒤의 현금과 고객, 팀 상태를 비교해 보세요.",
              "Hear your team, choose a strategy and try a different path from the same starting point. Compare cash, customers and team health after 90 days.",
            ),
          ),
          row(
            direct
              ? goBtn(t("내 설계 확인", "Review my design"), connect)
              : null,
            btn(
              t("3분 체험", "3-minute trial"),
              () => begin(0, 0, true),
              direct ? "" : "solid",
            ),
            btn(t("새 기업 만들기", "Build a venture"), () => begin(0, 1)),
          ),
        ),
        el("img", {
          src: art("growth"),
          alt: t(
            "도시와 사업을 잇는 두 성장 경로",
            "Two paths through a miniature city",
          ),
        }),
      ),
      row(
        btn(t("01 시장", "01 Market"), () => c.go("market")),
        btn(t("02 창업자", "02 Founder"), () => c.go("founder")),
        btn(t("03 회사 설계", "03 Design"), () => c.go("builder")),
        btn(t("수업 시작", "Teach a class"), () => begin(0, 3)),
        btn(t("수업·저장 파일 열기", "Open JSON"), () => file(false)),
        btn(t("팀 결과 비교", "Compare teams"), () => file(true)),
      ),
      saved.length ? h(t("이어서 운영하기", "Continue running")) : nullNode(),
    );
    saved.forEach(([k, q]) => {
      if (typeof q?.name !== "string") return;
      main.append(
        div(
          "vx-save",
          b(q.name + " · " + (q.teamLabel || q.role)),
          small("Day " + q.day + "  /  " + money(q.cash)),
          row(
            btn(
              t("열기", "Resume"),
              () => {
                try {
                  open(read(k), k);
                } catch {
                  toastMsg(t("저장 파일 오류", "Invalid save"));
                }
              },
              "solid",
            ),
            btn(t("복제", "Copy"), () => open(read(k))),
            btn(t("삭제", "Delete"), () => {
              if (confirm(t("이 기록을 삭제할까요?", "Delete this run?"))) {
                localStorage.removeItem(key + k);
                if (k === id) session = null;
                view(lobby);
              }
            }),
          ),
        ),
      );
    });
    main.append(
      h(t("어떤 기업에서 시작할까요?", "Choose a starting point")),
      div(
        "vx-tiles",
        ...sectors.map((a, i) => {
          return el(
            "button",
            { onclick: () => begin(i), class: "vx-tile" },
            el("img", {
              src: art(venue(i)),
              alt: tx(sets[i]),
              loading: "lazy",
            }),
            small(loc(a)),
            b(a.name),
            p(en ? a.taskEn : a.task),
          );
        }),
      ),
      card(
        row(
          b(t("위기 도전", "Crisis challenge")),
          p(
            t(
              "시장 침체와 팀원 퇴사. 자금이 바닥나기 전에 대응해 보세요.",
              "A slump and a resignation. Respond before cash runs out.",
            ),
          ),
          goBtn(t("도전", "Try"), () => begin(0, 2)),
        ),
      ),
      row(
        btn(t("이전 경영 미션·기록", "Earlier missions & history"), () => {
          location.href = c.projectURL("world", lang) + "&analysis=1";
        }),
        btn(t("창업 준비 리포트", "Readiness report"), () => c.go("report")),
      ),
      small(
        t(
          "가상 기업과 가정값을 사용하는 시뮬레이션입니다. 기록은 이 브라우저에 저장됩니다.",
          "Fictional ventures and modeled assumptions. Runs stay in this browser.",
        ),
      ),
    );
  }
  const nullNode = () => document.createTextNode("");

  function num(label, obj, k, update) {
    if (!en || !fx.isMoney(k)) return field(label, obj, k, "number", update);
    const shown = { [k]: fx.input(k, obj[k]) };
    return field(
      label.includes("₩") ? label.replace("₩", "$") : label + " ($)",
      shown,
      k,
      "number",
      () => {
        obj[k] = fx.save(k, shown[k]);
        update?.();
      },
    );
  }
  function space(obj, change) {
    const r = rooms[obj.office];
    return div(
      "vx-space",
      el("img", {
        src: art(venue(obj.sector ?? s.sector)),
        alt: tx(sets[obj.sector ?? s.sector]),
      }),
      b(tx(sets[obj.sector ?? s.sector])),
      pick(
        t("근무 공간", "Workspace"),
        obj.office,
        rooms.map((q) => loc(q) + " · " + q.cap + t("인", " seats")),
        (v) => change(+v),
      ),
      small(
        t("신규 가정 · 월 임대료 ", "Lease assumption · rent ") +
          money(r.rent) +
          t(" / 관리비 ", " / fees ") +
          money(r.fees) +
          t(" / 보증금 ", " / deposit ") +
          money(r.deposit) +
          t(" / 설치 ", " / setup ") +
          money(r.setup),
      ),
    );
  }
  function targets(q, refresh) {
    const ceo = q.role === "CEO",
      options = ceo ? groups : prompts[q.role];
    const data = ceo ? q : q.priorities?.[q.role] || { items: [], custom: "" };
    const key = ceo ? "segments" : "items",
      other = ceo ? "otherBuyer" : "custom";
    const commit = () => {
      if (!ceo) {
        q.priorities ??= {};
        q.priorities[q.role] = data;
      }
    };
    const extra = field(
      t("직접 작성", "Your own answer"),
      data,
      other,
      "text",
      commit,
      160,
    );
    extra.hidden = !data[other];
    const toggle = btn(t("기타 +", "Other +"), () => {
      extra.hidden = !extra.hidden;
      if (extra.hidden) {
        data[other] = "";
        extra.querySelector("input").value = "";
        commit();
      } else extra.querySelector("input").focus();
    });
    return div(
      "vx-stack",
      small(t("여러 항목 선택 가능", "Select all that apply")),
      div(
        "vx-options",
        ...options.map(([ko, eng], i) => {
          const node = btn(t(ko, eng), () => {
            const items = (data[key] ??= []);
            if (items.includes(i)) items.splice(items.indexOf(i), 1);
            else items.push(i);
            node.setAttribute("aria-pressed", String(items.includes(i)));
            commit();
          });
          node.setAttribute("aria-pressed", String(!!data[key]?.includes(i)));
          return node;
        }),
        toggle,
      ),
      extra,
    );
  }
  function countEditor(q, refresh) {
    const input = el("input", {
      type: "number",
      min: 1,
      max: 100,
      step: 1,
      value: q.staff.length + 1,
    });
    const apply = () => {
      const n = Number(input.value);
      if (!Number.isInteger(n) || n < 1 || n > 100) {
        toastMsg(t("1~100명 사이로 입력하세요.", "Enter 1–100 people."));
        return;
      }
      resizeTeam(q, n, person, sectors, en);
      refresh();
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        apply();
      }
    };
    return card(
      h(t("우리 스타트업의 구성원 수", "How many people are on your team?")),
      row(
        el(
          "label",
          {},
          t("나를 포함한 전체 인원", "Total including you"),
          input,
        ),
        btn(t("인원 적용", "Apply headcount"), apply, "solid"),
      ),
      small(
        t(
          "추가 인원은 예상 급여를 포함합니다. 줄이면 명단 끝부터 제외됩니다. 팀 구성에서 이름과 급여를 조정하세요.",
          "New members include estimated pay. Reducing removes the last entries. Edit names and pay under Team.",
        ),
      ),
      q.staff.length + 1 > rooms[q.office].cap
        ? btn(t("정원에 맞는 공간 선택", "Choose a larger workspace"), () => {
            const r = rooms
              .filter((r) => r.id !== 9 && r.cap >= q.staff.length + 1)
              .sort((a, b) => a.cap - b.cap)[0];
            Object.assign(q, {
              office: r.id,
              rent: r.rent,
              fees: r.fees,
              newLease: true,
            });
            refresh();
          })
        : null,
    );
  }
  function persona(q, refresh, staff = q.staff) {
    const filters = div("vx-options");
    const filter = (decade) => {
      for (const button of filters.children)
        button.setAttribute(
          "aria-pressed",
          String(button.value === String(decade)),
        );
      Array.from(filters.nextElementSibling.children).forEach((item, i) => {
        item.hidden =
          !!decade && Math.floor(profiles[i][1] / 10) * 10 !== decade;
      });
    };
    for (const d of [0, 20, 30, 40, 50, 60, 70]) {
      filters.append(
        el(
          "button",
          {
            type: "button",
            value: d,
            "aria-pressed": String(!d),
            onclick: () => filter(d),
          },
          d ? d + t("대", "s") : t("전체", "All"),
        ),
      );
    }
    const book = playbooks[q.role];
    const nickname = field(
      t("아바타 이름", "Avatar name"),
      q,
      "leader",
      "text",
      null,
      60,
    );
    const nameInput = nickname.querySelector("input");
    nameInput.placeholder = profiles[q.avatar][0];
    nickname.append(
      small(
        t(
          "기본 이름: " + profiles[q.avatar][0] + " · 직접 입력하면 바뀝니다.",
          "Leave blank to use " + profiles[q.avatar][0] + ".",
        ),
      ),
    );

    return div(
      "vx-persona",
      div(
        "vx-roles",
        ...roles.map((r) =>
          el(
            "button",
            {
              class: r === q.role ? "solid" : "",
              "aria-pressed": String(r === q.role),
              onclick: () => {
                if (q.role !== r) {
                  q.role = r;
                  q.focus = 1;
                  refresh();
                }
              },
            },
            b(r),
            small(tx(playbooks[r].name)),
          ),
        ),
      ),
      b(tx(book.question)),
      targets(q, refresh),
      small(tx(book.scope)),
      pick(
        tx(book.policy),
        q.focus ?? 0,
        [
          t("추가 실행 없음", "No extra program"),
          t("기본", "Standard") + " · " + money(book.cost) + t("/월", "/mo"),
          t("집중", "Intensive") +
            " · " +
            money(book.cost * 2) +
            t("/월", "/mo"),
        ],
        (v) => {
          q.focus = +v;
          refresh();
        },
      ),
      small(
        t("기본 효과: ", "Standard effect: ") +
          tx(book.effect) +
          t(
            " · 집중 시 변화량 2배 (지표 한도 내)",
            " · Intensive doubles the change within metric limits.",
          ),
      ),
      b(t("내 아바타 · 이름과 나이", "My avatar · name and age")),
      nickname,
      filters,
      div(
        "vx-cast-grid",
        ...Array.from({ length: names.length }, (_, i) =>
          el(
            "button",
            {
              class: "vx-avatar" + (q.avatar === i ? " is" : " "),
              "aria-label": t("아바타 ", "Avatar ") + names[i],
              "aria-pressed": q.avatar === i,
              onclick: () => {
                q.avatar = i;
                const next = castFor({ ...q, staff });
                staff.forEach((p, j) => (p.avatar = next[j + 1].avatar));
                refresh();
              },
            },
            face(i),
            small(names[i]),
          ),
        ),
      ),
    );
  }
  function jobPicker(a) {
    const label = field(t("담당", "Role"), a, "job", "text", null, 100);
    const input = label.querySelector("input"),
      id = "jobs-" + uid();
    input.setAttribute("list", id);
    label.append(
      el("datalist", { id }, ...jobs.map((value) => el("option", { value }))),
    );
    return label;
  }
  function team(q, refresh, update) {
    const cast = castFor(q);
    return div(
      "vx-stack",
      ...q.staff.map((a, i) =>
        div(
          "vx-employee",
          face(cast[i + 1].avatar),
          field(t("이름", "Name"), a, "name", "text", null, 60),
          jobPicker(a),
          fold(
            t("근무 조건", "Terms"),
            field(t("고용 형태", "Contract"), a, "type", "text", null, 60),
            num(t("숙련도 /100", "Skill /100"), a, "skill", update),
          ),
          num(t("월 인건비 ₩", "Monthly pay ₩"), a, "pay", update),
          pick(t("아바타", "Avatar"), cast[i + 1].avatar, names, (v) => {
            const id = +v;
            if (id === q.avatar) {
              refresh();
              toastMsg(t("내 아바타로 사용 중입니다.", "This is your avatar."));
              return;
            }
            const other = cast.findIndex((p) => p.avatar === id);
            if (other > 0) cast[other].avatar = cast[i + 1].avatar;
            cast[i + 1].avatar = id;
            q.staff.forEach((p, j) => (p.avatar = cast[j + 1].avatar));
            refresh();
          }),
          btn(t("제외", "Remove"), () => {
            q.staff.splice(i, 1);
            refresh();
          }),
        ),
      ),
      row(
        btn(t("+ 팀원 추가", "+ Team member"), () => {
          if (q.staff.length >= 99) return;
          q.staff.push(
            person(
              q,
              q.staff.length,
              en ? sectors[q.sector].jobEn : sectors[q.sector].job,
            ),
          );
          refresh();
        }),
        small(
          t("대표 포함 ", "Including you: ") +
            (q.staff.length + 1) +
            " / " +
            rooms[q.office].cap,
        ),
      ),
    );
  }
  function economics(q, update) {
    return grid(
      ...[
        ["base", "기타 월 고정비", "Other fixed costs"],
        ["recurring", "기존 월매출", "Base sales"],
        ["leads", "월 잠재고객", "Prospects"],
        ["cac", "영업 시 한 명 확보 비용 ₩", "Sales cost / lead ₩"],
        ["cogs", "원가율 %", "Cost %"],
        ["retention", "유지율 %", "Retention %"],
        ["annualRate", "연이율 %", "APR %"],
      ].map(([k, ko, eng]) => num(t(ko, eng), q, k, update)),
    );
  }
  function environment(q, values, refresh) {
    return div(
      "vx-stack",
      grid(
        pick(t("시장", "Market"), q.market, markets.map(tx), (v) => {
          q.market = +v;
          refresh();
        }),
        pick(
          t("월말 사건 · 이번 실행", "Month-end event · this turn"),
          q.event,
          events.map((e, i) =>
            i === 3
              ? en
                ? sectors[values.sector].eventEn
                : sectors[values.sector].event
              : tx(e),
          ),
          (v) => {
            q.event = +v;
            refresh();
          },
        ),
      ),
      q.market === 9
        ? grid(
            num(t("수요 지수", "Demand"), values, "demand"),
            num(t("비용 지수", "Cost index"), values, "costIndex"),
            num(t("연 성장률 %", "Annual growth %"), values, "growth"),
            num(t("경쟁 강도 /100", "Competition /100"), values, "competition"),
          )
        : small(
            t("수요 배수 / 원가 배수  ", "Demand / cost multiplier  ") +
              markets[q.market].slice(2).join(" × / ") +
              " ×",
          ),
    );
  }
  function identity(q) {
    const form = grid(
      field(t("회사 이름", "Venture"), q, "name"),
      field(t("제품·서비스", "Offer"), q, "item"),
      field(t("기존 고객 유형", "Existing customer type"), q, "customer"),
      field(t("수익 모델", "Business model"), q, "model"),
      field(t("지역", "Region"), q, "region"),
    );
    const types = [
      ["B2B", "B2C", "B2G", "B2B2C"],
      en
        ? [
            "Subscription",
            "One-off",
            "Commission",
            "Ads",
            "License",
            "Freemium",
            "Course",
            "Project",
            "Hardware",
            "Technology transfer",
            "Hybrid",
          ]
        : [
            "구독",
            "단품",
            "중개",
            "광고",
            "라이선스",
            "프리미엄",
            "교육",
            "프로젝트",
            "하드웨어",
            "기술이전",
            "혼합",
          ],
    ];
    ["customer", "model"].forEach((k, i) => {
      const l = form.children[2 + i];
      const listId = "m-" + uid();
      l.querySelector("input").setAttribute("list", listId);
      l.append(
        el(
          "datalist",
          { id: listId },
          ...types[i].map((value) => el("option", { value })),
        ),
      );
    });
    return form;
  }
  function extras(q) {
    return grid(
      field(t("기술", "Technology"), q, "tech"),
      field(t("문화", "Culture"), q, "culture"),
      field(t("비전", "Vision"), q, "vision"),
      field(t("로고 문자", "Monogram"), q, "logo", "text", null, 6),
    );
  }
  function setup() {
    const q = draft,
      a = sectors[q.sector],
      from = q.source === "M3",
      refresh = () => redraw(setup);
    const cue = div("vx-stack"),
      enter = goBtn(t("사무실 입장", "Enter office"), () => {
        try {
          const startState = start({ ...q, staff: castFor(q).slice(1) });
          open({
            schema: "asnm-venture",
            start: startState,
            history: [],
            tasks: [],
          });
        } catch {
          toastMsg(
            t(
              "이름, 금액, 공간 정원을 확인하세요.",
              "Check name, amounts and occupancy.",
            ),
          );
        }
      });
    function update() {
      try {
        const u = start(q);
        cue.replaceChildren(
          stat(t("입주 후 잔액", "After setup"), money(u.cash)),
          stat(t("월 고정비", "Monthly fixed costs"), money(fixed(u))),
          stat(t("월 매출", "Sales / month"), money(revenue(u))),
          stat(t("버틸 기간", "Runway"), months(u)),
        );
        enter.disabled = false;
      } catch {
        enter.disabled = true;
        cue.replaceChildren(
          p(
            q.sector === 2 && q.ready < 65 && q.users
              ? t(
                  "준비도 65% 미만은 계약 수를 0으로 두세요.",
                  "Use zero contracts below 65% readiness.",
                )
              : q.staff.length + 1 > rooms[q.office].cap
                ? t(
                    "정원 초과 · 더 큰 공간을 고르세요.",
                    "Choose a larger office.",
                  )
                : t(
                    "회사 이름과 숫자를 확인하세요.",
                    "Review the name and amounts.",
                  ),
          ),
        );
      }
    }
    const industry = pick(
      t("사업 분야", "Industry"),
      q.sector,
      sectors.map(loc),
      (v) => {
        const fresh = seedState(+v, en);
        if (from || q.source === "direct") {
          Object.assign(q, {
            sector: +v,
            industry: loc(sectors[+v]),
            price: fresh.price,
            cogs: fresh.cogs,
            leads: fresh.leads,
          });
          if (!from) {
            Object.assign(q, {
              office: fresh.office,
              fees: fresh.fees,
              rent: fresh.rent,
              staff: q.teamChosen ? q.staff : fresh.staff,
              users: fresh.users,
              ready: fresh.ready,
              model: fresh.model,
            });
          }
          refresh();
        } else {
          const fresh = seedState(+v, en);
          const previous = sectors[q.sector];
          const keep = {
            ...(q.teamChosen ? { staff: q.staff, teamChosen: true } : {}),
            ...Object.fromEntries(
              ["segments", "otherBuyer", "priorities"]
                .filter((k) => q[k] !== undefined)
                .map((k) => [k, q[k]]),
            ),
            role: q.role,
            focus: q.focus ?? 0,
            avatar: q.avatar,
            leader: q.leader,
            goal: q.goal,
            teamLabel: q.teamLabel,
            seed: q.seed,
            mode: q.mode,
            trial: q.trial,
          };
          if (q.name !== previous.name) keep.name = q.name;
          if (q.item !== (en ? previous.itemEn : previous.item))
            keep.item = q.item;
          if (q.mode === 2) {
            fresh.market = 2;
            fresh.event = 4;
            fresh.cash =
              6500000 + rooms[fresh.office].deposit + rooms[fresh.office].setup;
          }
          draft = { ...fresh, ...keep };
          refresh();
        }
      },
    );
    main.append(
      title(
        tx(modes[q.mode]) + "   /   01",
        from
          ? t("내 설계 확인 및 수정", "Review your design")
          : t("누구의 시점으로 시작할까요?", "Choose your perspective"),
        from
          ? t(
              "설계 원본은 보존됩니다. 기존 직원·공간 비용은 고정비에 포함한 것으로 보고 추가분만 입력합니다.",
              "This copy keeps your original. Existing staff and space are in base costs. Enter only additions.",
            )
          : t(
              "분야를 먼저 선택하세요. 업종별 시작값은 연습용 가정이며 모두 바꿀 수 있습니다.",
              "Pick a sector first. Figures are editable practice assumptions.",
            ),
      ),
      div(
        "vx-columns",
        div(
          "vx-stack",
          !from && !q.trial ? countEditor(q, refresh) : null,
          card(h(t("내 역할", "My role")), persona(q, refresh)),
          card(
            row(
              industry,
              pick(t("운영 방식", "Mode"), q.mode, modes.map(tx), (v) => {
                if (+v === 2 && !from) {
                  begin(q.sector, 2);
                  return;
                }
                q.mode = +v;
                refresh();
              }),
            ),
            h(q.industry),
            p((en ? a.taskEn : a.task) + "  /  " + (en ? a.kpiEn : a.kpi)),
            q.signal ? p("M1 · " + q.signal) : null,
            q.founder ? p("M2 · " + q.founder) : null,
            q.notes ? p("M3 · " + q.notes) : null,
            identity(q),
            voice(t("이번 목표 또는 질문", "Goal or question"), q, "goal"),
            q.mode === 3
              ? grid(
                  field(t("팀 별칭", "Team alias"), q, "teamLabel"),
                  num(t("공통 조건 번호", "Shared seed"), q, "seed"),
                )
              : null,
            fold(t("브랜드와 일하는 방식", "Identity and culture"), extras(q)),
          ),
          card(h(t("팀 구성", "Team")), team(q, refresh, update)),
          card(
            h(t("자금과 고객 · 원", "Cash and customers · USD")),
            grid(
              num(t("시작 자금", "Cash"), q, "cash", update),
              num(t("고객 수", "Customers"), q, "users", update),
              num(
                t("고객당 월 단가", "Monthly unit price"),
                q,
                "price",
                update,
              ),
            ),
            fold(
              t("비용·수입·부채·준비도", "Costs, income, debt and readiness"),
              economics(q, update),
              grid(
                num(t("기존 차입 잔액", "Debt outstanding"), q, "debt", update),
                num(t("준비도 %", "Readiness %"), q, "ready", update),
                num(t("신뢰 %", "Trust %"), q, "trust", update),
              ),
            ),
          ),
          environment(q, q, refresh),
        ),
        div(
          "vx-side vx-start",
          card(
            space(q, (v) => {
              q.office = v;
              q.rent = rooms[v].rent;
              q.fees = rooms[v].fees;
              q.newLease = true;
              refresh();
            }),
            cue,
            enter,
            small(
              t(
                "금액은 원화 · 입장 시 새 임대 보증금과 설치비 차감",
                fxNote + " · new lease deposits and setup deducted on entry",
              ),
            ),
            btn(t("돌아가기", "Back"), () => view(lobby)),
          ),
        ),
      ),
    );
    main.oninput = update;
    update();
  }
  function redraw(fn) {
    const top = root.scrollTop,
      opens = [...main.querySelectorAll("details")].map((d) => d.open);
    view(fn);
    main.querySelectorAll("details").forEach((d, i) => (d.open = !!opens[i]));
    root.scrollTop = top;
  }

  let stride;
  function move(a, d) {
    const oldX = x,
      oldY = y;
    x = Math.max(8, Math.min(92, a));
    y = Math.max(43, Math.min(94, d));
    const me = main.querySelector(".vx-me");
    if (me) {
      const scene = me.parentElement;
      if (x !== oldX || y !== oldY) {
        me.classList.toggle("leftward", x < oldX);
        me.classList.add("walking");
        clearTimeout(stride);
        stride = setTimeout(() => me.classList.remove("walking"), 520);
      }
      const pin = main.querySelector(".vx-pin");
      if (pin) {
        pin.style.left = x + "%";
        pin.style.top = y + "%";
      }
      if (zoom > 1) scene.style.transformOrigin = x + "% " + y + "%";
      me.style.left = x + "%";
      me.style.top = y + "%";
      me.style.zIndex = Math.round(y);
    }
  }
  function keys(e) {
    if (
      world ||
      route !== office ||
      e.target.closest("input,select,textarea") ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    const delta = {
      w: [0, -4],
      s: [0, 4],
      a: [-4, 0],
      d: [4, 0],
      arrowup: [0, -4],
      arrowdown: [0, 4],
      arrowright: [4, 0],
      arrowleft: [-4, 0],
    }[e.key.toLowerCase()];
    if (delta) {
      e.preventDefault();
      move(x + delta[0], y + delta[1]);
    }
  }
  document.addEventListener("keydown", keys);
  const spoken = (role, clip) => ({ role, clip, text: clips[clip][lang][0] });
  function audio(lines, cb) {
    return row(
      btn(t("▶ 듣기", "▶ Listen"), () => sound.play(lines, cb, rate)),
      btn(t("Ⅱ 정지·재개", "Ⅱ Pause / resume"), sound.toggle),
      btn(t("■ 중지", "■ Stop"), sound.stop),
      pick(
        t("속도", "Rate"),
        [0.8, 1, 1.25].indexOf(rate),
        ["0.8×", "1×", "1.25×"],
        (v) => (rate = [0.8, 1, 1.25][v]),
      ),
    );
  }
  function taskName() {
    let a = sectors[s.sector];
    return en ? a.taskEn : a.task;
  }
  function risk(q) {
    return q.cash < 0
      ? t(
          "현금이 부족합니다. 신규 지출을 멈추고 입금일·지급일을 맞춰보세요.",
          "Cash shortfall. Freeze spend and match receipts to due dates.",
        )
      : runway(q) !== null && runway(q) < 3
        ? t(
            "자금이 3개월 미만입니다. 이번 달 고정비를 줄일 방법부터 비교하세요.",
            "Under three months left. Compare fixed-cost reductions first.",
          )
        : q.health < 65
          ? t(
              "팀이 지쳤습니다. 신규 주문을 받기 전 담당자와 업무량을 조정하세요.",
              "Team strain. Reassign work before accepting orders.",
            )
          : q.ready < 65
            ? t(
                "준비도가 낮습니다. 계약 전 고객 한 곳과 통과 기준부터 정하세요.",
                "Agree on acceptance criteria with one customer before contracting.",
              )
            : t(
                "매출이 늘어도 남는 돈이 있는지, 직접 원가와 회수 시점을 확인하세요.",
                "Check contribution margin and when invoices actually convert to cash.",
              );
  }
  function office() {
    const r = rooms[s.office],
      prev = session.history.at(-1),
      pending = session.tasks.filter((v) => !v.result),
      q = prev?.ledger.events.at(-1);
    const cast = castFor(s),
      stage = div("vx-stage"),
      frame = div("vx-frame", stage),
      me = div("vx-me", body(cast[0].avatar), b(displayName(s)));
    const brief = [
      aim(s, en),
      s.goal,
      s.signal !== s.goal ? s.signal : "",
      risk(s),
      taskName(),
      pending.length ? t("미완료 업무 ", "Open tasks ") + pending.length : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const assignment = (z) =>
      pending.find((v) => v.who === z.name) ||
      session.tasks.findLast((v) => v.who === z.name);
    const status = (z) => {
      const task = assignment(z);
      return !task ? "" : task.result ? " ✓" : task.due <= s.day ? " !" : " •";
    };
    const advisor = card(),
      talk = (i = -1) => {
        sound.stop();
        world?.choose(i);
        for (const npc of stage.querySelectorAll(".vx-npc"))
          npc.classList.remove("talking");
        let who = s.staff[i],
          line =
            i < 0
              ? brief
              : who.job === "CFO"
                ? t("한 달 고정비는 ", "Monthly fixed costs: ") +
                  money(fixed(s)) +
                  t("입니다. 현재 조건에서 버틸 기간은 ", "; runway: ") +
                  months(s)
                : who.job +
                  " · " +
                  taskName() +
                  t("부터 맡겠습니다. 현재 준비도는 ", " first. Readiness: ") +
                  pct(s.ready);
        if (who && assignment(who)) {
          const task = assignment(who);
          line =
            task.text +
            " · " +
            (task.result || t("진행 중 · 기한 ", "Assigned · due ") + task.due);
        }
        const voiceLine =
          who && assignment(who)
            ? { role: who.job, text: line }
            : spoken(
                who?.job || "Brief",
                who
                  ? who.job === "CFO"
                    ? "finance"
                    : "staff"
                  : runway(s) != null && runway(s) < 3
                    ? "danger"
                    : s.health < 65
                      ? "strain"
                      : "intro",
              );
        advisor.replaceChildren(
          who
            ? div(
                "vx-employee",
                face(cast[i + 1].avatar),
                small(who.job + " · " + ageOf(cast[i + 1].avatar)),
              )
            : small("MORNING BRIEF"),
          h(who ? who.name : t("오늘의 브리핑", "Today’s briefing")),
          p(line),
          voiceLine.clip ? p(voiceLine.text) : nullNode(),
          audio([voiceLine]),
          who
            ? btn(t("업무 맡기기", "Assign task"), () => {
                selected = i;
                view(tasks);
              })
            : nullNode(),
          goBtn(t("경영회의 시작", "Start meeting"), () =>
            propose(playbooks[s.role].action, true),
          ),
          btn(t("바로 결정하기", "Decide now"), () => propose(0, false)),
        );
        if (who && !world) {
          stage.querySelector(".vx-bubble")?.remove();
          const node = stage.querySelectorAll(".vx-npc")[i];
          if (node) {
            move(
              parseFloat(node.style.left) + 7,
              parseFloat(node.style.top) + 6,
            );
            node.classList.add("talking");
            node.append(div("vx-bubble", line));
          }
        }
      };
    stage.style.backgroundImage = "url(" + art(venue(s.sector)) + ")";
    stage.style.transform = "scale(" + zoom + ")";
    stage.onclick = (e) => {
      const bounds = stage.getBoundingClientRect();
      move(
        (100 * (e.clientX - bounds.left)) / bounds.width,
        (100 * (e.clientY - bounds.top)) / bounds.height,
      );
    };
    const pin = div("vx-pin"),
      map = div("vx-map", pin);
    map.setAttribute("aria-hidden", "true");
    frame.append(map);
    stage.append(me);
    s.staff.slice(0, 6).forEach((z, i) => {
      const [left, top] = [
        [32, 56],
        [65, 54],
        [77, 78],
        [22, 80],
        [50, 47],
        [45, 87],
      ][i];
      const n = el(
        "button",
        {
          class: "vx-npc" + (i % 2 === 1 ? " working" : ""),
          style: "left:" + left + "%;top:" + top + "%;z-index:" + top,
          onclick: (e) => {
            e.stopPropagation();
            talk(i);
          },
        },
        body(cast[i + 1].avatar),
        b(z.name + status(z)),
      );
      const dot = div("vx-dot");
      dot.style.left = left + "%";
      dot.style.top = top + "%";
      map.append(dot);
      stage.append(n);
    });
    const zoomBy = (v) => {
      zoom = Math.min(1.5, Math.max(1, zoom + v));
      stage.style.transform = "scale(" + zoom + ")";
      stage.style.transformOrigin = x + "% " + y + "%";
    };
    main.append(
      div(
        "vx-bar",
        title(
          "DAY " +
            String(s.day + 1).padStart(2, "0") +
            "   /   " +
            tx(sets[s.sector]) +
            " · " +
            loc(r) +
            "  ·  " +
            tx(markets[s.market]),
          (s.logo ? s.logo + "  " : "") +
            s.name +
            "  /  " +
            displayName(s) +
            " · " +
            s.role,
        ),
        row(
          btn(t("팀·기업 수정", "Edit team & venture"), () =>
            propose(8, false, true),
          ),
          btn(t("저장·공유", "Save & share"), () => view(portfolio)),
        ),
      ),
      stats(s),
      div(
        "vx-work",
        div(
          "vx-stack",
          frame,
          row(
            div(
              "vx-old-controls",
              btn("−", () => zoomBy(-0.25)),
              btn("+", () => zoomBy(0.25)),
              btn(t("내 자리", "Desk"), () => move(23, 89)),
              btn(t("개발팀", "Project area"), () => move(69, 55)),
            ),
            btn(
              light
                ? t("고화질 화면", "Full quality")
                : t("경량 화면", "Lite view"),
              () => {
                light = !light;
                redraw(office);
              },
            ),
            small(
              t(
                "바닥 터치 · WASD · 직원 선택",
                "Tap floor · WASD · select staff",
              ),
            ),
          ),
        ),
        div(
          "vx-stack",
          advisor,
          q && q.type !== 1
            ? card(
                small("DAY " + q.day),
                h(eventLabel(s, q)),
                p(q.removed || taskName()),
              )
            : null,
        ),
      ),
      div(
        "vx-dock",
        btn(t("업무", "Tasks") + "  " + pending.length, () => view(tasks)),
        btn(t("결정 일지", "Journal") + "  " + session.history.length, () =>
          view(journal),
        ),
        btn(t("대안 실험실", "What if"), () => view(lab)),
        btn(t("지식 센터", "Knowledge"), () => view(knowledge)),
        btn(t("경험 리포트", "Report"), () => view(reports), "solid"),
      ),
      fold(
        t("전체 직원과 대화", "Talk to staff"),
        row(
          ...s.staff.map((z, i) =>
            btn(z.name + " · " + z.job, () => {
              talk(i);
              advisor.scrollIntoView({ block: "center" });
            }),
          ),
        ),
      ),
    );
    if (globalThis.HTMLCanvasElement && globalThis.ResizeObserver) {
      frame.classList.add("vx-real");
      world = studio({
        failed: () => (world = null),
        lite: light,
        host: frame,
        s,
        art: venue(s.sector),
        t,
        talk,
        lip: sound.mouth,
        notice: toastMsg,
        position: place,
        onPlace: (p) => (place = p),
        status,
      });
      frame.after(world.controls);
    }
    move(x, y);
    talk();
  }
  function tasks() {
    const item = { text: taskName(), due: s.day + 7 };
    const who = [...s.staff.map((v) => v.name), s.role];
    selected = Math.min(selected, who.length - 1);
    main.append(
      title("TEAM", t("업무와 피드백", "Tasks & feedback")),
      card(
        grid(
          pick(t("담당", "Owner"), selected, who, (v) => (selected = +v)),
          num(t("기한 · Day", "Due day"), item, "due"),
        ),
        voice(t("할 일", "Task"), item, "text"),
        goBtn(t("업무 배정", "Assign"), () => {
          if (
            !item.text ||
            !Number.isInteger(item.due) ||
            item.due < s.day ||
            item.due > 37000 ||
            session.tasks.length >= 500
          )
            return toastMsg(
              t("기한·내용·개수 확인", "Check deadline, content and limit"),
            );
          session.tasks.push({ ...item, who: who[selected], result: "" });
          write();
          view(tasks);
        }),
      ),
    );
    session.tasks.forEach((z) => {
      const v = { result: "" };
      main.append(
        card(
          small(z.who + " / Day " + z.due),
          h(z.text),
          z.result
            ? p(z.result)
            : row(
                field(t("결과 메모", "Outcome"), v, "result"),
                btn(t("완료", "Complete"), () => {
                  z.result = v.result || t("완료", "Done");
                  write();
                  view(tasks);
                }),
                btn(t("실행안 검토", "Review plan"), () => {
                  propose(8, false);
                  choice.title = z.text;
                  view(decide);
                }),
              ),
        ),
      );
    });
  }

  function propose(action, meet, edit = false) {
    choice = plan(s, action);
    if (s.market === 9) choice.settings = clone(s);
    meta = {
      reason: "",
      expected: "",
      reflection: "",
      question: [s.goal, aim(s, en)].filter(Boolean).join(" · ").slice(0, 500),
      edit,
      ai: false,
    };
    minute = [];
    focus = 0;
    if (edit) {
      choice.staff = castFor(s).slice(1);
      choice.settings = clone(s);
    }
    view(meet ? meeting : decide);
  }
  function eventLabel(q, e) {
    const a = sectors[q.sector];
    return e.type === 3 ? (en ? a.eventEn : a.event) : tx(events[e.type]);
  }
  function localMeeting() {
    const a = choice.action,
      lab = [2, 3, 4, 5, 6].includes(s.sector),
      education = s.sector === 1 || s.segments?.includes(5);
    return [
      spoken(
        "CTO",
        a === 1 ? "hire" : education ? "lesson" : lab ? "lab" : "tech",
      ),
      spoken(
        "CFO",
        a === 5 ? "equity" : a === 4 || s.cash < 0 ? "cut" : "cost",
      ),
      spoken(
        "Growth",
        s.retention < 85 || ["CXO", "CPO"].includes(s.role)
          ? "retention"
          : "growth",
      ),
      spoken(
        "Customer",
        education
          ? "school"
          : lab || [8, 11, 12, 15].includes(s.sector)
            ? "supply"
            : "client",
      ),
      spoken(
        "Product",
        a === 6 || s.security < 40
          ? "security"
          : s.health < 65 || a === 9
            ? "team"
            : "product",
      ),
      spoken(
        "Investor",
        a === 5 || (runway(s) != null && runway(s) < 3) ? "cash" : "capital",
      ),
    ];
  }
  function projected(action) {
    try {
      return project(s, plan(s, action));
    } catch {
      return null;
    }
  }
  function agendaFacts() {
    let result;
    try {
      result = project(s, choice).state;
    } catch {
      return [];
    }
    return [
      small(
        t("안건 실행 시 예상 · ", "If approved · ") +
          choice.days +
          t("일 뒤", " days"),
      ),
      grid(
        stat(t("현금", "Cash"), money(result.cash)),
        stat(t("고객", "Customers"), n(result.users)),
        stat(t("준비도", "Readiness"), pct(result.ready)),
        stat(t("팀 상태", "Team health"), pct(result.health)),
      ),
    ];
  }
  function meeting() {
    if (!minute.length) minute = localMeeting();
    const caption = div("vx-caption"),
      pic = div("vx-conversation"),
      stage = div("vx-board", pic, caption);
    const cast = castFor(s),
      seats = speakerMap(cast);
    const speaker = (z) => seats.get(z.role) ?? 0;
    const perspectives = {
      CTO: "기술",
      CFO: "재무",
      Growth: "성장",
      Customer: "고객",
      Product: "제품",
      Investor: "투자자",
    };
    const point = (z) =>
      t((perspectives[z.role] || z.role) + " 관점", z.role + " perspective");
    const line = (z) => {
      const who = cast[speaker(z)];
      return who.name + " · " + who.job + "  /  " + point(z);
    };
    world = meetingView(pic, cast, venue(s.sector), sound.mouth);
    const show = (i, manual = false) => {
      if (manual) sound.stop();
      focus = i;
      const z = minute[i],
        current = speaker(z),
        who = cast[current];
      world.focus(current);
      caption.replaceChildren(
        small(i + 1 + " / " + minute.length + "  ·  " + point(z)),
        b(who.name + " · " + who.job + " · " + ageOf(who.avatar)),
        p(z.text),
      );
    };
    const ai = btn(
      t("동의하고 AI 회의 요청", "Agree & request AI"),
      async () => {
        const url = globalThis.ASNM_CONFIG?.aiProxyUrl;
        const ab = (stopRequest = new AbortController());
        const timeout = setTimeout(() => ab.abort(), 25000);
        const sentQuestion = meta.question;
        ai.disabled = true;
        ai.textContent = t("의견을 듣는 중…", "Consulting…");
        try {
          if (!url) throw Error();
          const data = await consult(
            s,
            choice,
            meta.question,
            lang,
            url,
            ab.signal,
          );
          if (ab.signal.aborted) return;
          if (sentQuestion !== meta.question) throw Error("Changed question");
          meta.summary = data.summary;
          minute = data.turns.map(({ role, text }) => ({ role, text }));
          meta.ai = true;
          focus = 0;
          view(meeting);
        } catch {
          if (ai.isConnected) {
            ai.disabled = false;
            ai.textContent = t("다시 요청", "Retry");
            toastMsg(
              t(
                "AI 연결 실패 · 기기 내 시나리오로 계속합니다.",
                "AI unavailable. Continue with local dialogue.",
              ),
            );
          }
        } finally {
          clearTimeout(timeout);
        }
      },
    );
    main.append(
      title(
        "BOARDROOM  /  " + (meta.ai ? "AI" : "SCENARIO"),
        t("오늘의 안건 · ", "Agenda · ") + tx(strategies[choice.action]),
      ),
      div(
        "vx-work",
        div(
          "vx-stack",
          stage,
          row(
            btn("‹", () =>
              show((focus + minute.length - 1) % minute.length, true),
            ),
            btn(t("다음 의견 ›", "Next ›"), () =>
              show((focus + 1) % minute.length, true),
            ),
            audio(minute, show),
          ),
          meta.ai && meta.summary
            ? card(
                h(t("합의와 이견", "Agreement & dissent")),
                p(meta.summary.agreement),
                p(meta.summary.disagreement),
                p(meta.summary.tradeoff),
                b(meta.summary.question),
              )
            : null,
          fold(
            t("회의록", "Minutes"),
            ...minute.map((z) => p(line(z) + "  /  " + z.text)),
          ),
        ),
        card(
          h(s.role + "  /  " + s.name),
          b(tx(playbooks[s.role].question)),
          small(aim(s, en)),
          ...(s.role === "CEO"
            ? (s.segments || []).map((k) =>
                p(groups[k][en ? 1 : 0] + " · " + groups[k][en ? 3 : 2]),
              )
            : []),
          p(taskName()),
          p(risk(s)),
          ...agendaFacts(),
          pick(
            t("의논할 주제", "Agenda"),
            choice.action,
            strategies.map(tx),
            (v) => {
              choice = plan(s, +v);
              focus = 0;
              minute = [];
              meta.ai = false;
              view(meeting);
            },
          ),
          voice(t("팀에 묻기", "Ask the team"), meta, "question"),
          row(
            btn(t("개발 2주", "Develop 14d"), () => {
              choice = plan(s, 2);
              choice.days = 14;
              choice.title = t("2주 추가 개발", "Two extra weeks");
              view(decide);
            }),
            btn(t("고객 20명 테스트", "Test with 20"), () => {
              choice = plan(s, 3);
              choice.extraLeads = 20;
              choice.title = t("고객 20명 테스트", "Test with 20");
              view(decide);
            }),
          ),
          btn(t("질문으로 실행안 찾기", "Match a plan"), () => {
            const actions = [
              [/채용|hire/i, 1],
              [/개발|develop/i, 2],
              [/고객|test/i, 3],
              [/절감|감축|cut/i, 4],
              [/투자|fund/i, 5],
              [/보안|security/i, 6],
              [/가격|price/i, 7],
            ];
            choice = plan(
              s,
              actions.find(([re]) => re.test(meta.question))?.[1] ?? 8,
            );
            choice.title = meta.question;
            const howMany = meta.question.match(
              /(\d{1,3})\s*(?:명|people|staff|customers)/i,
            );
            if (howMany && choice.action === 1)
              choice.count = Number(howMany[1]);
            if (howMany && choice.action === 3)
              choice.extraLeads = Number(howMany[1]);
            if (/2주|two weeks/i.test(meta.question)) choice.days = 14;
            meta.ai = false;
            minute = [];
            focus = 0;
            view(meeting);
          }),
          fold(
            t("외부 AI 임원진과 논의", "Ask AI executives"),
            p(
              t(
                "질문·고객군·우선순위·안건·업종·역할·재무·인원·준비도·시장 정보를 ASNM AI로 보냅니다. 민감정보는 제외하세요.",
                "Shares question, customer groups, priorities, agenda, sector, role, finances, headcount, progress and market with ASNM AI. Omit secrets.",
              ),
            ),
            ai,
          ),
          small(
            meta.ai
              ? t(
                  "AI 제안 · 결정은 직접 확정하세요.",
                  "AI suggestions · you decide.",
                )
              : t(
                  "기기 내 모의 대화 · 음성은 기기 서비스 사용",
                  "Local scenario · device speech services",
                ),
          ),
          goBtn(t("실행안 검토", "Review proposal"), () => view(decide)),
        ),
      ),
    );
    show(focus);
  }
  function decide() {
    if (choice.market === 9 && !choice.settings) choice.settings = clone(s);
    const a = choice,
      refresh = () => redraw(decide),
      out = div("vx-stack");
    const edit = () => {
      a.settings ??= clone(s);
      a.staff ??= castFor(s).slice(1);
      meta.edit = true;
      refresh();
    };
    const commit = goBtn(t("확정하고 시간 진행", "Confirm & advance"), () => {
      try {
        if (session.history.length >= 360) throw Error();
        const result = project(s, a);
        const record = {
          ...result,
          plan: clone(a),
          time: new Date().toISOString(),
          reason: meta.reason,
          expected: meta.expected,
          reflection: "",
          minutes: minute.length
            ? [
                {
                  role: s.role,
                  text: meta.question || tx(strategies[a.action]),
                },
                ...minute,
              ]
            : [],
          origin: meta.ai ? "AI" : "Scenario",
        };
        if (
          JSON.stringify(session).length + JSON.stringify(record).length >
          4400000
        )
          throw Error();
        session.history.push(record);
        s = result.state;
        write();
        view(resultView);
      } catch {
        toastMsg(
          t(
            "실행 조건 또는 저장 한도를 확인하세요.",
            "Check inputs or save limits.",
          ),
        );
      }
    });
    function update() {
      try {
        const { state: q, ledger: f } = project(s, a);
        out.replaceChildren(
          stat(t("예상 잔액", "Closing cash"), money(q.cash)),
          stat(t("현금 변화", "Change"), money(q.cash - s.cash)),
          stat(t("예상 고객", "Customers"), n(q.users)),
          stat(t("준비도", "Readiness"), pct(q.ready)),
          stat(t("기간 비용", "Period costs"), money(f.cost)),
          small(risk(q)),
        );
        commit.disabled = false;
      } catch {
        out.replaceChildren(
          p(
            (a.staff || s.staff).length + 1 + a.count > rooms[a.office].cap
              ? t(
                  "정원 초과 · 공간을 변경하세요.",
                  "Over capacity. Relocate first.",
                )
              : t("숫자와 범위를 확인하세요.", "Check values and ranges."),
          ),
        );
        commit.disabled = true;
      }
    }
    const fields = grid(
      num(t("일회성 지출 ₩", "One-time cost ₩"), a, "expense", update),
      num(t("월 고정비 증감 ₩", "Monthly change ₩"), a, "monthly", update),
      num(t("개발 진척 %p", "Progress pts"), a, "progress", update),
      num(
        t("추가 잠재고객 / 월", "Extra leads / month"),
        a,
        "extraLeads",
        update,
      ),
      num(t("단가 ₩", "Unit price ₩"), a, "price", update),
      num(t("투자금 ₩", "Equity cash ₩"), a, "investment", update),
    );
    const u = a.settings;
    const cfg = meta.edit
      ? card(
          h(t("기업·조직 변경", "Restructure")),
          identity(u),
          voice(t("목표", "Goal"), u, "goal"),
          persona(u, refresh, a.staff),
          extras(u),
          economics(u, update),
          team(
            {
              staff: a.staff,
              avatar: u.avatar,
              office: a.office,
              sector: s.sector,
            },
            refresh,
            update,
          ),
          small(
            t(
              "제외 시 급여 중단. 퇴직 비용은 일회성 지출에 반영하세요.",
              "Removing stops pay. Enter any exit costs as one-time spend.",
            ),
          ),
        )
      : btn(t("기업·인력·역할 변경", "Edit venture, staff or role"), edit);
    main.append(
      title(
        "DECISION  /  DAY " + (s.day + 1),
        t("결정 전, 숫자를 확인하세요", "Review before committing"),
        t(
          "확정 전에는 바뀌지 않습니다. 한 달은 30일이며, 월말의 신규 고객 매출은 다음 달부터 반영합니다.",
          "Nothing changes until confirmation. Months have 30 days; new sales start next month.",
        ),
      ),
      div(
        "vx-columns",
        div(
          "vx-stack",
          card(
            pick(t("실행안", "Action"), a.action, strategies.map(tx), (v) => {
              choice = {
                ...plan(s, +v),
                days: a.days,
                office: a.office,
                staff: a.staff,
                settings: a.settings,
                market: a.market,
                event: a.event,
              };
              refresh();
            }),
            a.title ? b(a.title) : null,
            row(
              ...[1, 7, 14, 30, 90].map((days) =>
                btn(
                  days + t("일", "d"),
                  () => {
                    a.days = days;
                    refresh();
                  },
                  days === a.days ? "solid" : "",
                ),
              ),
            ),
            a.action === 1
              ? grid(
                  num(t("채용 인원", "Hires"), a, "count", update),
                  field(t("직무", "Role"), a, "job", "text", null, 100),
                  num(t("월 급여 ₩", "Salary ₩"), a, "pay", update),
                )
              : null,
            p(
              [
                t("추가 변화 없이 운영합니다.", "No additional change."),
                t("채용일부터 급여를 지급합니다.", "Payroll starts today."),
                taskName(),
                t(
                  "신뢰 +7 · 고객 실험의 비용과 잠재고객을 조정하세요.",
                  "Trust +7 · edit cost and leads.",
                ),
                t(
                  "기타 고정비 25% 절감 · 팀 컨디션 −8",
                  "Other fixed costs −25%, team −8",
                ),
                t(
                  "투자 전 가치 1억 원 가정 · 보유 지분 희석",
                  "Assumes " + money(1e8) + " pre-money; ownership diluted",
                ),
                t("보안 +25", "Security +25"),
                t(
                  "높은 가격은 수요를 낮춥니다.",
                  "Higher price reduces demand.",
                ),
                t("아래 수치에 직접 효과를 반영하세요.", "Set effects below."),
                t("팀 컨디션 +15", "Team +15"),
                s.cac
                  ? t(
                      "영업 시 잠재고객은 실행비 ÷ 확보 비용으로 계산합니다.",
                      "For sales, leads = spend / acquisition cost.",
                    )
                  : t("잠재고객 증가", "More leads"),
              ][a.action],
            ),
            fields,
            environment(a, u || s, () => {
              if (a.market === 9 && !a.settings) a.settings = clone(s);
              refresh();
            }),
          ),
          cfg,
          fold(
            t("이전할 공간 선택", "Relocate"),
            space(a, (v) => {
              a.office = v;
              refresh();
            }),
          ),
          fold(
            t("결정 일지 남기기", "Capture assumptions"),
            voice(t("실행안 이름", "Plan title"), a, "title"),
            voice(t("선택 이유", "Why"), meta, "reason"),
            field(t("기대 결과", "Expected outcome"), meta, "expected"),
          ),
        ),
        div(
          "vx-side",
          card(
            small("DAY " + s.day + " → " + (s.day + a.days)),
            out,
            commit,
            btn(t("다른 선택과 비교", "Compare alternatives"), () => view(lab)),
            btn(t("취소", "Cancel"), () => view(office)),
          ),
        ),
      ),
    );
    main.oninput = update;
    update();
  }

  function resultView() {
    const z = session.history.at(-1),
      last = session.history.at(-2)?.state || session.start;
    main.append(
      title(
        "DAY " + s.day + "  /  " + tx(strategies[z.plan.action]),
        s.cash < 0
          ? t("자금이 부족해졌습니다", "Cash shortfall")
          : t("결정의 결과", "Your outcome"),
        risk(s),
      ),
      stats(s),
      card(
        h(t("무엇이 달라졌나요?", "What changed?")),
        row(
          stat(t("현금", "Cash"), money(s.cash - last.cash)),
          stat(t("고객 변화", "Customer change"), s.users - last.users),
          stat(
            t("직원 변화", "Staff change"),
            s.staff.length - last.staff.length,
          ),
        ),
        ...z.ledger.events.map((e) =>
          p(
            "Day " +
              e.day +
              " · " +
              eventLabel(s, e) +
              "   " +
              e.removed +
              "  /  " +
              t("추가 지출 ", "Extra spend ") +
              money(e.added) +
              " · " +
              t("신규 ", "New ") +
              (e.acquired + e.bonus),
          ),
        ),
        voice(
          t("다음에는 어떻게 바꿀까요?", "What would you change?"),
          z,
          "reflection",
        ),
        row(
          goBtn(t("다음 날", "Next day"), () => view(office)),
          btn(t("같은 날 다른 선택", "Replay another choice"), () => view(lab)),
          btn(t("결과 분석", "Analyze"), () => view(reports)),
        ),
      ),
    );
    main.oninput = write;
  }
  function file(compare) {
    const input = el("input", {
      type: "file",
      accept: ".json",
      multiple: compare,
    });
    input.onchange = async () => {
      try {
        const files = [...input.files];
        if (
          !files.length ||
          (compare && files.length < 2) ||
          files.reduce((v, f) => v + f.size, 0) > 24000000 ||
          files.length > 30 ||
          files.some((f) => f.size > 8000000)
        )
          throw Error();
        const result = await Promise.all(
          files.map(async (f) => replay(JSON.parse(await f.text()))),
        );
        if (!root.isConnected) return;
        if (compare) {
          teams = result;
          view(classroom);
        } else {
          const q = result[0];
          if (!q.history.length && q.start.mode === 3) {
            const label = prompt(
              t("나의 팀 별칭", "Your team alias"),
              "Team B",
            );
            if (!label) return;
            q.start.teamLabel = label.slice(0, 60);
          }
          open(q);
        }
      } catch {
        toastMsg(
          t(
            "ASNM 기업 JSON 확인 · 비교는 2~30개, 합계 24MB 이하",
            "Use valid venture JSON. Compare 2–30 files, 24 MB total.",
          ),
        );
      }
    };
    input.click();
  }
  function portfolio() {
    main.append(
      title("SAVE  /  CLASSROOM", t("저장과 수업 공유", "Save & share")),
      card(
        h(s.name),
        p(
          t(
            "자동 저장은 이 브라우저에서만 유지됩니다. 내보낸 파일에는 입력 정보가 포함됩니다. 수업에는 가상 이름과 가상 자료만 사용하세요.",
            "Autosave is local. Exports include your inputs. Use fictitious names and data for class.",
          ),
        ),
        row(
          btn(
            t("전체 기록 JSON", "Run JSON"),
            () => download(JSON.stringify(session), "ASNM-run.json"),
            "solid",
          ),
          btn(t("복사해서 운영", "Duplicate"), () => open(clone(session))),
          btn(t("가져오기", "Import"), () => file(false)),
        ),
      ),
      card(
        h(
          t("같은 조건에서 팀별로 운영하기", "Run a class with a shared start"),
        ),
        p(
          t(
            "① 시작 파일 배포 → ② 팀마다 별칭으로 불러와 같은 기간 운영 → ③ 전체 기록을 수합해 여러 파일을 동시에 선택하세요.",
            "Distribute the start file. Teams choose aliases and run the same period. Collect run files and select together.",
          ),
        ),
        row(
          btn(t("수업 시작 파일", "Class starter"), () => {
            const u = clone(session.start);
            u.mode = 3;
            u.teamLabel = "";
            download(
              JSON.stringify({
                schema: "asnm-venture",
                start: u,
                history: [],
                tasks: [],
              }),
              "ASNM-class.json",
            );
          }),
          btn(t("팀 결과 비교", "Compare teams"), () => file(true)),
        ),
      ),
    );
  }
  const { reports, lab, journal, classroom, knowledge } = analysisViews({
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
    ctx: () => ({
      session,
      s,
      teams,
      choice: route === lab && main.dataset.origin === "plan" ? choice : null,
    }),
    review: (a) => {
      choice = clone(a);
      meta.edit = !!(a.settings && a.staff);
      view(decide);
    },
    office,
    portfolio,
  });
  if (c.resume) {
    try {
      open(read(c.resume), c.resume);
    } catch {
      view(lobby);
    }
  } else if (c.demo) view(lobby);
  else if (c.fromBuilder && hasProject()) connect();
  if (!route) view(lobby);
  return dispose;
}
