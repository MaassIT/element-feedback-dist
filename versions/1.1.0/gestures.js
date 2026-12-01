import { anchorTarget, keyboardTarget } from "./anchor.js";

function intercept(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

function commandClick(event) {
  return event.button === 0 && event.metaKey && !event.shiftKey && !event.ctrlKey && !event.altKey;
}

export function bindGestures({ host, signal, isOpen, open, hover, scroll, navigate }) {
  const capture = { capture: true, signal };
  let point;
  let press;
  let swallowed;
  let page = window.location.href;

  function clearPress() {
    if (press) window.clearTimeout(press.timer);
    press = undefined;
  }

  function reset() {
    clearPress();
    hover(null);
    if (swallowed) swallowed.cancelled = true;
  }

  function checkLocation() {
    if (page === window.location.href) return;
    page = window.location.href;
    point = undefined;
    reset();
    navigate();
  }

  function outside(event) {
    checkLocation();
    const target = event.target;
    if (target instanceof Element && !event.composedPath().includes(host) && !isOpen()) return target;
  }

  function considerHover(metaKey) {
    if (!metaKey || !point || isOpen()) {
      hover(null);
      return;
    }
    const target = document.elementFromPoint(point.x, point.y);
    hover(target === host ? null : anchorTarget(target));
  }

  function matchSwallowed(event) {
    if (!swallowed || event.button !== 0) return false;
    if (event.pointerId > 0) return event.pointerId === swallowed.id;
    // Compatibility mouse events (including the click in some touch browsers)
    // have no pointer ID. Keep keyboard activation and other taps independent.
    return event.detail > 0 &&
      Math.hypot(event.clientX - swallowed.x, event.clientY - swallowed.y) <= 25;
  }

  function onPointerDown(event) {
    const target = outside(event);
    if (!event.isPrimary) {
      clearPress();
      return;
    }
    swallowed = undefined;
    clearPress();
    if (event.button !== 0 || !target) return;
    const selected = anchorTarget(target);
    if (!selected) return;
    const start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    if (event.pointerType !== "touch") {
      point = { x: event.clientX, y: event.clientY };
      if (commandClick(event)) {
        swallowed = start;
        intercept(event);
      }
      return;
    }
    if (target.closest("input, textarea, select, [contenteditable], [draggable='true'], video, audio")) return;
    const startPage = page;
    press = {
      ...start,
      timer: window.setTimeout(() => {
        clearPress();
        checkLocation();
        if (page !== startPage || isOpen() || !selected.isConnected) return;
        const hit = document.elementFromPoint(start.x, start.y);
        if (anchorTarget(hit) !== selected) return;
        swallowed = { ...start, touch: true };
        open(selected);
      }, 550),
    };
  }

  function onPointerMove(event) {
    checkLocation();
    if (event.pointerType !== "touch") {
      point = { x: event.clientX, y: event.clientY };
      considerHover(event.metaKey);
    }
    if (press?.id === event.pointerId &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) clearPress();
  }

  function onPointerUp(event) {
    if (press?.id === event.pointerId) clearPress();
    const target = outside(event);
    if (matchSwallowed(event) ||
        (commandClick(event) && event.pointerType !== "touch" && anchorTarget(target))) {
      intercept(event);
    }
  }

  function blockMouse(event) {
    const target = outside(event);
    if (matchSwallowed(event) || (commandClick(event) && anchorTarget(target))) intercept(event);
  }

  function onClick(event) {
    const target = outside(event);
    const selected = anchorTarget(target);
    if (matchSwallowed(event)) {
      const { touch, cancelled } = swallowed;
      swallowed = undefined;
      intercept(event);
      if (!touch && !cancelled && !event.shiftKey && !event.ctrlKey && !event.altKey && selected) open(selected);
    } else if (commandClick(event) && selected) {
      intercept(event);
      open(selected);
    }
  }

  function onKeyDown(event) {
    const target = outside(event);
    if (event.key === "Meta") considerHover(event.metaKey);
    if (event.key !== "Enter" || event.shiftKey || event.altKey || !(event.metaKey || event.ctrlKey)) return;
    const focused = target?.closest(keyboardTarget);
    const selected = anchorTarget(focused);
    if (!selected) return;
    intercept(event);
    if (!event.repeat) open(selected);
  }

  function onScroll() {
    checkLocation();
    reset();
    scroll();
  }

  const events = {
    pointerdown: onPointerDown,
    pointermove: onPointerMove,
    pointerover: onPointerMove,
    pointerout(event) {
      if (!event.relatedTarget) {
        point = undefined;
        hover(null);
      }
    },
    pointerup: onPointerUp,
    pointercancel(event) {
      if (press?.id === event.pointerId) clearPress();
      if (swallowed?.id === event.pointerId) swallowed.cancelled = true;
    },
    mousedown: blockMouse,
    mouseup: blockMouse,
    dblclick: blockMouse,
    click: onClick,
    contextmenu(event) {
      if (press || swallowed?.touch) intercept(event);
    },
    keydown: onKeyDown,
    keyup(event) {
      if (event.key === "Meta" || !event.metaKey) hover(null);
    },
    blur(event) {
      if (event.target === window) {
        point = undefined;
        reset();
      }
    },
    scroll: onScroll,
    resize: onScroll,
    popstate: checkLocation,
    hashchange: checkLocation,
  };
  for (const [type, listener] of Object.entries(events)) {
    window.addEventListener(type, listener, type === "scroll" ? { ...capture, passive: true } : capture);
  }
  window.navigation?.addEventListener("currententrychange", checkLocation, { signal });
  signal.addEventListener("abort", clearPress, { once: true });

  return checkLocation;
}
