(() => {
  const catalog = document.body.dataset.catalog || "";
  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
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

  if (catalog === "library") return buildLibraryFilters();

  const $ = (selector, root = document) => root.querySelector(selector);
  const many = (selector, root = document) => [...root.querySelectorAll(selector)];
  const number = n => n.toLocaleString("en-US");
  const quantity = n => number(n) + (n === 1 ? " entry" : " entries");
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const star = icon("M12 2.2l3 6.2 6.9 1-5 4.8 1.2 6.9-6.1-3.3-6.1 3.3 1.2-6.9-5-4.8 6.9-1Z");
  const eye = icon("M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z");
  const crossed = icon("M3 3l18 18M9 4.6Q16 2 22 12q-1 2-3 4M6 6Q3 9 2 12q6 10 15 6M10 10a3 3 0 0 0 4 4");

  function seconds(field) {
    const value = field.replace(/^duration\s+/i, "");
    if (/^\d+(?::\d\d){1,2}$/.test(value)) {
      return value.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
    }
    const short = value.match(/^(\d+(?:\.\d+)?)\s*(min|sec)$/i);
    return short ? Number(short[1]) * (short[2] === "min" ? 60 : 1) : null;
  }

  const bands = ["Under 10 min", "10–30 min", "30–60 min", "1–2 hours", "2 hours or more", "Unknown length"];
  function metadata(node) {
    const fields = text($(".meta", node)).split(/\s*·\s*/);
    const duration = fields.map(seconds).find(v => v != null) ?? null;
    const band = duration == null ? 5 : [600, 1800, 3600, 7200, Infinity].findIndex(n => duration < n);
    const date = fields.find(f => /^\d{4}-\d\d-\d\d\b|^\d{1,2} [A-Za-z]+ \d{4}$/.test(f));
    const time = date ? Date.parse(date.split(" Asia/")[0].replace(/^(\d{4}-\d\d-\d\d) /, "$1T") + (date.includes(" Asia/") ? "+08:00" : "")) : null;
    const year = date?.match(/\b\d{4}\b/)?.[0] || "Unknown year";
    let host, creator, media, availability, popularity = null;
    if (catalog.startsWith("fansly-")) {
      [creator, host] = fields;
      host = {ONLYFANS: "OnlyFans", FANSLY: "Fansly", PATREON: "Patreon"}[host] || host;
      const bookmarks = fields.find(f => /^bookmarks \d+$/.test(f));
      if (bookmarks) popularity = Number(bookmarks.split(" ")[1]);
    } else if (catalog.startsWith("joi-")) {
      const views = fields[0].match(/^([\d.]+)\s*([KMB]?) views$/i);
      if (views) popularity = Math.round(+views[1] * ({"": 1, K: 1e3, M: 1e6, B: 1e9})[views[2].toUpperCase()]);
      host = fields[views ? 1 : 0];
      creator = fields.slice(views ? 3 : 2).find(f => seconds(f) == null) || "Unknown creator";
    } else if (catalog === "dudetlewd") {
      media = /^audio\b/i.test(fields[2]) ? "Audio" : "Video";
      host = fields[3];
    } else if (catalog === "obokozu") {
      const archived = /^Archived page/.test(fields.at(-1));
      host = fields.at(archived ? -2 : -1);
      availability = archived ? "Archived pages" : "Confirmed videos";
    } else if (catalog === "vavi-cat") host = fields[3];
    else if (catalog === "sss-ss") creator = fields[0].replace(/^Circle:\s*/, "");
    return {duration, length: bands[band], time, year, creator, host, media, availability, popularity};
  }

  const groups = many("main > section").map(section => {
    const heading = $("h2", section);
    const jump = $(`.jump[href="#${heading.id}"]`);
    const name = text($("strong", jump));
    const items = many("article", section).map(node => {
      const title = text($("h3", node));
      const item = {
        id: node.dataset.entryId, node, title, url: $("a.entry", node).getAttribute("href"),
        section: name, fac: /^Fac\b/.test(name) ? "Fac sections" : "Outside Fac",
        search: [title, text($(".meta",node)), text($(".cap",node)), text($(".notes",node)), name].join(" ").toLowerCase(),
        ...metadata(node)
      };
      const bar = document.createElement("div");
      bar.className = "mark-btns";
      bar.innerHTML = `<span class="hidden-label" hidden>Hidden</span>
        <button class="fav-btn" aria-pressed="false">${star}<span hidden>Restore and favorite</span></button>
        <button class="hide-btn">${crossed}<span>Hide</span></button>`;
      bar.prepend($(".rank", node));
      node.prepend(bar);
      item.fav = $(".fav-btn", bar);
      item.hide = $(".hide-btn", bar);
      item.fav.onclick = () => marks.change(item, marks.value(item.id) === "favorite" ? "unfavorite" : "favorite", item.fav);
      item.hide.onclick = () => marks.change(item, marks.value(item.id) === "hide" ? "restore" : "hide", item.hide);
      return item;
    });
    return {items, section, heading, jump, count: $(".section-head span", section), jumpCount: $("p", jump).firstChild};
  });
  const entries = groups.flatMap(g => g.items);
  const marks = createMarks(catalog, entries, render);
  function paintMark(item) {
    const value = marks.value(item.id);
    if (item.painted && item.value === value) return;
    item.painted = true;
    item.value = value;
    const hidden = value === "hide", favorite = value === "favorite";
    const {fav, hide, title} = item;
    $(".hidden-label", item.node).hidden = !hidden;
    fav.lastChild.hidden = !hidden;
    fav.setAttribute("aria-pressed", favorite);
    fav.setAttribute("aria-label", (hidden ? "Restore and favorite " : favorite ? "Remove favorite " : "Favorite ") + title);
    const label = hidden ? "Restore" : favorite ? "Hide and remove favorite" : "Hide";
    hide.innerHTML = (hidden ? eye : crossed) + "<span>" + label + "</span>";
    hide.setAttribute("aria-label", label + " " + title);
  }

  // A facet can match several values (e.g. a post with 12 bookmarks meets 1+, 5+, 10+).
  const facets = [];
  function facet(key, label, values = unique(entries.map(e => e[key])), thresholds = false) {
    if (values.length < (thresholds ? 1 : 2)) return;
    facets.push({key, label, values, thresholds});
  }
  const sortedValues = key => unique(entries.map(e => e[key])).sort((a,b) => a.localeCompare(b));
  facet("media", "Media");
  facet("availability", "Availability");
  facet("section", "Section");
  facet("fac", "Fac");
  facet("year", "Year", unique(entries.map(e => e.year)).sort((a,b) => (parseInt(b) || 0) - (parseInt(a) || 0)));
  facet("creator", catalog === "sss-ss" ? "Circle" : "Creator", sortedValues("creator"));
  facet("host", catalog === "obokozu" ? "Source" : "Host", sortedValues("host"));
  facet("length", "Duration", bands.filter(v => entries.some(e => e.length === v)));
  const views = catalog.startsWith("joi-");
  const measure = views ? "views" : "bookmarks";
  const thresholds = (views ? [1000,10000,50000,100000] : [1,5,10,25,50,100])
    .filter(n => entries.some(e => e.popularity >= n) && entries.some(e => e.popularity == null || e.popularity < n))
    .filter((n, i, list) => !i || entries.some(e => e.popularity >= list[i-1] && e.popularity < n));
  facet("popularity", views ? "Minimum views" : "Item bookmarks", thresholds, true);
  const optionLabel = (group, value) => group.thresholds ?
    (value >= 1000 ? value / 1000 + "K" : value) + "+ " + measure : value;
  const sorts = {catalog: ["Catalog order"]};
  const sortable = key => groups.some(g => new Set(g.items.map(e => e[key]).filter(n => n != null)).size > 1);
  if (sortable("time")) {
    sorts.newest = ["Newest first", "time", -1];
    sorts.oldest = ["Oldest first", "time", 1];
  }
  if (sortable("duration")) {
    sorts.longest = ["Longest first", "duration", -1];
    sorts.shortest = ["Shortest first", "duration", 1];
  }
  if (sortable("popularity")) sorts.popular = ["Most " + measure, "popularity", -1];
  if (sortable("title")) sorts.title = ["Title A–Z", "title"];

  let sort = "catalog", view = "visible", query = "";
  const emptyFilters = () => Object.fromEntries(facets.map(f => [f.key, new Set()]));
  let filters = emptyFilters(), draft, opener, origin;
  function sortBy(next) {
    if (next === sort) return;
    sort = next;
    const [,key,direction] = sorts[sort];
    for (const group of groups) {
      // Always start with source order, including for ties and unknown values.
      const ordered = group.items.slice();
      if (key) ordered.sort((a,b) => {
        if (a[key] == null || b[key] == null) return Number(a[key] == null) - Number(b[key] == null);
        return key === "title" ? a.title.localeCompare(b.title) : direction * (a[key] - b[key]);
      });
      group.section.append(...ordered.map(e => e.node));
    }
  }
  function inView(item) {
    const value = marks.value(item.id);
    if (view === "visible") return value !== "hide";
    if (view === "hidden") return value === "hide";
    if (view === "favorites") return value === "favorite";
    return true;
  }
  function accepts(entry, group, value) {
    return group.thresholds ? entry.popularity != null && entry.popularity >= value : entry[group.key] === value;
  }
  function matches(entry, choices, skip) {
    return facets.every(group => {
      const set = choices[group.key];
      if (!set.size || group === skip) return true;
      for (const value of set) if (accepts(entry, group, value)) return true;
      return false;
    });
  }

  const sliders = icon("M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z");
  const trigger = `<button class="open-filters" aria-expanded="false" aria-controls="choices">${sliders}Filters<span></span></button>`;
  const searchBox = `<label class="catalog-search">${icon("M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z")}
    <input type="search" aria-label="Search this catalog" placeholder="Search this catalog…" autocomplete="off"></label>`;
  const sortBox = `<label class="catalog-sort"><select aria-label="Sort within sections" title="Sort within sections">
    <option value="catalog">Catalog order</option><optgroup label="Within sections"></optgroup></select>${icon("m6 9 6 6 6-6")}</label>`;
  const canSort = Object.keys(sorts).length > 1;
  const strip = document.createElement("div");
  strip.id = "filters";
  strip.innerHTML = `
    <div class="strip">
      ${searchBox}
      <div class="views" role="group" aria-label="Show entries">
        <button data-view="visible">Visible</button>
        <button data-view="favorites">${star} Favorites <span></span></button>
        <button data-view="hidden">Hidden <span></span></button>
        <button data-view="all">All</button>
      </div>
      ${trigger}${canSort ? sortBox : ""}
    </div>
    <div class="criteria" hidden><span id="filter-count"></span><div></div><button>Clear filters</button></div>
    <p class="guide" hidden>Stars guide the next hunt.</p>
    <div class="sr-only" role="status"></div>
    <dialog id="choices" aria-label="Filters">
      <div class="sheet-head"><h2>Filters</h2><button>Cancel</button></div>
      <div class="sheet-body">
        <div class="mobile-options">${searchBox}${canSort ? sortBox : ""}</div>
        <div class="facets"></div>
      </div>
      <div class="sheet-actions"><button class="clear">Clear filters</button><button class="cancel">Cancel</button><button class="apply"></button></div>
    </dialog>
    <div class="empty" tabindex="-1" hidden><h2></h2><button></button></div>`;
  $(".cover").after(strip);
  $("header nav").insertAdjacentHTML("afterbegin", trigger);
  const editor = $("#choices");
  const search = $(".strip input");
  const mobile = matchMedia("(max-width: 760px)");
  const criteria = $(".criteria");
  const empty = $(".empty");
  const countSelected = choices => Object.values(choices).reduce((sum, set) => sum + set.size, 0);
  for (const select of many(".catalog-sort select")) {
    for (const [id, [label]] of Object.entries(sorts)) {
      if (id !== "catalog") $("optgroup", select).append(new Option(label, id));
    }
  }

  function buildFacet(group, column) {
    const details = document.createElement("details");
    details.dataset.group = group.key;
    details.innerHTML = `<summary>${group.label}<span></span>${icon("m6 9 6 6 6-6")}</summary><div class="options"></div>`;
    group.badge = $("summary span", details);
    const list = $(".options", details);
    if (group.key === "creator") {
      const input = document.createElement("input");
      input.type = "search";
      input.placeholder = group.label === "Circle" ? "Search circles" : "Search creators";
      input.setAttribute("aria-label", input.placeholder);
      input.oninput = () => {
        for (const [value, row] of group.rows) row.hidden = !value.toLowerCase().includes(input.value.trim().toLowerCase());
      };
      list.before(input);
    }
    group.rows = new Map();
    for (const value of group.values) {
      const row = document.createElement("label");
      row.innerHTML = '<input type="checkbox"><span></span><span class="n"></span>';
      $("span", row).textContent = optionLabel(group, value);
      row.firstChild.onchange = () => {
        const set = draft[group.key];
        if (row.firstChild.checked) set.add(value);
        else set.delete(value);
        preview();
      };
      group.rows.set(value, row);
      list.append(row);
    }
    column.append(details);
  }
  // Independent columns let the short groups stay reachable beside a long checklist.
  const columns = facets.length === 4 ? 2 : Math.min(3, facets.length);
  for (let i = 0; i < columns; i++) {
    const column = document.createElement("div");
    $(".facets").append(column);
    const start = Math.ceil(i * facets.length / columns);
    const end = Math.ceil((i + 1) * facets.length / columns);
    facets.slice(start, end).forEach(group => buildFacet(group, column));
  }
  if (!facets.length) strip.classList.add("search-only");

  function preview() {
    const q = (mobile.matches ? $("input", editor) : search).value.trim().toLowerCase();
    const base = entries.filter(e => inView(e) && e.search.includes(q));
    for (const group of facets) {
      const counts = new Map();
      const selected = draft[group.key];
      group.badge.textContent = selected.size || "";
      for (const e of base) {
        if (!matches(e, draft, group)) continue;
        if (group.thresholds) {
          for (const v of group.values) if (accepts(e, group, v)) counts.set(v, (counts.get(v) || 0) + 1);
        } else {
          const v = e[group.key];
          counts.set(v, (counts.get(v) || 0) + 1);
        }
      }
      for (const [value, row] of group.rows) {
        const n = counts.get(value) || 0;
        row.firstChild.checked = selected.has(value);
        row.firstChild.disabled = !n && !selected.has(value);
        if (row.lastChild.textContent !== number(n)) row.lastChild.textContent = number(n);
      }
    }
    const n = base.filter(e => matches(e,draft)).length;
    $(".apply").textContent = "Show " + quantity(n);
    $(".apply").disabled = !n;
  }
  let oldSearch;
  function closeEditor(cancel) {
    editor.close();
    many(".open-filters").forEach(b => b.setAttribute("aria-expanded", "false"));
    if (cancel) {
      search.value = oldSearch;
      opener.focus({preventScroll: true});
      window.scrollTo(0, origin);
    }
  }
  function openEditor(event) {
    if (editor.open) return closeEditor(true);
    opener = event.currentTarget;
    origin = window.scrollY;
    oldSearch = search.value;
    draft = Object.fromEntries(Object.entries(filters).map(([key,set]) => [key,new Set(set)]));
    many(".open-filters").forEach(b => b.setAttribute("aria-expanded", "true"));
    $("input", editor).value = search.value;
    if (canSort) $("select", editor).value = sort;
    for (const input of many(".facets input[type=search]")) {
      input.value = "";
      input.oninput();
    }
    preview();
    if (mobile.matches) editor.showModal();
    else {
      editor.show();
      strip.scrollIntoView();
    }
    $(".sheet-body").scrollTop = 0;
  }
  many(".open-filters").forEach(b => b.onclick = openEditor);
  $(".sheet-head button").onclick = $(".cancel").onclick = () => closeEditor(true);
  mobile.onchange = () => { if (editor.open) closeEditor(true); };
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && editor.open) {
      event.preventDefault();
      closeEditor(true);
    }
  });
  editor.oncancel = event => { event.preventDefault(); closeEditor(true); };
  $(".clear").onclick = () => {
    draft = emptyFilters();
    $("input", editor).value = "";
    if (!mobile.matches) search.value = "";
    preview();
  };
  $(".apply").onclick = () => {
    filters = draft;
    if (mobile.matches) {
      search.value = $("input", editor).value;
      if (canSort) sortBy($("select", editor).value);
    }
    query = search.value.trim().toLowerCase();
    closeEditor(false);
    render();
    const target = $("article:not([hidden])") || empty;
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView();
  };
  $("input", editor).oninput = preview;
  search.id = "filter-q";
  search.oninput = () => {
    if (editor.open) return preview();
    query = search.value.trim().toLowerCase();
    render();
  };
  if (canSort) $(".strip select").onchange = event => sortBy(event.target.value);
  many(".views button").forEach(b => b.onclick = () => {
    view = b.dataset.view;
    render();
  });

  function clearFilters() {
    if (editor.open) closeEditor(false);
    filters = emptyFilters();
    query = search.value = "";
    render();
    search.focus();
  }
  $(".criteria > button").onclick = clearFilters;
  function paintCriteria(total) {
    const n = countSelected(filters) + Number(!!query);
    for (const b of many(".open-filters span")) b.textContent = n ? "(" + n + ")" : "";
    criteria.hidden = !n;
    const summary = number(total) + " of " + quantity(entries.length);
    $(".sr-only", strip).textContent = summary;
    $("#filter-count").textContent = summary;
    const chips = $(".criteria div");
    chips.replaceChildren();
    function chip(name, remove) {
      const button = document.createElement("button");
      button.textContent = name + " ×";
      button.setAttribute("aria-label", "Remove " + name);
      button.onclick = () => {
        if (editor.open) closeEditor(true);
        remove();
        render();
        (chips.firstChild || search).focus();
      };
      chips.append(button);
    }
    if (query) chip("“" + search.value.trim() + "”", () => { query = search.value = ""; });
    for (const group of facets) {
      for (const value of filters[group.key]) {
        let name = optionLabel(group,value);
        if (group.key === "section" && /^\d{4}$/.test(value)) name = "Section " + value;
        chip(name, () => filters[group.key].delete(value));
      }
    }
  }

  function render(changed, button) {
    const oldTop = button?.getBoundingClientRect().top;
    let total = 0, favorites = 0, hidden = 0;
    for (const group of groups) {
      let count = 0;
      for (const item of group.items) {
        paintMark(item);
        if (item.value === "hide") hidden++;
        if (item.value === "favorite") favorites++;
        const show = inView(item) && item.search.includes(query) && matches(item, filters);
        if (item.node.hidden !== !show) item.node.hidden = !show;
        if (show) count++;
      }
      const {section, items, count: span, jump, jumpCount, heading} = group;
      if (section.hidden !== !count) section.hidden = !count;
      const label = (count === items.length ? "" : number(count) + " of ") + quantity(items.length);
      if (span.textContent !== label) span.textContent = jumpCount.nodeValue = label;
      if (count) {
        jump.href = "#" + heading.id;
        jump.removeAttribute("aria-disabled");
      } else {
        jump.removeAttribute("href");
        jump.setAttribute("aria-disabled", "true");
      }
      total += count;
    }
    for (const b of many(".views button")) b.setAttribute("aria-pressed", b.dataset.view === view);
    $('[data-view="favorites"] span').textContent = marks.incomplete ? "–" : number(favorites);
    $('[data-view="hidden"] span').textContent = marks.incomplete ? "–" : number(hidden);
    $(".guide").hidden = view !== "favorites";
    if (canSort) $(".strip select").value = sort;
    paintCriteria(total);
    empty.hidden = total > 0;
    if (!total) {
      const noMarks = (view === "hidden" && !hidden) || (view === "favorites" && !favorites);
      $("h2",empty).textContent = !noMarks ? "No matching entries" : marks.incomplete ? "Waiting for shared marks"
        : view === "hidden" ? "Nothing hidden in this catalog" : "Star an entry to guide the next hunt.";
      const back = $("button",empty);
      back.textContent = noMarks ? "Back to Visible" : "Clear filters";
      back.onclick = noMarks ? () => { view = "visible"; render(); $('[data-view="visible"]').focus(); } : clearFilters;
    }
    if (editor.open) preview();
    if (changed?.node.hidden) {
      const nodes = many("article");
      const at = nodes.indexOf(changed.node);
      const next = nodes.slice(at+1).find(n => !n.hidden) || nodes.slice(0,at).reverse().find(n => !n.hidden);
      if (next) {
        const action = $("." + button.className, next);
        action.focus({preventScroll: true});
        window.scrollBy(0, action.getBoundingClientRect().top - oldTop);
      } else {
        empty.focus({preventScroll:true});
        strip.scrollIntoView();
      }
    }
  }
  render();
  marks.load();
})();
