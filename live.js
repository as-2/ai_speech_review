// Injected only by server.mjs. The offline build never opens a connection.
(() => {
  const version = JSON.parse(document.currentScript.dataset.version);
  const key = "habla:live-view";
  let changes;
  function connect() {
    changes = new EventSource("/api/updates");
    changes.onmessage = update;
    changes.onerror = () => {
      // EventSource retries interrupted streams. A failed initial connection
      // can close it permanently while the server is still restarting.
      if (!refreshing && changes.readyState === EventSource.CLOSED)
        setTimeout(connect, 1500);
    };
  }
  let refreshing = false;
  function saveView() {
    // Never put report text, file contents or directory handles into storage.
    const state = {
      language,
      demo: sessions === demo,
      filename: report.filename,
      tab,
      selected,
      activeFilter,
      highlighted,
      y: scrollY,
      index: activeIndex,
      open: $$("details").map((el) => el.open),
      checked: $$(".speak input").map((el) => el.checked),
      sheet: sheet.open,
    };
    try {
      sessionStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }

  function restoreView() {
    let state;
    try {
      state = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch {
      return;
    }
    if (
      !state ||
      state.language !== language ||
      state.demo !== (sessions === demo)
    )
      return;
    const previous = sessions.find((r) => r.filename === state.filename);
    if (!previous) return;
    report = libraries[language].report = previous;
    tab = state.tab;
    activeFilter = report.items.some((i) => i.type === state.activeFilter)
      ? state.activeFilter
      : "";
    selected =
      filtered().find((i) => i.id === state.selected)?.id ?? filtered()[0]?.id;
    highlighted = state.highlighted;
    render();
    $$("details").forEach((el, i) => (el.open = !!state.open[i]));
    $$(".speak input").forEach((el, i) => (el.checked = !!state.checked[i]));
    if (state.sheet && mobile.matches && tab === 0 && selected)
      choose(selected, false);
    document.fonts.ready.then(() => {
      scrollTo(0, state.y);
      landingY = scrollY;
      if (destinations[state.index]) setLocation(state.index);
    });
  }

  // Keep listening even if an unfinished app.js edit has a syntax error.
  let ready = false;
  try {
    readerReady.then(restoreView);
    ready = true;
  } catch {
    // A missing or uninitialized reader can recover on the next save.
  }
  function update({ data }) {
    const next = JSON.parse(data);
    if (refreshing) return;
    if (next.page !== version.page) {
      refreshing = true;
      changes.close();
      if (ready) saveView();
      location.reload();
    } else if (next.css !== version.css) {
      version.css = next.css;
      document.querySelector("link[data-pending]")?.remove();
      const old = document.querySelector(
        'link[rel="stylesheet"][href^="style.css"]',
      );
      const fresh = old.cloneNode();
      fresh.dataset.pending = "true";
      fresh.href = "style.css?v=" + next.css;
      fresh.onload = () => {
        if (!fresh.isConnected) return;
        delete fresh.dataset.pending;
        old.remove();
      };
      fresh.onerror = () => fresh.remove();
      old.after(fresh);
    }
  }
  connect();
})();
