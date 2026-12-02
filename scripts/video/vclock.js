// Virtual clock, injected by render.mjs into every frame before any page
// script runs. Time only moves when the renderer says so, which makes every
// frame of the video deterministic: timers, requestAnimationFrame, Date and
// performance.now all read the same virtual time (shared via window.top).
(() => {
  const top = window.top;
  // 2 Dec 2026, 10:00 local time: the sample data is from November 2026.
  const T0 = new Date(2026, 11, 2, 10, 0, 0).getTime();
  if (window === top) {
    window.__vt = -3000; // ms; negative during warm-up
    window.__timerRunners = [];
    window.__virtual = true;
  }
  const now = () => top.__vt;

  const RealDate = Date;
  function VDate(...a) {
    if (!(this instanceof VDate)) return new RealDate(T0 + now()).toString();
    return a.length ? new RealDate(...a) : new RealDate(T0 + now());
  }
  VDate.prototype = RealDate.prototype;
  VDate.now = () => T0 + now();
  VDate.parse = RealDate.parse;
  VDate.UTC = RealDate.UTC;
  window.Date = VDate;
  performance.now = () => now() + 3000;

  const realSetTimeout = window.setTimeout.bind(window);
  window.__realSetTimeout = realSetTimeout;
  let nextId = 1;
  const timers = new Map();
  const rafs = new Map();
  window.setTimeout = (fn, d = 0, ...args) => {
    const id = nextId++;
    timers.set(id, { at: now() + Math.max(0, Number(d) || 0), seq: id, fn, args });
    return id;
  };
  window.setInterval = (fn, d = 0, ...args) => {
    const id = nextId++;
    const every = Math.max(1, Number(d) || 0);
    timers.set(id, { at: now() + every, seq: id, fn, args, every });
    return id;
  };
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
  window.requestAnimationFrame = (fn) => { const id = nextId++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => rafs.delete(id);

  function run() {
    for (let guard = 0; guard < 2000; guard++) {
      let best = null;
      for (const [id, t] of timers) {
        if (t.at <= now() && (!best || t.at < best[1].at || (t.at === best[1].at && t.seq < best[1].seq))) best = [id, t];
      }
      if (!best) break;
      const [id, t] = best;
      if (t.every) t.at += t.every; else timers.delete(id);
      try { typeof t.fn === 'function' ? t.fn(...t.args) : (0, eval)(t.fn); } catch (e) { console.error(e); }
    }
    const due = [...rafs.values()];
    rafs.clear();
    for (const fn of due) { try { fn(now() + 3000); } catch (e) { console.error(e); } }
  }
  top.__timerRunners.push(run);
})();
