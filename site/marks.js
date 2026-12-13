// Shared notices are public. Resolve titles and destinations from the catalog
// at import time so new notices only need the decision and its references.
function createMarks(catalog, entries, render) {
  const topic = "https://ntfy.sh/hunt-catalog-hides-m17Jw9Ibzfmyz4GHvixVv7W";
  const key = "hunt-mark-events-v1";
  const ids = new Set(entries.map(e => e.id));
  const urls = new Map();
  for (const {url, id} of entries) urls.set(url, urls.has(url) ? null : id);
  const labels = {hide: "Hidden", restore: "Restored", favorite: "Favorited", unfavorite: "Favorite removed"};
  const state = new Map();
  const sending = new Set();
  let remote = [], local = [], failed = false, loading = true, storageFailed = false;
  const acknowledged = new Set();

  const messages = document.createElement("div");
  messages.className = "messages";
  messages.innerHTML = `
    <div class="delivery" role="status" hidden><span></span><button>Retry</button></div>
    <div class="toast" role="status" hidden><span></span><button>Undo</button></div>`;
  document.body.append(messages);
  const [delivery, toast] = messages.children;

  function read() {
    try {
      const events = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(events) ? events : [];
    } catch { return []; }
  }

  function save(events) {
    try {
      localStorage.setItem(key, JSON.stringify(events));
    } catch {
      // Still attempt the shared write when browser storage is unavailable.
      storageFailed = true;
    }
    local = events;
  }

  // Resolve before replay. An unknown explicit ID must never fall back to URL.
  function resolve(ev) {
    if (ev?.catalog !== catalog || typeof ev.action !== "string" || !Object.hasOwn(labels, ev.action) ||
        typeof (ev.changeId ?? "") !== "string" || typeof (ev.undoOf ?? "") !== "string" ||
        !Number.isSafeInteger(ev.at ?? 0) || ev.at < 0) return;
    const id = ev.entryId || urls.get(ev.url);
    if (ids.has(id)) return id;
  }
  function replay() {
    state.clear();
    const all = [...remote, ...local].filter(resolve);
    all.sort((a,b) => (a.at || 0) - (b.at || 0) || ((a.changeId || "") > (b.changeId || "") ? 1 :
      (a.changeId || "") < (b.changeId || "") ? -1 : 0));
    for (const ev of all) {
      const id = resolve(ev);
      const previous = state.get(id);
      if (ev.undoOf && previous?.changeId !== ev.undoOf) continue;
      state.set(id, ev);
    }
    if (undo && state.get(undo.id)?.changeId !== undo.changeId) dismiss();
  }

  const pending = () => local.filter(ev => resolve(ev) && !ev.synced && !sending.has(ev.changeId));
  function status() {
    const problem = failed ? "Shared marks unavailable. Counts may be incomplete."
      : pending().length ? (storageFailed ? "Changes unsent. Keep this tab open." : "Changes saved on this device only.")
      : "";
    delivery.hidden = !problem;
    delivery.firstChild.textContent = problem;
    if (undo) {
      const event = state.get(undo.id);
      const progress = acknowledged.has(undo.changeId) ? "Applied" : event?.synced ? "Sent" : "Sending…";
      const waiting = pending().some(e => e.changeId === undo.changeId);
      toast.firstChild.textContent = undo.label + (waiting ? "" : " · " + progress);
    }
  }

  async function request(url, options) {
    const res = await fetch(url, {cache: "no-store", signal: AbortSignal.timeout(8000), ...options});
    if (!res.ok) throw new Error("Shared marks unavailable");
    return res;
  }

  async function publish(ev) {
    const {action, at, changeId, undoOf} = ev;
    const entryId = resolve(ev);
    const notice = {catalog, entryId, action, at, changeId, undoOf};
    sending.add(changeId);
    status();
    try {
      await request(topic, {method: "POST", headers: {"Content-Type": "text/plain"},
        body: JSON.stringify(notice), keepalive: true});
      // A second click or a different tab may have written while this was in flight.
      const events = storageFailed ? local : read();
      for (const item of events) {
        if (resolve(item) === entryId && item.at === at && item.action === action &&
            item.changeId === changeId) item.synced = true;
      }
      save(events);
      replay();
    } catch {
      // Keep the dated event for retry, including clears.
    } finally {
      sending.delete(changeId);
      status();
    }
  }

  async function list(path, fallback) {
    const data = await (await request(path)).json();
    return [...data.items, ...(data.cleared || [])].map(item => ({action: fallback, ...item}));
  }
  async function notices() {
    const body = await (await request(topic + "/json?poll=1&since=all")).text();
    const events = [];
    for (const line of body.split("\n")) {
      try { events.push(JSON.parse(JSON.parse(line).message)); } catch { /* non-message */ }
    }
    return events;
  }
  async function load() {
    loading = true;
    delivery.lastChild.disabled = true;
    const results = await Promise.allSettled([list("hidden.json", "hide"), list("favorites.json", "favorite"), notices()]);
    failed = results.some(r => r.status === "rejected");
    remote = results.flatMap(r => r.value || []).filter(resolve);
    for (const result of results.slice(0,2)) {
      for (const ev of result.value || []) if (resolve(ev) && ev.changeId) acknowledged.add(ev.changeId);
    }
    loading = false;
    delivery.lastChild.disabled = false;
    replay();
    render();
    for (const ev of pending()) await publish(ev);
    status();
  }
  delivery.lastChild.onclick = load;
  window.addEventListener("storage", event => {
    if (event.key && event.key !== key) return;
    local = read();
    replay();
    render();
    status();
  });

  let undo, timer, remaining, started;
  function dismiss() {
    clearTimeout(timer);
    toast.hidden = true;
    undo = null;
  }
  function pause() {
    clearTimeout(timer);
    if (started != null) remaining -= performance.now() - started;
    started = null;
  }
  function resume() {
    if (toast.matches(":hover, :focus-within") || !undo || started != null) return;
    started = performance.now();
    timer = setTimeout(dismiss, remaining);
  }
  toast.onmouseenter = pause;
  toast.addEventListener("focusin", pause);
  toast.onmouseleave = resume;
  toast.addEventListener("focusout", () => queueMicrotask(resume));

  const value = id => state.get(id)?.action;
  function change(entry, action, button, undoOf) {
    if (!storageFailed) local = read();
    replay();
    const id = entry.id;
    const previous = state.get(id);
    if (undoOf && previous?.changeId !== undoOf) return;
    const changeId = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
    const ev = {catalog, entryId: id, action, changeId,
      at: Math.max(Date.now(), (previous?.at || 0) + 1), undoOf};
    save([...local, ev]);
    replay();
    dismiss();
    render(entry, button);
    if (!undoOf) {
      const prior = previous?.action;
      const revert = prior === "hide" || prior === "favorite" ? prior
        : action === "hide" ? "restore" : "unfavorite";
      undo = {id, changeId: ev.changeId, label: labels[action]};
      toast.hidden = false;
      toast.lastChild.onclick = () => change(entry, revert, button, ev.changeId);
      remaining = 8000;
      started = null;
      resume();
    } else if (!entry.node.hidden) {
      button.focus({preventScroll: true});
      button.scrollIntoView({block: "nearest"});
    }
    publish(ev);
  }

  local = read();
  replay();
  return {value, change, load, get incomplete() { return failed || loading; }};
}
