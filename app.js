"use strict";
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const icon = (name, size = 19) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`;
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const format = (s) =>
  esc(s)
    .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
    .replace(/\*\*(.+?)\*\*|__(.+?)__/g, "<strong>$1$2</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
const typeIcons = {
  error: "circle-x",
  natural: "message-circle-more",
  regional: "globe",
  english: "message-circle",
  unclear: "circle-help",
  other: "info",
};
const tabIcons = [
  "messages-square",
  "list-checks",
  "chart-no-axes-column",
  "graduation-cap",
];
const modal = $("#modal"),
  sheet = $("#sheet"),
  mobile = matchMedia("(max-width: 880px)");
function library(texts) {
  const demo = texts.map((text) =>
    Report.parse(text, text.match(/\d{4}-\d\d-\d\d/)[0] + ".md"),
  );
  return { demo, sessions: demo, report: demo[0] };
}
const libraries = { es: library(examples), de: library(germanExamples) };
let preferredLanguage,
  language = "es",
  translations = true,
  textSize = 17,
  highlighted = true;
let stored = new Set();
try {
  preferredLanguage = localStorage.getItem("habla-language");
  if (preferredLanguage === "de") language = "de";
  translations = localStorage.getItem("habla-translations") !== "off";
  stored = new Set(JSON.parse(localStorage.getItem("habla-saved") || "[]"));
  textSize = +localStorage.getItem("habla-size") || 17;
} catch {}
let ui = copy[language];
let { demo, sessions, report, source, reloadSource } = libraries[language];
let tab = 0,
  selected = report.items[0]?.id,
  activeFilter = "";
function changeLanguage(next, resetTab = false) {
  preferredLanguage = language = next;
  ui = copy[language];
  ({ demo, sessions, report, source, reloadSource } = libraries[language]);
  if (resetTab) tab = 0;
  selected = report.items[0]?.id;
  activeFilter = "";
  try {
    localStorage.setItem("habla-language", language);
  } catch {}
  modal.close();
  sheet.close();
  notice("");
  updateChrome();
  render();
  window.scrollTo(0, 0);
}

function updateChrome() {
  const german = language === "de";
  document.documentElement.lang = german ? "en" : "es";
  document.documentElement.dataset.study = language;
  $(".brand").lang = language;
  $(".brand span").textContent = ui.brand;
  $(".languages").setAttribute("aria-label", ui.language);
  $$(".languages button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.lang === language),
  );
  $("nav").setAttribute("aria-label", ui.report);
  $("#outline-title").textContent = ui.outline;
  $("#outline").setAttribute("aria-label", ui.outline);
  for (const name of ["sessions", "saved", "folder"]) {
    const b = $(`header [data-action="${name}"]`);
    b.setAttribute("aria-label", ui[name]);
    b.querySelector("span").textContent = ui[name];
  }
  $(".skyline").src = german ? "assets/berlin.svg" : "assets/madrid.svg";
  $(".brand img").src = $('link[rel="icon"]').href = german
    ? "assets/logo-de.svg"
    : "assets/logo.svg";
}
// Save references only, never the text of the conversation or correction.
const key = (r, i) =>
  JSON.stringify([
    demo.includes(r),
    r.filename.split("/").pop(),
    r.date,
    i.id,
    ...(r.language === "de" ? ["de"] : []),
  ]);
const avatar = (turn) =>
  turn.mine
    ? "assets/yo.svg"
    : language === "de"
      ? "assets/tutor-de.svg"
      : "assets/tutor.svg";
const meaning = (i) =>
  i.meaning
    ? `<small class="meaning" lang="en">${format(i.meaning)}</small>`
    : "";
const currentItem = () => report.items.find((i) => i.id === selected);
const label = (i) => (i.type === "other" ? esc(i.label) : ui.types[i.type]);
const tool = (action, glyph, title, extra = "") =>
  `<button data-action="${action}" class="square" aria-label="${title}" title="${title}" ${extra}>${icon(glyph)}</button>`;
const closeButton = () => tool("close", "x", ui.close);
const cardTag = (i) =>
  `<span class="tag ${i.type}">${icon(typeIcons[i.type], 16)}${label(i)}</span>`;
const saveButton = (i) =>
  tool(
    "save",
    "bookmark",
    stored.has(key(report, i)) ? ui.unsave : ui.save,
    `aria-pressed="${stored.has(key(report, i))}" data-id="${i.id}"`,
  );
function notice(message) {
  $("#notice").hidden = !message;
  $("#notice").innerHTML = message
    ? esc(message) + tool("dismiss", "x", ui.dismiss)
    : "";
}
function render() {
  const { name, date, level, items } = report;
  document.title = name + " · " + ui.brand;
  $("#summary").innerHTML = `<h1>${esc(name)}</h1>
    <div class="meta">
      ${date ? `<span>${icon("calendar-days", 17)}${esc(Report.displayDate(date, language))}</span>` : ""}
      ${level ? `<span>${icon("chart-no-axes-column", 18)}${ui.level} ${esc(level)}</span>` : ""}
      ${sessions === demo ? `<small>${ui.example}</small>` : ""}
    </div>`;
  $("nav").innerHTML = ui.tabs
    .map(
      (title, k) =>
        `<button data-action="tab" data-k="${k}" aria-current="${tab === k}">${icon(tabIcons[k])}${ui.shortTabs?.[k] ? `<span class="full-tab">${title}</span><span class="short-tab">${ui.shortTabs[k]}</span>` : title}${k === 1 ? `<b>${items.length}</b>` : ""}</button>`,
    )
    .join("");
  $("#tools").innerHTML =
    tab === 0
      ? `${language === "de" && report.turns.some((t) => t.translation) ? `<button data-action="translations" title="Toggle English translations" aria-label="English translations" aria-pressed="${translations}">${icon("globe", 16)}<span>Translations</span></button>` : ""}<button aria-label="${ui.reading}" title="${ui.reading}" data-action="reading">Aa${icon("chevron-down", 16)}</button>`
      : "";
  if (tab === 0) {
    $("#content").innerHTML = `<div class="layout">
      <section class="panel transcript" aria-label="${ui.tabs[0]}">
        ${legend()}<div class="turns">${report.turns.map(turnView).join("")}</div>
      </section><aside aria-live="polite"></aside></div>`;
    updateReading();
    updateDetail();
  } else if (tab === 1) {
    $("#content").innerHTML =
      `<section class="panel corrections">${legend()}<div id="list"></div></section>`;
    renderList();
  } else {
    $("#content").innerHTML = notesView();
  }
  buildOutline();
}
function sectionIcon(name) {
  const title = Report.fold(name);
  if (/nivel|mcer|progreso|level|progress/.test(title))
    return "chart-no-axes-column";
  if (/bien|acierto|fortalez|positivo|did well/.test(title))
    return "circle-check";
  if (/error|mejorar|repasar/.test(title)) return "target";
  if (/natural|espanol|comprehension/.test(title)) return "message-circle";
  if (/gramatica|grammar/.test(title)) return "book-open";
  if (/vocabulario|vocabulary/.test(title)) return "library";
  if (/proxima|next session/.test(title)) return "mic";
  return "pen-line";
}

function notesView() {
  const practice = tab === 3;
  const groups = practice ? report.practice : report.assessment;
  if (!groups.length) return empty(practice ? ui.noPractice : ui.noFeedback);
  return `<div class="notes">${groups
    .map(
      (group) => `
    <section class="panel${!practice && group.name === ui.level && group.lines.length === 1 && group.lines[0].length < 16 ? " level-summary" : ""}">
      <h2>${icon(sectionIcon(group.name), 23)}${esc(group.name)}</h2>
      ${practice ? practiceView(group) : notes(group.lines)}
    </section>`,
    )
    .join("")}</div>`;
}

const outline = $("#outline");
const toggleOutline = $('[data-action="outline"]');
let destinations = [];
let activeIndex = -1;
let landingY = null;
function expandOutline(open) {
  toggleOutline.setAttribute("aria-expanded", open);
  outline.classList.toggle("expanded", open);
  if (open) keepLinkVisible();
}

function buildOutline() {
  expandOutline(false);
  sizeOutline();
  destinations = $$("#content .turn, #list article, .notes section");
  outline.hidden = !destinations.length;
  const corrections = tab === 1 ? filtered() : [];
  $("#sections").innerHTML = destinations
    .map((el, k) => {
      el.id = "section-" + k;
      el.tabIndex = -1;
      let prefix, text, tooltip;
      if (tab === 0) {
        const turn = report.turns[k];
        text = Report.plain(turn.parts.map((part) => part.text).join(""))
          .trim()
          .slice(0, 90);
        tooltip = (turn.mine ? ui.me : "Tutor") + " · " + text;
        prefix = `<span class="turn-number">${String(k + 1).padStart(2, "0")}</span>`;
      } else if (tab === 1) {
        const item = corrections[k];
        text = Report.plain(item.original);
        prefix = `<span class="correction-number ${item.type}">${item.id}</span>`;
      } else {
        text = el.querySelector("h2").textContent;
        prefix = icon(sectionIcon(text), 17);
      }
      return `<button data-action="section" data-k="${k}" aria-controls="${el.id}" title="${esc(tooltip || text)}">
      ${prefix}<span class="${tab < 2 ? "excerpt" : ""}">${esc(text)}</span>
    </button>`;
    })
    .join("");
  activeIndex = -1;
  landingY = null;
  updateLocation();
}
function keepLinkVisible() {
  const list = $("#sections");
  const link = list.children[activeIndex];
  if (!link || !list.clientHeight) return;
  const offset = link.offsetTop - list.scrollTop;
  if (offset < 0) list.scrollTop = link.offsetTop;
  else if (offset + link.offsetHeight > list.clientHeight)
    list.scrollTop = link.offsetTop + link.offsetHeight - list.clientHeight;
}
function setLocation(index) {
  if (index === activeIndex) return;
  destinations[activeIndex]?.classList.remove("located");
  const links = $("#sections").children;
  links[activeIndex]?.removeAttribute("aria-current");
  activeIndex = index;
  const link = links[index];
  link.setAttribute("aria-current", "location");
  $("#outline-label").textContent = link.lastElementChild.textContent;
  keepLinkVisible();
}
function updateLocation() {
  if (
    !destinations.length ||
    (landingY !== null && Math.abs(window.scrollY - landingY) < 2)
  )
    return;
  landingY = null;
  const line = toggleOutline.offsetWidth ? 140 : 96;
  let index = 0;
  if (
    window.scrollY > 0 &&
    window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1
  ) {
    index = destinations.length - 1;
  } else {
    // Find the last section above the reading line, even in long transcripts.
    let end = destinations.length;
    while (index + 1 < end) {
      const mid = Math.floor((index + end) / 2);
      if (destinations[mid].getBoundingClientRect().top <= line) index = mid;
      else end = mid;
    }
  }
  setLocation(index);
}
function goToSection(index) {
  expandOutline(false);
  const target = destinations[index];
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start", behavior: "instant" });
  // Several short sections may share the same maximum scroll position.
  landingY = window.scrollY;
  setLocation(index);
  target.classList.add("located");
}
window.addEventListener("scroll", updateLocation, { passive: true });
function sizeOutline() {
  const compact = matchMedia(
    tab === 0 ? "(max-width:1179px)" : "(max-width:840px)",
  ).matches;
  $("#reader").classList.toggle("compact", compact);
}
window.addEventListener("resize", () => {
  sizeOutline();
  expandOutline(false);
  landingY = null;
  updateLocation();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && outline.classList.contains("expanded")) {
    expandOutline(false);
    toggleOutline.focus({ preventScroll: true });
  }
});
document.addEventListener("click", (e) => {
  if (outline.classList.contains("expanded") && !outline.contains(e.target))
    expandOutline(false);
});
outline.addEventListener("focusout", (e) => {
  if (e.relatedTarget && !outline.contains(e.relatedTarget))
    expandOutline(false);
});
const marker = /^(?:[-*+] |\d+[.)] |####\s+)/;
const stripMarker = (line) => line.trim().replace(marker, "").trim();
function noteText(line) {
  return format(stripMarker(line)).replace(/\[(\d+)\]/g, (ref, id) =>
    report.items.some((i) => i.id === id)
      ? `<button data-action="jump" data-id="${id}">${ref}</button>`
      : ref,
  );
}
function notes(lines, kind = "") {
  const text = lines.filter((line) => line.trim());
  if (!text.length) return empty(ui.empty);
  return (
    `<div class="${kind}">` +
    text
      .map((line) => {
        const sub = /^\s+/.test(line),
          bullet = marker.test(line.trim());
        const mode = sub ? "subnote" : bullet ? "bullet" : "";
        return `<p class="${mode}">${noteText(line)}</p>`;
      })
      .join("") +
    "</div>"
  );
}
function practiceView(part) {
  const name = Report.fold(part.name);
  let lines = part.lines.filter((line) => line.trim());
  // A tutor may put the example or its translation below each list item.
  if (
    language === "de" &&
    /vocabulary|next session/.test(name) &&
    marker.test(lines[0]?.trim() || "")
  ) {
    const entries = [];
    for (const line of lines) {
      if (marker.test(line.trim())) entries.push(line);
      else entries[entries.length - 1] += " " + line.trim();
    }
    lines = entries;
  }
  if (/vocabulario|vocabulary/.test(name) && lines.length) {
    const cards = [];
    const table = lines[1]?.match(/^\s*\|?\s*:?-{2,}:?\s*\|/);
    for (const line of table ? lines.slice(2) : lines) {
      const text = stripMarker(line);
      let term, example;
      if (table) {
        const cells = text.replace(/^\||\|$/g, "").split(/(?<!\\)\|/);
        term = cells.shift();
        example = cells.join(" · ");
      } else {
        const match =
          text.match(/^\*\*(.+?)\*\*\s*(?:[:.–—-]|→)?\s*(.+)$/) ||
          text.match(/^(.+?)(?::\s+|\s+[–—→-]\s+)(.+)$/);
        if (!match) return notes(lines);
        [, term, example] = match;
      }
      if (!term?.trim() || !example?.trim()) return notes(lines);
      cards.push(
        `<details><summary>${format(term.trim().replace(/:$/, ""))}${icon("chevron-down", 17)}</summary><p>${format(example.trim())}</p></details>`,
      );
    }
    if (cards.length)
      return `<button class="reveal" data-action="reveal">${ui.showExamples}</button><div class="cards">${cards.join("")}</div>`;
  }
  if (
    /proxima|next session/.test(name) &&
    lines.length &&
    lines.every((line) => marker.test(line.trim()))
  ) {
    return lines
      .map(
        (line) =>
          `<label class="speak"><input type="checkbox"><span>${format(stripMarker(line))}</span></label>`,
      )
      .join("");
  }
  return notes(lines, "grammar");
}
const empty = (s) => `<div class="empty">${s}</div>`;
function legend() {
  const buttons = Object.keys(ui.types)
    .map((type) => {
      const count = report.items.filter((i) => i.type === type).length;
      return count
        ? `<button class="${type}" data-action="filter" data-type="${type}" aria-pressed="${activeFilter === type}">
      <i></i>${ui.types[type]} <b>${count}</b></button>`
        : "";
    })
    .join("");
  return buttons
    ? `<div class="legend" role="group" aria-label="${ui.filter}">${buttons}</div>`
    : "";
}
function turnView(turn) {
  const who = turn.mine ? ui.me : "Tutor";
  const parts = turn.parts
    .map((part) =>
      part.id
        ? `<button data-action="phrase" data-id="${part.id}" class="phrase ${part.type}">${esc(part.text)}<sup>${part.id}</sup></button>`
        : format(part.text),
    )
    .join("");
  return `<article class="turn ${turn.mine ? "mine" : ""}"><img src="${avatar(turn)}" alt="">
    <p lang="${language}"><strong class="speaker">${who}:</strong>&nbsp;${parts}${turn.translation ? `<em lang="en" class="translation" ${translations ? "" : "hidden"}>${format(turn.translation)}</em>` : ""}</p></article>`;
}
function filtered() {
  return report.items.filter((i) => !activeFilter || activeFilter === i.type);
}
function renderList() {
  $("#list").innerHTML =
    filtered()
      .map(
        (i) => `<article>
    <div class="between"><div class="inline"><b>#${i.id}</b>${cardTag(i)}</div>${saveButton(i)}</div>
    <h3>${format(i.original)} ${icon("arrow-right")} <span lang="${language}">${format(i.better)}</span>${meaning(i)}</h3>
    <p>${format(i.why)}</p>
    <button data-action="jump" data-id="${i.id}">${ui.jump} ${icon("arrow-right", 16)}</button>
  </article>`,
      )
      .join("") || empty(ui.noCorrections);
}
function updateReading() {
  document.documentElement.style.setProperty("--reading", textSize + "px");
  $$(".phrase").forEach((btn) => {
    const i = report.items.find((item) => item.id === btn.dataset.id);
    btn.classList.toggle(
      "muted",
      !highlighted || (!!activeFilter && activeFilter !== i.type),
    );
    btn.setAttribute(
      "aria-label",
      Report.plain(i.original) + " · " + ui.types[i.type] + " " + i.id,
    );
  });
}
function detail(inSheet) {
  const i = currentItem(),
    list = filtered(),
    k = list.indexOf(i);
  if (!i) return empty(ui.noCorrections);
  return `<div class="step between"><div>${ui.correction} <b>${k + 1} ${ui.of} ${list.length}</b></div>
    <div class="inline">
      ${tool("prev", "chevron-left", ui.previous, k === 0 ? "disabled" : "")}
      ${tool("next", "chevron-right", ui.next, k === list.length - 1 ? "disabled" : "")}
      ${inSheet ? closeButton() : ""}
    </div></div>
    <div class="explain">
      <div class="between">${cardTag(i)}${saveButton(i)}</div>
      <div class="pair ${i.type}"><h4>${ui.said}</h4><p>${format(i.original)}</p></div>
      <div class="pair better"><h4>${icon("circle-check", 17)}${ui.better}</h4><p lang="${language}">${format(i.better)}</p>${meaning(i)}</div>
      <div class="why"><h4>${icon("lightbulb", 19)}${ui.why}</h4><p>${format(i.why)}</p></div>
    </div>`;
}
function updateDetail() {
  const focus = document.activeElement?.dataset.action;
  $$(".phrase").forEach((b) =>
    b.setAttribute(
      "aria-pressed",
      b.dataset.id === selected &&
        (!mobile.matches || sheet.open) &&
        highlighted
        ? "true"
        : "false",
    ),
  );
  if ($("aside"))
    $("aside").innerHTML = `<div class="panel detail">${detail(false)}</div>`;
  if (sheet.open) sheet.innerHTML = detail(true);
  if (["prev", "next", "save"].includes(focus)) {
    const container = sheet.open ? sheet : $("aside");
    container
      ?.querySelector(`[data-action="${focus}"]:enabled`)
      ?.focus({ preventScroll: true });
  }
}
function choose(id, scroll = true, open = true) {
  selected = id;
  activeFilter = filtered().includes(currentItem()) ? activeFilter : "";
  highlighted = true;
  if (tab !== 0) {
    tab = 0;
    render();
  }
  $$(".legend button").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.type === activeFilter),
  );
  updateReading();
  if (mobile.matches && open && !sheet.open) sheet.showModal();
  updateDetail();
  const target = $(`.phrase[data-id="${id}"]`);
  if (!target) return;
  destinations[activeIndex]?.classList.remove("located");
  if (sheet.open) {
    const pos = target.getBoundingClientRect();
    const limit = sheet.getBoundingClientRect().top;
    const top = 120;
    if (pos.bottom > limit - 16 || pos.top < top)
      window.scrollBy(
        0,
        pos.top - Math.max(top, (top + limit - pos.height) / 2),
      );
  } else if (scroll)
    target.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
}
function switchSession(r, item) {
  modal.close();
  sheet.close();
  report = libraries[language].report = r;
  activeFilter = "";
  tab = 0;
  selected = item?.id || r.items[0]?.id;
  render();
  window.scrollTo(0, 0);
  if (item) choose(item.id);
}
function popup(title, body) {
  modal.innerHTML = `<div class="between modal-head"><h2>${title}</h2>${closeButton()}</div>${body}`;
  if (!modal.open) modal.showModal();
}
function sessionPicker() {
  popup(
    ui.sessions,
    `<div class="between source"><span>${icon("folder-open")}${esc(sessions === demo ? ui.examples : source)}</span>
    ${reloadSource ? tool("refresh", "refresh-cw", ui.refresh) : ""}</div>
    <label class="search">${icon("search")}<input type="search" placeholder="${ui.search}" aria-label="${ui.search}"></label>
    <div class="choices">${sessions
      .map(
        (
          r,
          k,
        ) => `<button data-action="session" data-k="${k}" aria-current="${r === report}">
      <span>${esc(r.name)}<small>${esc(Report.displayDate(r.date, language))} · ${esc(r.filename)}</small></span>
      ${r === report ? icon("check") : ""}</button>`,
      )
      .join("")}</div>
    <div class="footer"><button data-action="folder">${icon("folder-open")}${ui.folder}</button><button data-action="files">${icon("files")}${ui.files}</button></div>`,
  );
  modal.querySelector("input").oninput = (e) => {
    const term = Report.fold(e.target.value);
    $$(".choices button").forEach(
      (b) => (b.hidden = !Report.fold(b.textContent).includes(term)),
    );
    $(".choices .empty")?.remove();
    if (!$(".choices button:not([hidden])"))
      $(".choices").insertAdjacentHTML("beforeend", empty(ui.noResults));
  };
}
function savedPicker() {
  let html = "";
  sessions.forEach((r, k) =>
    r.items.forEach((i) => {
      if (!stored.has(key(r, i))) return;
      html += `<button data-action="savedItem" data-id="${i.id}" data-k="${k}"><span>
      ${format(i.original)} → ${format(i.better)}${meaning(i)}
      <small>${esc(r.name)} · ${esc(Report.displayDate(r.date, language))}</small>
      </span>${icon("chevron-right")}</button>`;
    }),
  );
  popup(ui.saved, `<div class="choices">${html || empty(ui.noSaved)}</div>`);
}
function readingPicker() {
  popup(
    ui.reading,
    `<div class="between setting">${ui.size}
    <div class="inline">${tool("smaller", "minus", ui.smaller, textSize <= 14 ? "disabled" : "")}${textSize} px${tool("larger", "plus", ui.larger, textSize >= 24 ? "disabled" : "")}</div></div>
    <label class="between setting">${ui.highlights}<input type="checkbox" ${highlighted ? "checked" : ""}></label>`,
  );
  modal.querySelector("input").onchange = (e) => {
    highlighted = e.target.checked;
    updateReading();
    updateDetail();
  };
}

async function loadReports(
  read,
  folder,
  refreshable = true,
  refresh = false,
  automatic = false,
) {
  try {
    const entries = await read();
    if (
      automatic &&
      Object.values(libraries).some((book) => book.sessions !== book.demo)
    )
      return;
    const parsed = entries
      .map((f) => Report.parse(f.text, f.name))
      .filter(Boolean);
    if (!parsed.length && !automatic && !refresh) {
      modal.close();
      notice(ui.noReports);
      return;
    }
    const rescan = refreshable
      ? () => loadReports(read, folder, true, true)
      : null;
    libraries[language].report = report;
    for (const [code, book] of Object.entries(libraries)) {
      const rows = parsed
        .filter((r) => r.language === code)
        .sort((a, b) =>
          b.filename
            .split("/")
            .pop()
            .localeCompare(a.filename.split("/").pop(), code, {
              numeric: true,
            }),
        );
      if (
        !rows.length &&
        !automatic &&
        book.read !== read &&
        !(refreshable && book.sessions === book.demo)
      )
        continue;
      book.read = refreshable ? read : null;
      book.sessions = rows.length ? rows : book.demo;
      book.source = folder;
      book.reloadSource = rescan;
      book.report =
        (refresh &&
          book.sessions.find((r) => r.filename === book.report.filename)) ||
        book.sessions[0];
    }
    const selectAvailable =
      !refresh &&
      (!automatic || !preferredLanguage) &&
      parsed.length &&
      !parsed.some((r) => r.language === language);
    const next = selectAvailable ? parsed[0].language : language;
    changeLanguage(next, true);
    if (!entries.length) notice(ui.noLocal);
    else if (!parsed.length) notice(ui.noReports);
    else if (entries.length !== parsed.length)
      notice(ui.skipped(entries.length - parsed.length));
    if (refresh) sessionPicker();
  } catch {
    modal.close();
    notice(automatic ? ui.localFailed : ui.failed);
  }
}
const isMd = (name) => /\.(md|markdown)$/i.test(name) && !name.startsWith(".");
function targetFiles(entries) {
  const reports = entries.filter((f) => /(^|\/)ai_speaking\//i.test(f.name));
  return reports.length ? reports : entries;
}
async function readDirectory(root) {
  const entries = [];
  async function collect(handle, path = "") {
    for await (const entry of handle.values()) {
      if (entry.name.startsWith(".")) continue;
      const name = path + entry.name;
      if (entry.kind === "directory") await collect(entry, name + "/");
      else if (isMd(name)) entries.push({ name, entry });
    }
  }
  await collect(root);
  return Promise.all(
    targetFiles(entries).map(async ({ name, entry }) => ({
      name,
      text: await (await entry.getFile()).text(),
    })),
  );
}
async function openFolder() {
  modal.close();
  if (!window.showDirectoryPicker || window.self !== window.top)
    return $("#directory").click();
  try {
    const root = await window.showDirectoryPicker({
      mode: "read",
      id: "habla",
    });
    await loadReports(() => readDirectory(root), root.name);
  } catch (error) {
    if (error.name !== "AbortError") $("#directory").click();
  }
}
for (const input of [$("#directory"), $("#files")]) {
  input.onchange = () => {
    const files = [...input.files],
      folder = files[0]?.webkitRelativePath?.split("/")[0] || ui.selectedFiles;
    input.value = "";
    if (!files.length) return;
    const entries = files
      .filter((file) => isMd(file.name))
      .map((file) => ({ name: file.webkitRelativePath || file.name, file }));
    loadReports(
      () =>
        Promise.all(
          targetFiles(entries).map(async ({ name, file }) => ({
            name,
            text: await file.text(),
          })),
        ),
      folder,
      false,
    );
  };
}
document.addEventListener(
  "toggle",
  (e) => {
    if (!e.target.matches(".cards details")) return;
    $(".reveal").textContent = $$(".cards details").every((card) => card.open)
      ? ui.hideExamples
      : ui.showExamples;
  },
  true,
);
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, k, id, type } = btn.dataset;
  const r = sessions[k];
  switch (action) {
    case "language":
      if (btn.dataset.lang !== language) changeLanguage(btn.dataset.lang);
      break;
    case "translations":
      translations = !translations;
      btn.setAttribute("aria-pressed", translations);
      $$(".translation").forEach((el) => (el.hidden = !translations));
      try {
        localStorage.setItem("habla-translations", translations ? "on" : "off");
      } catch {}
      updateLocation();
      break;
    case "reveal": {
      const cards = $$(".cards details");
      const show = !cards.every((card) => card.open);
      cards.forEach((card) => (card.open = show));
      break;
    }
    case "folder":
      openFolder();
      break;
    case "files":
      modal.close();
      $("#files").click();
      break;
    case "sessions":
      sessionPicker();
      break;
    case "refresh":
      reloadSource?.();
      break;
    case "saved":
      savedPicker();
      break;
    case "session":
      switchSession(r);
      break;
    case "savedItem":
      switchSession(
        r,
        r.items.find((i) => i.id === id),
      );
      break;
    case "reading":
      readingPicker();
      break;
    case "smaller":
    case "larger":
      textSize += action === "larger" ? 1 : -1;
      try {
        localStorage.setItem("habla-size", textSize);
      } catch {}
      updateReading();
      readingPicker();
      break;
    case "outline":
      expandOutline(!outline.classList.contains("expanded"));
      break;
    case "section":
      goToSection(+k);
      break;
    case "tab":
      if ($(".nav").getBoundingClientRect().top <= 0) {
        window.scrollTo(
          0,
          $(".intro").getBoundingClientRect().bottom + window.scrollY,
        );
      }
      tab = +k;
      activeFilter = "";
      render();
      $("nav [aria-current=true]").focus({ preventScroll: true });
      break;
    case "phrase":
      choose(id, false);
      break;
    case "jump":
      choose(id);
      break;
    case "prev":
    case "next": {
      const list = filtered(),
        offset = action === "prev" ? -1 : 1;
      const item = list[list.indexOf(currentItem()) + offset];
      if (item) choose(item.id);
      break;
    }
    case "save": {
      const token = key(
        report,
        report.items.find((i) => i.id === id),
      );
      if (stored.has(token)) stored.delete(token);
      else stored.add(token);
      try {
        localStorage.setItem("habla-saved", JSON.stringify([...stored]));
      } catch {}
      if (tab === 0) updateDetail();
      else {
        btn.outerHTML = saveButton(report.items.find((i) => i.id === id));
      }
      break;
    }
    case "filter":
      activeFilter = activeFilter === type ? "" : type;
      $$(".legend button").forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.type === activeFilter),
      );
      if (tab === 1) {
        renderList();
        buildOutline();
      } else choose(filtered()[0].id, false, false);
      break;
    case "close":
      btn.closest("dialog").close();
      break;
    case "dismiss":
      notice("");
      break;
  }
});
for (const dialog of [modal, sheet]) {
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      dialog.close();
  });
}
sheet.addEventListener("close", () => {
  if (tab === 0) updateDetail();
});
mobile.addEventListener("change", () => {
  sheet.close();
  if (tab === 0) updateDetail();
});
$$("[data-i]").forEach(
  (span) =>
    (span.outerHTML = icon(
      span.dataset.i,
      span.dataset.i === "chevron-down" ? 16 : 19,
    )),
);
updateChrome();
render();

// Only the optional loopback server can open a folder automatically.
async function loadLocalReports() {
  if (
    !document.documentElement.dataset.local ||
    !["localhost", "127.0.0.1"].includes(location.hostname)
  )
    return;
  const local = async () => {
    const response = await fetch("/api/sessions", {
      headers: { "X-Habla": "reader" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error();
    return response.json();
  };
  return loadReports(local, "ai_speaking", true, false, true);
}
const readerReady = loadLocalReports();
