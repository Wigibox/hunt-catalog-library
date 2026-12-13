(() => {
  const TOPIC = "hunt-catalog-hides-m17Jw9Ibzfmyz4GHvixVv7W";
  const NTFY = "https://ntfy.sh/" + TOPIC;
  const LOCAL_KEY = "hunt-mark-events-v1";
  const catalog = document.body.dataset.catalog || "";
  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const partsOf = (meta) => meta.split("·").map((p) => p.trim()).filter(Boolean);

  function parseDuration(meta) {
    let m = meta.match(/\b(\d+):(\d{2}):(\d{2})\b/);
    if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
    m = meta.match(/\b(\d+):(\d{2})\b/);
    if (m) return +m[1] * 60 + +m[2];
    m = meta.match(/\b(\d+(?:\.\d+)?)\s*min\b/i);
    if (m) return Math.round(parseFloat(m[1]) * 60);
    m = meta.match(/\b(\d+(?:\.\d+)?)\s*sec\b/i);
    if (m) return Math.round(parseFloat(m[1]));
    return null;
  }

  const MONTHS = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  function parseDate(meta) {
    let m = meta.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (m) return { y: +m[1], t: Date.UTC(+m[1], +m[2] - 1, +m[3]) };
    m = meta.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})\b/);
    if (m) {
      const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
      if (mo) return { y: +m[3], t: Date.UTC(+m[3], mo - 1, +m[1]) };
    }
    return null;
  }

  function parsePop(meta) {
    let m = meta.match(/bookmarks\s+(\d+)/i);
    if (m) return { kind: "bookmarks", n: +m[1] };
    m = meta.match(/([\d.]+)\s*([KMB])?\s*views/i);
    if (m) {
      const mul = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] || "").toUpperCase()] || 1;
      return { kind: "views", n: Math.round(parseFloat(m[1]) * mul) };
    }
    return null;
  }

  const HOSTS = ["ONLYFANS","FANSLY","PATREON","XVideos","joi.moe","xHamster","Pornhub","RedTube","Eporner","ManyVids","Pawchive","OnlyHaven","FileDitch","Fansly archive"];
  function findHost(meta, parts) {
    const low = meta.toLowerCase();
    if (low.includes("archived page")) return "Archived page";
    for (const h of HOSTS) {
      if (low.includes(h.toLowerCase())) {
        if (h === "ONLYFANS") return "OnlyFans";
        if (h === "FANSLY") return "Fansly";
        if (h === "PATREON") return "Patreon";
        return h;
      }
    }
    if (parts.includes("X")) return "X";
    return "";
  }

  function findCreator(meta, parts, host) {
    if (/bookmarks\s+\d+/i.test(meta) && parts.length) return parts[0];
    if (/^joi-/.test(catalog)) {
      const last = parts[parts.length - 1] || "";
      if (last && !/^\d/.test(last) && !/views/i.test(last) && last.toLowerCase() !== (host || "").toLowerCase() && !/archive/i.test(last)) return last;
    }
    if (/^Circle:/i.test(parts[0] || "")) return parts[0].replace(/^Circle:\s*/i, "");
    return "";
  }

  function mediaOf(meta) {
    const low = meta.toLowerCase();
    if (low.includes("archived page")) return "archived";
    if (low.includes("audio")) return "audio";
    if (/\bvideo\b/.test(low)) return "video";
    if (catalog === "fansly-audio" || catalog === "dudetlewd-patreon") return "audio";
    if (catalog === "fansly-vtuber" || catalog === "fansly-asmr") return "video";
    return "";
  }

  function durationBucket(sec) {
    if (sec == null) return "unknown";
    if (sec < 600) return "under-10";
    if (sec < 1800) return "10-30";
    if (sec < 3600) return "30-60";
    if (sec < 7200) return "60-120";
    return "over-120";
  }

  const articles = [...document.querySelectorAll("article")].filter((a) => a.querySelector("a.entry"));
  articles.forEach((article, index) => {
    const link = article.querySelector("a.entry");
    const section = article.closest("section");
    const heading = section ? section.querySelector("h2") : null;
    const sectionName = heading ? text(heading).replace(/^\d+\s*/, "") : "";
    const meta = text(article.querySelector("p.meta"));
    const title = text(article.querySelector("h3"));
    const cap = text(article.querySelector("p.cap"));
    const notes = text(article.querySelector(".notes"));
    const parts = partsOf(meta);
    const host = findHost(meta, parts);
    const date = parseDate(meta);
    const pop = parsePop(meta);
    article._order = index;
    article._parent = article.parentNode;
    article._url = link.getAttribute("href") || "";
    article._title = title;
    article._section = sectionName;
    article._year = date ? String(date.y) : "unknown";
    article._time = date ? date.t : null;
    article._duration = parseDuration(meta);
    article._bucket = durationBucket(article._duration);
    article._pop = pop ? pop.n : null;
    article._popKind = pop ? pop.kind : "";
    article._host = host;
    article._creator = findCreator(meta, parts, host);
    article._media = mediaOf(meta);
    article._fac = /^fac\b/i.test(sectionName) ? "fac" : "rest";
    article._archived = /archived page/i.test(meta) ? "archived" : "video";
    article._search = [title, meta, cap, notes, sectionName].join(" ").toLowerCase();
    if (!article.querySelector(".mark-btns")) {
      const box = document.createElement("div");
      box.className = "mark-btns";
      box.innerHTML = '<button type="button" class="fav-btn" aria-label="Favorite" title="Favorite"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6 6.9 19.3l1-5.7-4.1-4 5.7-.8z"/></svg></button><button type="button" class="hide-btn">Hide</button>';
      article.appendChild(box);
    }
  });

  const state = {
    q: "",
    sections: new Set(),
    years: new Set(),
    creators: new Set(),
    hosts: new Set(),
    media: "all",
    duration: "all",
    pop: "all",
    fac: "all",
    archived: "all",
    visibility: "visible",
    sort: "catalog"
  };

  let events = [];
  let hidden = new Map();
  let favorites = new Map();
  const keyOf = (cat, url) => cat + "\n" + url;

  function loadLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); }
    catch { return []; }
  }
  function saveLocal(list) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(-4000)));
  }

  function applyEvents(list) {
    const ordered = list.slice().sort((a, b) => (a.at || 0) - (b.at || 0));
    const hid = new Map();
    const fav = new Map();
    for (const ev of ordered) {
      if (!ev || !ev.url || !ev.catalog) continue;
      const k = keyOf(ev.catalog, ev.url);
      if (ev.action === "hide") { hid.set(k, ev); fav.delete(k); }
      else if (ev.action === "restore") hid.delete(k);
      else if (ev.action === "favorite") { fav.set(k, ev); hid.delete(k); }
      else if (ev.action === "unfavorite") fav.delete(k);
    }
    hidden = hid;
    favorites = fav;
  }

  const isHidden = (article) => hidden.has(keyOf(catalog, article._url));
  const isFav = (article) => favorites.has(keyOf(catalog, article._url));
  const unique = (values) => [...new Set(values.filter(Boolean))];

  function chipRow(label, values, selected, onToggle) {
    if (!values.length) return null;
    const row = document.createElement("div");
    row.className = "filter-row";
    const name = document.createElement("span");
    name.className = "filter-label";
    name.textContent = label;
    row.appendChild(name);
    const chips = document.createElement("div");
    chips.className = "chips";
    values.forEach((value) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.value = value.id;
      b.textContent = value.label;
      chips.appendChild(b);
    });
    chips.addEventListener("click", (e) => {
      const b = e.target.closest("button.chip");
      if (!b) return;
      onToggle(b.dataset.value);
      paintChips();
      if (catalog !== "library") render();
    });
    row.appendChild(chips);
    row._selected = selected;
    return row;
  }

  function paintChips() {
    document.querySelectorAll(".filter-row").forEach((row) => {
      const selected = row._selected();
      row.querySelectorAll(".chip").forEach((chip) => {
        const on = selected.has(chip.dataset.value);
        chip.classList.toggle("on", on);
        chip.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  }

  function selectControl(label, options, get, set) {
    const wrap = document.createElement("label");
    wrap.className = "filter-select";
    const span = document.createElement("span");
    span.textContent = label;
    const sel = document.createElement("select");
    options.forEach(([id, textLabel]) => {
      const o = document.createElement("option");
      o.value = id;
      o.textContent = textLabel;
      sel.appendChild(o);
    });
    sel.value = get();
    sel.addEventListener("change", () => { set(sel.value); render(); });
    wrap.appendChild(span);
    wrap.appendChild(sel);
    wrap._sync = () => { sel.value = get(); };
    return wrap;
  }

  function buildCatalogFilters() {
    const mount = document.createElement("section");
    mount.className = "filters";
    mount.id = "filters";
    mount.innerHTML = '<div class="filters-head"><div><p class="filters-kicker">Filters</p><h2>Narrow this catalog</h2></div><p class="filter-count" id="filter-count"></p></div><div class="filter-search"><input id="filter-q" type="search" placeholder="Search title, caption, creator, host" autocomplete="off"><button type="button" id="filter-reset">Reset</button></div><div class="filter-selects" id="filter-selects"></div><div id="filter-chips"></div><p class="filter-status" id="filter-status" hidden></p>';
    const shortcuts = document.querySelector("nav.shortcuts");
    if (shortcuts) shortcuts.after(mount);
    else document.querySelector("main").prepend(mount);

    const q = mount.querySelector("#filter-q");
    q.addEventListener("input", () => { state.q = q.value.trim().toLowerCase(); render(); });
    mount.querySelector("#filter-reset").addEventListener("click", () => {
      state.q = "";
      q.value = "";
      state.sections.clear();
      state.years.clear();
      state.creators.clear();
      state.hosts.clear();
      state.media = "all";
      state.duration = "all";
      state.pop = "all";
      state.fac = "all";
      state.archived = "all";
      state.visibility = "visible";
      state.sort = "catalog";
      mount.querySelectorAll(".filter-select").forEach((w) => { if (w._sync) w._sync(); });
      paintChips();
      render();
    });

    const selects = mount.querySelector("#filter-selects");
    selects.appendChild(selectControl("Sort", [
      ["catalog", "Catalog order"],
      ["newest", "Newest first"],
      ["oldest", "Oldest first"],
      ["popular", "Most popular"],
      ["longest", "Longest first"],
      ["shortest", "Shortest first"],
      ["title", "Title A–Z"]
    ], () => state.sort, (v) => { state.sort = v; }));
    selects.appendChild(selectControl("Show", [
      ["visible", "Visible only"],
      ["favorites", "Favorites only"],
      ["hidden", "Hidden only"],
      ["all", "Visible and hidden"]
    ], () => state.visibility, (v) => { state.visibility = v; }));

    const chips = mount.querySelector("#filter-chips");
    const sections = unique(articles.map((a) => a._section)).map((s) => ({ id: s, label: s }));
    if (sections.length > 1) {
      const row = chipRow("Section", sections, () => state.sections, (v) => {
        if (state.sections.has(v)) state.sections.delete(v); else state.sections.add(v);
      });
      if (row) chips.appendChild(row);
    }

    const years = unique(articles.map((a) => a._year)).sort((a, b) => {
      if (a === "unknown") return 1;
      if (b === "unknown") return -1;
      return b.localeCompare(a);
    }).map((y) => ({ id: y, label: y === "unknown" ? "Unknown year" : y }));
    if (years.length > 1) {
      chips.appendChild(chipRow("Year", years, () => state.years, (v) => {
        if (state.years.has(v)) state.years.delete(v); else state.years.add(v);
      }));
    }

    const hosts = unique(articles.map((a) => a._host)).sort().map((h) => ({ id: h, label: h }));
    if (hosts.length > 1) {
      chips.appendChild(chipRow("Host", hosts, () => state.hosts, (v) => {
        if (state.hosts.has(v)) state.hosts.delete(v); else state.hosts.add(v);
      }));
    }

    const creators = unique(articles.map((a) => a._creator)).sort((a, b) => a.localeCompare(b));
    if (creators.length > 1 && creators.length <= 36) {
      chips.appendChild(chipRow("Creator", creators.map((c) => ({ id: c, label: c })), () => state.creators, (v) => {
        if (state.creators.has(v)) state.creators.delete(v); else state.creators.add(v);
      }));
    } else if (creators.length > 36) {
      const wrap = document.createElement("label");
      wrap.className = "filter-select";
      const span = document.createElement("span");
      span.textContent = "Creator";
      const sel = document.createElement("select");
      const any = document.createElement("option");
      any.value = "";
      any.textContent = "All creators";
      sel.appendChild(any);
      creators.forEach((c) => {
        const o = document.createElement("option");
        o.value = c;
        o.textContent = c;
        sel.appendChild(o);
      });
      sel.addEventListener("change", () => {
        state.creators.clear();
        if (sel.value) state.creators.add(sel.value);
        render();
      });
      wrap.appendChild(span);
      wrap.appendChild(sel);
      wrap._sync = () => { sel.value = [...state.creators][0] || ""; };
      selects.appendChild(wrap);
    }

    const mediaVals = unique(articles.map((a) => a._media));
    if (mediaVals.includes("audio") && mediaVals.includes("video")) {
      selects.appendChild(selectControl("Media", [
        ["all", "Audio and video"],
        ["audio", "Audio"],
        ["video", "Video"]
      ], () => state.media, (v) => { state.media = v; }));
    }

    if (articles.some((a) => a._duration != null)) {
      selects.appendChild(selectControl("Duration", [
        ["all", "Any length"],
        ["under-10", "Under 10 min"],
        ["10-30", "10–30 min"],
        ["30-60", "30–60 min"],
        ["60-120", "1–2 hours"],
        ["over-120", "Over 2 hours"],
        ["unknown", "Unknown length"]
      ], () => state.duration, (v) => { state.duration = v; }));
    }

    const popKind = (articles.find((a) => a._popKind) || {})._popKind;
    if (popKind) {
      const steps = popKind === "views"
        ? [["all", "Any views"], ["1000", "1K+ views"], ["10000", "10K+ views"], ["50000", "50K+ views"], ["100000", "100K+ views"]]
        : [["all", "Any bookmarks"], ["1", "1+ bookmarks"], ["5", "5+ bookmarks"], ["10", "10+ bookmarks"], ["25", "25+ bookmarks"], ["50", "50+ bookmarks"], ["100", "100+ bookmarks"]];
      selects.appendChild(selectControl(popKind === "views" ? "Views" : "Bookmarks", steps, () => state.pop, (v) => { state.pop = v; }));
    }

    const facs = unique(articles.map((a) => a._fac));
    if (facs.includes("fac") && facs.includes("rest")) {
      selects.appendChild(selectControl("Fac", [
        ["all", "Fac and the rest"],
        ["fac", "Fac sections only"],
        ["rest", "Outside Fac sections"]
      ], () => state.fac, (v) => { state.fac = v; }));
    }

    if (articles.some((a) => a._archived === "archived") && articles.some((a) => a._archived !== "archived")) {
      selects.appendChild(selectControl("Availability", [
        ["all", "Videos and archived pages"],
        ["video", "Confirmed videos"],
        ["archived", "Archived pages"]
      ], () => state.archived, (v) => { state.archived = v; }));
    }

    const nav = document.querySelector("header nav");
    if (nav && !nav.querySelector('a[href="#filters"]')) {
      const a = document.createElement("a");
      a.href = "#filters";
      a.textContent = "Filters";
      nav.prepend(a);
    }
  }

  function matches(article) {
    const hiddenNow = isHidden(article);
    const favNow = isFav(article);
    if (state.visibility === "visible" && hiddenNow) return false;
    if (state.visibility === "hidden" && !hiddenNow) return false;
    if (state.visibility === "favorites" && !favNow) return false;
    if (state.q && !article._search.includes(state.q)) return false;
    if (state.sections.size && !state.sections.has(article._section)) return false;
    if (state.years.size && !state.years.has(article._year)) return false;
    if (state.hosts.size && !state.hosts.has(article._host)) return false;
    if (state.creators.size && !state.creators.has(article._creator)) return false;
    if (state.media !== "all" && article._media !== state.media) return false;
    if (state.duration !== "all" && article._bucket !== state.duration) return false;
    if (state.pop !== "all" && !(article._pop != null && article._pop >= +state.pop)) return false;
    if (state.fac !== "all" && article._fac !== state.fac) return false;
    if (state.archived !== "all" && article._archived !== state.archived) return false;
    return true;
  }

  function compare(a, b) {
    if (state.sort === "title") return a._title.localeCompare(b._title);
    if (state.sort === "newest") return (b._time ?? -Infinity) - (a._time ?? -Infinity) || a._order - b._order;
    if (state.sort === "oldest") return (a._time ?? Infinity) - (b._time ?? Infinity) || a._order - b._order;
    if (state.sort === "popular") return (b._pop ?? -1) - (a._pop ?? -1) || a._order - b._order;
    if (state.sort === "longest") return (b._duration ?? -1) - (a._duration ?? -1) || a._order - b._order;
    if (state.sort === "shortest") return (a._duration ?? Infinity) - (b._duration ?? Infinity) || a._order - b._order;
    return a._order - b._order;
  }

  let resultsBox = null;
  function ensureResults() {
    if (resultsBox) return resultsBox;
    resultsBox = document.createElement("section");
    resultsBox.id = "filter-results";
    resultsBox.className = "filter-results";
    resultsBox.hidden = true;
    document.getElementById("filters").after(resultsBox);
    return resultsBox;
  }

  function restoreCatalogOrder() {
    articles.slice().sort((a, b) => a._order - b._order).forEach((a) => a._parent.appendChild(a));
    document.querySelectorAll("main > section").forEach((s) => {
      if (s.id !== "filters" && s.id !== "filter-results") s.hidden = false;
    });
    if (resultsBox) resultsBox.hidden = true;
  }

  function render() {
    if (!articles.length) return;
    const visible = articles.filter(matches);
    const shown = new Set(visible);
    articles.forEach((a) => {
      a.hidden = !shown.has(a);
      const hiddenNow = isHidden(a);
      const favNow = isFav(a);
      a.classList.toggle("is-hidden", hiddenNow);
      a.classList.toggle("is-fav", favNow);
      const hideBtn = a.querySelector(".hide-btn");
      const favBtn = a.querySelector(".fav-btn");
      if (hideBtn) hideBtn.textContent = hiddenNow ? "Restore" : "Hide";
      if (favBtn) {
        favBtn.classList.toggle("on", favNow);
        favBtn.setAttribute("aria-pressed", favNow ? "true" : "false");
        favBtn.setAttribute("aria-label", favNow ? "Remove favorite" : "Favorite");
        favBtn.title = favNow ? "Remove favorite" : "Favorite";
      }
    });

    if (state.sort === "catalog") {
      restoreCatalogOrder();
      document.querySelectorAll("main > section").forEach((section) => {
        if (section.id === "filters" || section.id === "filter-results") return;
        section.hidden = ![...section.querySelectorAll("article")].some((a) => !a.hidden);
      });
    } else {
      const box = ensureResults();
      box.hidden = false;
      document.querySelectorAll("main > section").forEach((s) => {
        if (s.id !== "filters" && s.id !== "filter-results") s.hidden = true;
      });
      visible.slice().sort(compare).forEach((a) => box.appendChild(a));
    }

    const count = document.getElementById("filter-count");
    if (count) {
      const hiddenCount = articles.filter(isHidden).length;
      const favCount = articles.filter(isFav).length;
      count.textContent = visible.length + " shown · " + articles.length + " in catalog · " + favCount + " favorites · " + hiddenCount + " hidden";
    }
  }

  function setStatus(message) {
    const el = document.getElementById("filter-status");
    if (!el) return;
    el.hidden = !message;
    el.textContent = message || "";
  }

  async function publish(ev) {
    const res = await fetch(NTFY, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(ev)
    });
    if (!res.ok) throw new Error("save failed");
  }

  async function mark(article, kind) {
    let action;
    if (kind === "hide") action = isHidden(article) ? "restore" : "hide";
    else action = isFav(article) ? "unfavorite" : "favorite";
    const ev = { action, catalog, url: article._url, title: article._title, at: Date.now() };
    const local = loadLocal();
    local.push(ev);
    saveLocal(local);
    events.push(ev);
    applyEvents(events);
    render();
    try {
      await publish(ev);
      ev.synced = true;
      saveLocal(local);
      const labels = {
        hide: "Hidden. Saved so the catalog list can drop it.",
        restore: "Restored. Saved so the catalog list can show it again.",
        favorite: "Favorited. Saved as a target for the next hunt.",
        unfavorite: "Favorite removed."
      };
      setStatus(labels[action]);
    } catch (err) {
      setStatus("Saved in this browser only. The shared list did not accept the change.");
    }
  }

  document.addEventListener("click", (e) => {
    const hideBtn = e.target.closest(".hide-btn");
    const favBtn = e.target.closest(".fav-btn");
    if (!hideBtn && !favBtn) return;
    e.preventDefault();
    const article = (hideBtn || favBtn).closest("article");
    if (!article) return;
    mark(article, hideBtn ? "hide" : "fav");
  });

  async function loadShared() {
    const collected = [];
    async function readList(path, fallbackAction) {
      try {
        const res = await fetch(path, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        (data.items || []).forEach((item) => collected.push({ ...item, action: item.action || fallbackAction, at: item.at || 0 }));
      } catch {}
    }
    await readList("hidden.json", "hide");
    await readList("favorites.json", "favorite");
    try {
      const res = await fetch(NTFY + "/json?poll=1&since=all", { cache: "no-store" });
      if (res.ok) {
        const body = await res.text();
        body.split("\n").filter(Boolean).forEach((line) => {
          try {
            const msg = JSON.parse(line);
            const ev = JSON.parse(msg.message);
            if (ev && ev.url) collected.push(ev);
          } catch {}
        });
      }
    } catch {}
    loadLocal().forEach((ev) => collected.push(ev));
    events = collected;
    applyEvents(events);
  }

  function buildLibraryFilters() {
    const shelf = document.querySelector(".shelf");
    if (!shelf) return;
    const cards = [...shelf.querySelectorAll("a.volume")];
    const mount = document.createElement("section");
    mount.className = "filters";
    mount.id = "filters";
    mount.innerHTML = '<div class="filters-head"><div><p class="filters-kicker">Filters</p><h2>Find a catalog</h2></div><p class="filter-count" id="filter-count"></p></div><div class="filter-search"><input id="filter-q" type="search" placeholder="Search catalog name" autocomplete="off"><button type="button" id="filter-reset">Reset</button></div><div id="filter-chips"></div>';
    shelf.before(mount);
    const groups = unique(cards.map((c) => text(c.querySelector("h2"))));
    const selected = new Set();
    const row = chipRow("Collection", groups.map((g) => ({ id: g, label: g })), () => selected, (v) => {
      if (selected.has(v)) selected.delete(v); else selected.add(v);
    });
    if (row) mount.querySelector("#filter-chips").appendChild(row);
    let q = "";
    const input = mount.querySelector("#filter-q");
    function apply() {
      let shown = 0;
      cards.forEach((card) => {
        const hay = text(card).toLowerCase();
        const group = text(card.querySelector("h2"));
        const ok = (!q || hay.includes(q)) && (!selected.size || selected.has(group));
        card.hidden = !ok;
        if (ok) shown += 1;
      });
      mount.querySelector("#filter-count").textContent = shown + " of " + cards.length + " catalogs";
      paintChips();
    }
    input.addEventListener("input", () => { q = input.value.trim().toLowerCase(); apply(); });
    mount.querySelector("#filter-reset").addEventListener("click", () => {
      q = "";
      input.value = "";
      selected.clear();
      apply();
    });
    mount.addEventListener("click", (e) => { if (e.target.closest(".chip")) apply(); });
    apply();
  }

  async function start() {
    if (catalog === "library") {
      buildLibraryFilters();
      return;
    }
    if (!articles.length) return;
    buildCatalogFilters();
    await loadShared();
    const local = loadLocal();
    for (const ev of local) {
      if (ev.synced) continue;
      try { await publish(ev); ev.synced = true; } catch {}
    }
    saveLocal(local);
    paintChips();
    render();
  }

  start();
})();
