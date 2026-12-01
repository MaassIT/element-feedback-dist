import { validAnchorPath } from "./anchor.js";

function samePage(item, ctx) {
  return typeof ctx?.area === "string" && !!ctx.area.trim() && item?.area === ctx.area &&
    typeof ctx.page === "string" && !!ctx.page.trim() && item.page === ctx.page &&
    !/[:*{}[\]?#]/.test(ctx.page);
}

export function createPins({ host, ui, getContext, onSelect }) {
  const layer = document.createElement("div");
  layer.className = "pin-layer";
  const ring = document.createElement("div");
  ring.className = "pin-ring";
  ring.hidden = true;
  ring.setAttribute("aria-hidden", "true");
  layer.append(ring);
  ui.prepend(layer);

  const events = new AbortController();
  let entries = [];
  let visible = true;
  let destroyed = false;
  let frame = 0;
  let interval = 0;
  let timeout = 0;
  let highlighted;
  const targets = new Map();
  const changes = new MutationObserver(() => {
    targets.clear();
    schedule();
  });

  function context() {
    try { return getContext(); } catch { return null; }
  }

  function unique(path) {
    if (!validAnchorPath(path)) return null;
    const matches = document.querySelectorAll(path);
    const el = matches.length === 1 && matches[0];
    return el && el !== host && el.namespaceURI === "http://www.w3.org/1999/xhtml" &&
      document.body.contains(el) ? el : null;
  }

  function targetFor(item, ctx) {
    if (!samePage(item, ctx)) return null;
    const path = item.anchorPath;
    if (!targets.has(path)) targets.set(path, unique(path));
    return targets.get(path);
  }

  function bounds(el) {
    if (!el?.isConnected) return null;
    const rect = el.getBoundingClientRect();
    return rect.width && rect.height && getComputedStyle(el).visibility === "visible" ? rect : null;
  }

  function draw() {
    frame = 0;
    if (destroyed || (!visible && !highlighted)) return;
    const ctx = context();
    const positions = new Map();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (visible) for (const entry of entries) {
      const el = targetFor(entry.item, ctx);
      if (!positions.has(el)) positions.set(el, { rect: bounds(el), count: 0 });
      const group = positions.get(el);
      const rect = group.rect;
      const button = entry.button;
      button.hidden = !rect || rect.right <= 0 || rect.bottom <= 0 || rect.left >= width || rect.top >= height;
      if (button.hidden) continue;

      // Wrap pins sharing an anchor into rows and keep the rows on-screen.
      const step = 32;
      const baseX = Math.max(0, Math.min(width - 28, rect.left));
      const baseY = Math.max(0, Math.min(height - 28, rect.top));
      const firstX = Math.floor(baseX / step);
      const firstY = Math.floor(baseY / step);
      const columns = firstX + 1 + Math.max(0, Math.floor((width - 28 - baseX) / step));
      const rows = firstY + 1 + Math.max(0, Math.floor((height - 28 - baseY) / step));
      const offset = group.count++;
      if (offset >= columns * rows) { button.hidden = true; continue; }
      const col = (firstX + offset) % columns;
      const row = (firstY + Math.floor(offset / columns)) % rows;
      const x = baseX + (col - firstX) * step;
      const y = baseY + (row - firstY) * step;
      button.style.left = `${x}px`;
      button.style.top = `${y}px`;
    }

    if (highlighted) {
      const el = targetFor(highlighted.item, ctx);
      const rect = el === highlighted.el && bounds(el);
      ring.hidden = !rect;
      if (rect) for (const prop of ["left", "top", "width", "height"]) ring.style[prop] = `${rect[prop]}px`;
    }
  }

  function schedule() {
    if (!destroyed && !frame && (highlighted || (visible && entries.length))) frame = requestAnimationFrame(draw);
  }

  function watch() {
    if (highlighted || (visible && entries.length)) {
      if (!interval) {
        changes.observe(document.documentElement, { subtree: true, childList: true });
        // Covers pushState and layout shifts without DOM mutations or continuous animation frames.
        interval = window.setInterval(schedule, 400);
      }
      schedule();
    } else {
      changes.disconnect();
      clearInterval(interval);
      interval = 0;
      targets.clear();
    }
  }

  for (const name of ["scroll", "resize", "popstate", "hashchange"]) {
    window.addEventListener(name, schedule, { passive: true, capture: true, signal: events.signal });
  }

  return {
    update(items) {
      if (destroyed) return;
      for (const entry of entries) entry.button.remove();
      entries = [];
      targets.clear();
      const fragment = document.createDocumentFragment();
      for (const { item, number } of items) {
        if (!validAnchorPath(item?.anchorPath) || !Number.isSafeInteger(number) || number < 1) continue;
        const button = document.createElement("button");
        button.className = "pin-marker";
        button.type = "button";
        button.hidden = true;
        button.textContent = String(number);
        button.setAttribute("aria-label", `Anmerkung ${number} öffnen`);
        button.addEventListener("click", () => {
          if (!destroyed && visible && samePage(item, context()) && bounds(unique(item.anchorPath))) onSelect(item.id);
        });
        entries.push({ item, button });
        fragment.append(button);
      }
      layer.append(fragment);
      watch();
    },
    setVisible(value) {
      if (destroyed) return;
      visible = Boolean(value);
      if (!visible) for (const entry of entries) entry.button.hidden = true;
      watch();
    },
    show(item) {
      if (destroyed || !samePage(item, context())) return false;
      const el = unique(item.anchorPath);
      if (!bounds(el)) return false;
      el.scrollIntoView({ behavior: "instant", block: "center", inline: "nearest" });
      highlighted = { item, el };
      targets.clear();
      clearTimeout(timeout);
      timeout = window.setTimeout(() => {
        highlighted = undefined;
        ring.hidden = true;
        watch();
      }, 1800);
      watch();
      return true;
    },
    destroy() {
      destroyed = true;
      events.abort();
      changes.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      clearInterval(interval);
      targets.clear();
      highlighted = undefined;
      entries = [];
      layer.remove();
    },
  };
}
