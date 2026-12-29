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
const types = {
  error: ["Error", "circle-x"],
  natural: ["Más natural", "message-circle-more"],
  regional: ["Uso regional", "globe"],
  unclear: ["Duda", "circle-help"],
  other: ["Otra", "info"],
};
const tabs = [
  ["Transcripción", "messages-square"],
  ["Correcciones", "list-checks"],
  ["Valoración", "chart-no-axes-column"],
  ["Práctica", "graduation-cap"],
];
const modal = $("#modal"),
  sheet = $("#sheet"),
  mobile = matchMedia("(max-width: 880px)");
const demo = examples.map((text) =>
  Report.parse(text, text.match(/\d{4}-\d\d-\d\d/)[0] + ".md"),
);
let sessions = demo,
  report = sessions[0],
  tab = 0,
  selected = report.items[0]?.id;
let source = "Ejemplos",
  reloadSource,
  activeFilter = "",
  textSize = 17,
  highlighted = true;
let stored = new Set();
try {
  stored = new Set(JSON.parse(localStorage.getItem("habla-saved") || "[]"));
  textSize = +localStorage.getItem("habla-size") || 17;
} catch {}
// Save references only, never the text of the conversation or correction.
const key = (r, i) =>
  JSON.stringify([demo.includes(r), r.filename.split("/").pop(), r.date, i.id]);
const portraits = { Yo: "assets/yo.svg", Tutor: "assets/tutor.svg" };
const currentItem = () => report.items.find((i) => i.id === selected);
const label = (i) => (i.type === "other" ? esc(i.label) : types[i.type][0]);
const tool = (action, glyph, title, extra = "") =>
  `<button data-action="${action}" class="square" aria-label="${title}" title="${title}" ${extra}>${icon(glyph)}</button>`;
const closeButton = tool("close", "x", "Cerrar");
const cardTag = (i) =>
  `<span class="tag ${i.type}">${icon(types[i.type][1], 16)}${label(i)}</span>`;
const saveButton = (i) =>
  tool(
    "save",
    "bookmark",
    stored.has(key(report, i)) ? "Quitar de guardados" : "Guardar corrección",
    `aria-pressed="${stored.has(key(report, i))}" data-id="${i.id}"`,
  );
function notice(message) {
  $("#notice").hidden = !message;
  $("#notice").innerHTML = message
    ? esc(message) + tool("dismiss", "x", "Descartar")
    : "";
}
function render() {
  const { name, date, level, items, topic } = report;
  document.title = name + " · Habla";
  $("#summary").innerHTML = `<h1>${esc(name)}</h1>
    <div class="meta">
      ${date ? `<span>${icon("calendar-days", 17)}${esc(Report.displayDate(date))}</span>` : ""}
      ${level ? `<span>${icon("chart-no-axes-column", 18)}Nivel ${esc(level)}</span>` : ""}
      ${sessions === demo ? "<small>Ejemplo</small>" : ""}
    </div>`;
  $("nav").innerHTML = tabs
    .map(
      ([title, glyph], k) =>
        `<button data-action="tab" data-k="${k}" aria-current="${tab === k}">${icon(glyph)}${title}${k === 1 ? `<b>${items.length}</b>` : ""}</button>`,
    )
    .join("");
  $("#tools").innerHTML =
    tab === 0
      ? `<button aria-label="Opciones de lectura" title="Opciones de lectura" data-action="reading">Aa${icon("chevron-down", 16)}</button>`
      : "";
  if (tab === 0) {
    $("#content").innerHTML = `<div class="layout">
      <section class="panel transcript" aria-label="Transcripción">
        ${legend()}<div class="turns">${report.turns.map(turnView).join("")}</div>
      </section><aside aria-live="polite"></aside></div>`;
    updateReading();
    updateDetail();
  } else if (tab === 1) {
    $("#content").innerHTML =
      `<section class="panel corrections">${legend()}<div id="list"></div></section>`;
    renderList();
  } else if (tab === 2) {
    $("#content").innerHTML =
      `<div class="notes">${topic && topic !== name ? `<section class="panel"><h2>Tema</h2>${format(topic)}</section>` : ""}
      <section class="panel"><h2>Valoración general</h2>${notes(report.assessment, "assessment")}</section></div>`;
  } else {
    $("#content").innerHTML = `<div class="notes">${
      report.practice
        .map(
          (p, k) => `
      <section class="panel"><h2>${icon(["book-open", "library", "mic"][k] || "pen-line", 23)}${esc(p.name)}</h2>${practiceView(p)}</section>`,
        )
        .join("") || empty("No hay ejercicios en este informe.")
    }</div>`;
  }
}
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
  if (!text.length) return empty("Esta sección está vacía.");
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
  const lines = part.lines.filter((line) => line.trim());
  if (name.includes("vocabulario") && lines.length) {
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
      return `<button class="reveal" data-action="reveal">Mostrar todos los ejemplos</button><div class="cards">${cards.join("")}</div>`;
  }
  if (
    name.includes("proxima") &&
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
  const buttons = Object.keys(types)
    .map((type) => {
      const count = report.items.filter((i) => i.type === type).length;
      return count
        ? `<button class="${type}" data-action="filter" data-type="${type}" aria-pressed="${activeFilter === type}">
      <i></i>${types[type][0]} <b>${count}</b></button>`
        : "";
    })
    .join("");
  return buttons
    ? `<div class="legend" role="group" aria-label="Filtrar correcciones">${buttons}</div>`
    : "";
}
function turnView(turn) {
  const who = turn.mine ? "Yo" : "Tutor";
  const parts = turn.parts
    .map((part) =>
      part.id
        ? `<button data-action="phrase" data-id="${part.id}" class="phrase ${part.type}">${esc(part.text)}<sup>${part.id}</sup></button>`
        : format(part.text),
    )
    .join("");
  return `<article class="turn ${turn.mine ? "mine" : ""}"><img src="${portraits[who]}" alt="">
    <p><strong class="speaker">${who}:</strong>&nbsp;${parts}</p></article>`;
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
    <h3>${format(i.original)} ${icon("arrow-right")} <span>${format(i.better)}</span></h3>
    <p>${format(i.why)}</p>
    <button data-action="jump" data-id="${i.id}">Ver en la transcripción ${icon("arrow-right", 16)}</button>
  </article>`,
      )
      .join("") || empty("No hay correcciones en esta sesión.");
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
      Report.plain(i.original) + " · " + types[i.type][0] + " " + i.id,
    );
  });
}
function detail(inSheet) {
  const i = currentItem(),
    list = filtered(),
    k = list.indexOf(i);
  if (!i) return empty("No hay correcciones en esta sesión.");
  return `<div class="step between"><div>Corrección <b>${k + 1} de ${list.length}</b></div>
    <div class="inline">
      ${tool("prev", "chevron-left", "Corrección anterior", k === 0 ? "disabled" : "")}
      ${tool("next", "chevron-right", "Corrección siguiente", k === list.length - 1 ? "disabled" : "")}
      ${inSheet ? closeButton : ""}
    </div></div>
    <div class="explain">
      <div class="between">${cardTag(i)}${saveButton(i)}</div>
      <div class="pair ${i.type}"><h4>Lo que dijiste</h4><p>${format(i.original)}</p></div>
      <div class="pair better"><h4>${icon("circle-check", 17)}Mejor en España</h4><p>${format(i.better)}</p></div>
      <div class="why"><h4>${icon("lightbulb", 19)}Por qué</h4><p>${format(i.why)}</p></div>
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
  if (sheet.open) {
    const pos = target.getBoundingClientRect();
    const limit = sheet.getBoundingClientRect().top;
    if (pos.bottom > limit - 20 || pos.top < 16)
      window.scrollBy(0, pos.top - limit * 0.4);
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
  report = r;
  activeFilter = "";
  tab = 0;
  selected = item?.id || r.items[0]?.id;
  render();
  window.scrollTo(0, 0);
  if (item) choose(item.id);
}
function popup(title, body) {
  modal.innerHTML = `<div class="between modal-head"><h2>${title}</h2>${closeButton}</div>${body}`;
  if (!modal.open) modal.showModal();
}
function sessionPicker() {
  popup(
    "Sesiones",
    `<div class="between source"><span>${icon("folder-open")}${esc(source)}</span>
    ${reloadSource ? tool("refresh", "refresh-cw", "Actualizar carpeta") : ""}</div>
    <label class="search">${icon("search")}<input type="search" placeholder="Buscar por tema, fecha o archivo" aria-label="Buscar sesiones"></label>
    <div class="choices">${sessions
      .map(
        (
          r,
          k,
        ) => `<button data-action="session" data-k="${k}" aria-current="${r === report}">
      <span>${esc(r.name)}<small>${esc(Report.displayDate(r.date))} · ${esc(r.filename)}</small></span>
      ${r === report ? icon("check") : ""}</button>`,
      )
      .join("")}</div>
    <div class="footer"><button data-action="folder">${icon("folder-open")}Abrir carpeta</button><button data-action="files">${icon("files")}Abrir archivos</button></div>`,
  );
  modal.querySelector("input").oninput = (e) => {
    const term = Report.fold(e.target.value);
    $$(".choices button").forEach(
      (b) => (b.hidden = !Report.fold(b.textContent).includes(term)),
    );
    $(".choices .empty")?.remove();
    if (!$(".choices button:not([hidden])"))
      $(".choices").insertAdjacentHTML(
        "beforeend",
        empty("No se encontraron sesiones."),
      );
  };
}
function savedPicker() {
  let html = "";
  sessions.forEach((r, k) =>
    r.items.forEach((i) => {
      if (!stored.has(key(r, i))) return;
      html += `<button data-action="savedItem" data-id="${i.id}" data-k="${k}"><span>
      ${format(i.original)} → ${format(i.better)}
      <small>${esc(r.name)} · ${esc(Report.displayDate(r.date))}</small>
      </span>${icon("chevron-right")}</button>`;
    }),
  );
  popup(
    "Guardados",
    `<div class="choices">${html || empty("Usa el marcador de una corrección para guardarla aquí. Se muestran las correcciones guardadas de las sesiones abiertas.")}</div>`,
  );
}
function readingPicker() {
  popup(
    "Opciones de lectura",
    `<div class="between setting">Tamaño del texto
    <div class="inline">${tool("smaller", "minus", "Reducir texto", textSize <= 14 ? "disabled" : "")}${textSize} px${tool("larger", "plus", "Ampliar texto", textSize >= 24 ? "disabled" : "")}</div></div>
    <label class="between setting">Resaltar correcciones<input type="checkbox" ${highlighted ? "checked" : ""}></label>`,
  );
  modal.querySelector("input").onchange = (e) => {
    highlighted = e.target.checked;
    updateReading();
    updateDetail();
  };
}

async function loadReports(read, folder, refreshable = true, refresh = false) {
  try {
    const entries = await read();
    const parsed = entries
      .map((f) => Report.parse(f.text, f.name))
      .filter(Boolean);
    if (!parsed.length) {
      modal.close();
      notice(
        "No se encontraron informes con una transcripción. Abre la carpeta ai_speaking o selecciona los archivos .md desde Sesiones.",
      );
      return;
    }
    parsed.sort((a, b) =>
      b.filename
        .split("/")
        .pop()
        .localeCompare(a.filename.split("/").pop(), "es", { numeric: true }),
    );
    source = folder;
    reloadSource = refreshable
      ? () => loadReports(read, folder, true, true)
      : null;
    sessions = parsed;
    const next = refresh && parsed.find((r) => r.filename === report.filename);
    switchSession(next || parsed[0]);
    notice(
      entries.length === parsed.length
        ? ""
        : `Se han omitido ${entries.length - parsed.length} archivos sin una transcripción reconocible.`,
    );
    if (refresh) sessionPicker();
  } catch {
    modal.close();
    notice(
      "No se pudo leer la carpeta. Comprueba los permisos y vuelve a abrirla.",
    );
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
      folder =
        files[0]?.webkitRelativePath?.split("/")[0] || "Archivos seleccionados";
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
      ? "Ocultar todos los ejemplos"
      : "Mostrar todos los ejemplos";
  },
  true,
);
document.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, k, id, type } = btn.dataset;
  const r = sessions[k];
  switch (action) {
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
    case "tab":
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
      else renderList();
      break;
    }
    case "filter":
      activeFilter = activeFilter === type ? "" : type;
      $$(".legend button").forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.type === activeFilter),
      );
      if (tab === 1) renderList();
      else choose(filtered()[0].id, false, false);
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
render();

// Only the optional loopback server can open a folder automatically.
if (
  document.documentElement.dataset.local &&
  ["localhost", "127.0.0.1"].includes(location.hostname)
) {
  const local = async () => {
    const response = await fetch("/api/sessions", {
      headers: { "X-Habla": "reader" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error();
    return response.json();
  };
  local()
    .then((entries) => {
      if (sessions !== demo) return;
      if (entries.length) {
        let first = entries;
        loadReports(() => {
          const data = first;
          first = null;
          return data || local();
        }, "ai_speaking");
      } else
        notice(
          "No hay informes en ~/Documents/personal_vault/languages/ai_speaking. Se muestran ejemplos.",
        );
    })
    .catch(() =>
      notice(
        "No se ha podido leer la carpeta local. Comprueba los permisos o usa Abrir carpeta.",
      ),
    );
}
