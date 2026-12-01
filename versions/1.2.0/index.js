import { anchorPath, keyboardTarget, selectionPreview } from "./anchor.js";
import { bindGestures } from "./gestures.js";
import { css } from "./style.js";
import { createPins } from "./pins.js";

const typeLabels = new Map([
  ["aenderung", "Änderungswunsch"],
  ["fehler", "Bug"],
  ["frage", "Frage"],
]);
const statusLabels = new Map([
  ["open", "Offen"], ["new", "Offen"], ["inprogress", "In Bearbeitung"],
  ["done", "Erledigt"], ["closed", "Erledigt"], ["resolved", "Erledigt"],
  ["erledigt", "Erledigt"], ["geschlossen", "Erledigt"], ["offen", "Offen"],
]);
const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" });

function node(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

function statusLabel(status) {
  return typeof status === "string"
    ? statusLabels.get(status.toLowerCase().replaceAll(/[-_ ]/g, "")) ?? status
    : "";
}

function itemRow(item, number, onShow) {
  const date = typeof item.createdAt === "string" ? new Date(item.createdAt) : null;
  const meta = node("p", { class: "meta" });
  const area = typeof item.area === "string" ? item.area : "";
  const parts = [typeLabels.get(item.type), area, statusLabel(item.status)].filter(Boolean);
  if (date && Number.isFinite(date.getTime())) {
    parts.push(node("time", { datetime: item.createdAt }, dateFormat.format(date)));
  }
  parts.forEach((part, index) => {
    if (index) meta.append(" · ");
    meta.append(part);
  });
  const row = node("li", { id: `feedback-item-${encodeURIComponent(String(item.id ?? number))}`, tabindex: "-1" },
    node("div", { class: "item-heading" }, node("span", { class: "item-number" }, `#${number}`), meta),
    node("p", {}, item.text));
  const show = node("button", { type: "button", class: "show-item" }, "Zeigen");
  show.addEventListener("click", () => onShow(item));
  row.append(show);
  if (typeof item.answer === "string" && item.answer) {
    row.append(node("p", { class: "answer" }, node("strong", {}, "Antwort: "), item.answer));
  }
  return row;
}

export function mountFeedback({ list, create, getContext }) {
  const controller = new AbortController();
  const { signal } = controller;
  const host = node("div", { "data-element-feedback": "", lang: "de" });
  const root = host.attachShadow({ mode: "open" });
  const ui = node("aside", { "aria-label": "Feedback" });
  root.append(node("style", {}, css), ui);

  const marker = node("div", { class: "marker", hidden: "", "aria-hidden": "true" });
  const keyboard = node("button", {
    type: "button", class: "keyboard", "aria-haspopup": "dialog", "aria-controls": "composer",
  }, "Anmerkung schreiben");
  const count = node("span", { class: "count", "aria-hidden": "true" });
  const toggle = node("button", {
    type: "button", class: "bubble-toggle", "aria-expanded": "false", "aria-controls": "panel",
  }, "Anmerkungen ", count);
  const listNotice = node("p", { class: "hint", role: "status", hidden: "" });
  const showNotice = node("p", { class: "hint", role: "status", hidden: "" });
  const rows = node("ul", { tabindex: "0", "aria-label": "Bestätigte Anmerkungen" });
  const filters = node("div", { class: "status-filters", role: "group", "aria-label": "Anmerkungen filtern" });
  const pinMode = node("select", {}, node("option", { value: "open" }, "Nur offene"),
    node("option", { value: "all" }, "Alle"), node("option", { value: "none" }, "Keine"));
  const preferenceKey = "maassit.element-feedback.pin-mode.v1";
  try {
    const saved = localStorage.getItem(preferenceKey);
    if (["open", "all", "none"].includes(saved)) pinMode.value = saved;
  } catch { /* Storage is optional. */ }
  const pinPreference = node("label", { class: "pin-preference" }, "Markierungen auf der Website", pinMode);
  const emptyList = node("p", { class: "hint", hidden: "" });
  const drawerClose = node("button", { type: "button", class: "drawer-close" }, "Schließen");
  const panel = node("section", { class: "panel", id: "panel", "aria-labelledby": "list-title", hidden: "" },
    node("div", { class: "panel-heading" }, node("h2", { id: "list-title" }, "Deine Anmerkungen"), drawerClose),
    node("p", { class: "hint" },
      "Weitere Anmerkungen: Cmd-Klick oder auf Touchscreens gedrückt halten. Per Tastatur: Cmd/Strg + Enter auf dem gewünschten Element."),
    filters, pinPreference, listNotice, showNotice, emptyList, rows);
  const bubble = node("div", { class: "bubble", hidden: "" }, toggle, panel);

  const dialog = node("dialog", { id: "composer", "aria-labelledby": "composer-title", "aria-describedby": "context" });
  const contextArea = node("span");
  const selectionLabel = node("span", { class: "selection-label" });
  const contextLine = node("p", { class: "context", id: "context" }, contextArea, selectionLabel);
  const radios = [];
  const choices = node("div", { class: "choices" });
  for (const [value, label] of typeLabels) {
    const radio = node("input", { type: "radio", name: "type", value, required: "" });
    radio.defaultChecked = radios.length === 0;
    radios.push(radio);
    choices.append(node("label", {}, radio, label));
  }
  const types = node("fieldset", {}, node("legend", {}, "Art der Anmerkung"), choices);
  const message = node("textarea", { required: "", rows: "4", maxlength: "2000", "aria-describedby": "message-hint" });
  const formError = node("p", { class: "error", role: "alert" });
  const submit = node("button", { class: "primary", type: "submit", "aria-keyshortcuts": "Meta+Enter" }, "Anmerkung senden");
  const cancel = node("button", { type: "button" }, "Abbrechen");
  const close = node("button", { type: "button", hidden: "" }, "Schließen");
  const form = node("form", { autocomplete: "off" },
    types, node("label", { class: "message" }, "Deine Anmerkung", message),
    node("p", { class: "hint", id: "message-hint" },
      "Mit ⌘ + Enter senden. Maximal 2.000 Zeichen. Bitte keine Kundendaten, Zugangsdaten oder persönlichen Links einfügen."),
    node("div", { class: "actions" }, submit, cancel));
  const submissionStatus = node("p", { role: "status" });
  dialog.append(node("h2", { id: "composer-title" }, "Neue Anmerkung"), contextLine, form, formError, submissionStatus, close);
  ui.append(marker, keyboard, bubble, dialog);

  let items = [];
  let listed = false;
  let listing;
  let listFailed = false;
  let session;
  let selected;
  let hovered;
  let frame = 0;
  let busy = false;
  let returnToDrawer;
  let drawerGeneration = 0;
  let listFilter = "open";
  let pinController;
  const groupOf = item => statusLabel(item.status) === "Erledigt" ? "closed" : "open";
  const filterButtons = [["open", "Offen"], ["closed", "Geschlossen"], ["all", "Alle"]].map(([value, label]) => {
    const button = node("button", { type: "button" }, label);
    on(button, "click", () => { listFilter = value; renderList(); });
    filters.append(button);
    return { button, value, label };
  });

  function numberedItems() {
    return [...items].sort((a, b) => {
      const at = Date.parse(a.createdAt ?? "");
      const bt = Date.parse(b.createdAt ?? "");
      const byTime = (Number.isFinite(at) ? at : 0) - (Number.isFinite(bt) ? bt : 0);
      if (byTime) return byTime;
      const aId = String(a.id ?? "");
      const bId = String(b.id ?? "");
      return aId < bId ? -1 : aId > bId ? 1 : 0;
    }).map((item, index) => ({ item, number: index + 1 }));
  }

  function on(element, name, listener) {
    element.addEventListener(name, listener, { signal });
  }

  function setExpanded(expanded) {
    panel.hidden = !expanded;
    toggle.setAttribute("aria-expanded", String(expanded));
  }

  function focusItem(item) {
    const entry = numberedItems().find(({ item: candidate }) =>
      String(candidate.id ?? "") === String(item.id ?? ""));
    if (!entry) return false;
    if (listFilter !== "all" && listFilter !== groupOf(entry.item)) {
      listFilter = groupOf(entry.item);
      renderList();
    }
    const row = root.getElementById(`feedback-item-${encodeURIComponent(String(item.id ?? entry.number))}`);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    row?.scrollIntoView({ block: "center", behavior: reducedMotion ? "auto" : "smooth" });
    row?.focus({ preventScroll: true });
    return Boolean(row);
  }

  function showItem(item) {
    const shown = pinController?.show(item) ?? false;
    showNotice.hidden = shown;
    showNotice.textContent = shown ? "" : "Diese Anmerkung lässt sich auf der aktuellen Seite gerade nicht anzeigen.";
    if (shown) closeDrawer();
    return shown;
  }

  function openDrawer(returnFocus = toggle, focusAfterLoad) {
    returnToDrawer = returnFocus;
    const generation = ++drawerGeneration;
    showNotice.hidden = true;
    setExpanded(true);
    void loadList().then(() => {
      if (generation !== drawerGeneration || panel.hidden) return;
      if (focusAfterLoad) focusItem(focusAfterLoad);
      else rows.querySelector("li")?.focus({ preventScroll: true });
    });
  }

  function closeDrawer(restore = true) {
    if (panel.hidden) return;
    drawerGeneration += 1;
    setExpanded(false);
    if (restore && returnToDrawer?.isConnected) returnToDrawer.focus({ preventScroll: true });
  }

  function renderList() {
    count.textContent = String(items.length);
    if (!items.length && root.activeElement && bubble.contains(root.activeElement)) {
      keyboard.focus({ preventScroll: true });
    }
    bubble.hidden = items.length === 0;
    if (bubble.hidden) setExpanded(false);
    const fragment = document.createDocumentFragment();
    const numbered = numberedItems();
    const openCount = numbered.filter(({ item }) => groupOf(item) === "open").length;
    for (const { button, label, value } of filterButtons) {
      const total = value === "all" ? numbered.length : value === "open" ? openCount : numbered.length - openCount;
      button.textContent = `${label} (${total})`;
      button.setAttribute("aria-pressed", String(listFilter === value));
    }
    for (const { item, number } of numbered) {
      if (listFilter === "all" || listFilter === groupOf(item)) fragment.append(itemRow(item, number, showItem));
    }
    emptyList.hidden = fragment.childElementCount > 0;
    emptyList.textContent = listFilter === "closed" ? "Keine geschlossenen Anmerkungen." :
      listFilter === "open" ? "Keine offenen Anmerkungen." : "Keine Anmerkungen.";
    rows.replaceChildren(fragment);
    updatePins(numbered);
    listNotice.hidden = !listFailed;
    listNotice.textContent = listFailed
      ? "Aktualisierung nicht verfügbar. Angezeigt wird der letzte geladene Stand."
      : "";
  }

  async function loadList() {
    if (listing) return listing;
    // Invoke the adapter in a microtask so even a synchronous throw is shared.
    listing = Promise.resolve().then(() => !signal.aborted && list()).then((result) => {
      if (signal.aborted) return false;
      if (!Array.isArray(result)) throw new TypeError("Invalid feedback list");
      items = result.filter((item) => item && typeof item.text === "string");
      listed = true;
      listFailed = false;
      renderList();
      return true;
    }).catch(() => {
      if (!signal.aborted) {
        listFailed = true;
        renderList();
      }
      return false;
    }).finally(() => { listing = undefined; });
    return listing;
  }

  function drawMarker() {
    const target = selected ?? hovered;
    if (target && !target.isConnected) {
      if (selected) {
        // Never send the structural address of a replaced element.
        closeComposer(false);
      } else {
        hovered = undefined;
      }
    }
    const rect = target?.isConnected && target.getBoundingClientRect();
    marker.hidden = !rect || !rect.width || !rect.height ||
      rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth;
    if (marker.hidden) return;
    marker.classList.toggle("selected", Boolean(selected));
    marker.style.left = `${rect.left}px`;
    marker.style.top = `${rect.top}px`;
    marker.style.width = `${rect.width}px`;
    marker.style.height = `${rect.height}px`;
  }

  function monitor() {
    frame = 0;
    checkLocation();
    drawMarker();
    schedule();
  }

  function schedule() {
    if (!frame && !signal.aborted && (hovered || dialog.open)) frame = window.requestAnimationFrame(monitor);
  }

  function setHover(target) {
    hovered = target;
    drawMarker();
    schedule();
  }

  function closeComposer(restoreFocus = true) {
    if (!dialog.open) return;
    const previous = session?.returnFocus;
    session = undefined;
    selected = undefined;
    dialog.close();
    drawMarker();
    if (restoreFocus) {
      if (previous?.isConnected && !previous.matches(":disabled")) previous.focus({ preventScroll: true });
      else if (!bubble.hidden) toggle.focus({ preventScroll: true });
      else keyboard.focus({ preventScroll: true });
    }
  }

  function positionComposer() {
    dialog.style.removeProperty("--dock-left");
    dialog.style.removeProperty("--dock-top");
    dialog.style.removeProperty("--dock-margin");
    if (!selected || !dialog.open) return;
    const target = selected.getBoundingClientRect();
    const box = dialog.getBoundingClientRect();
    const gap = 12;
    if (target.left - gap >= box.right || target.right + gap <= box.left ||
        target.top - gap >= box.bottom || target.bottom + gap <= box.top) return;

    // Keep the selected element visible where there's room beside it.
    const { innerWidth: width, innerHeight: height } = window;
    const candidates = [
      [target.right + gap, box.top, width - target.right - box.width],
      [target.left - gap - box.width, box.top, target.left - box.width],
      [box.left, target.bottom + gap, height - target.bottom - box.height],
      [box.left, target.top - gap - box.height, target.top - box.height],
    ].filter(([, , room]) => room >= 2 * gap).sort((a, b) => b[2] - a[2]);
    if (!candidates.length) return;
    const [[left, top]] = candidates;
    dialog.style.setProperty("--dock-left", `${left}px`);
    dialog.style.setProperty("--dock-top", `${top}px`);
    dialog.style.setProperty("--dock-margin", "0");
  }

  function openComposer(target) {
    if (dialog.open || busy) return;
    const focusTarget = target?.closest(keyboardTarget) ?? root.activeElement ?? document.activeElement;
    const payloadPath = anchorPath(target);
    // The adapter provides a route template, not a browsing URL.
    let context;
    try {
      const current = getContext();
      if (typeof current.area === "string" && current.area.trim() &&
          (current.page === undefined || typeof current.page === "string")) {
        context = { area: current.area };
        if (current.page !== undefined) context.page = current.page;
        if (payloadPath) context.anchorPath = payloadPath;
      }
    } catch { /* Do not expose adapter errors or their details in the UI. */ }
    selected = payloadPath ? target : undefined;
    hovered = undefined;
    session = { context, returnFocus: focusTarget instanceof HTMLElement ? focusTarget : undefined };
    form.reset();
    form.hidden = !context;
    formError.textContent = context ? "" : "Der Feedbackbereich konnte nicht ermittelt werden. Bitte öffne die Anmerkung erneut.";
    submit.textContent = "Anmerkung senden";
    message.removeAttribute("aria-invalid");
    selectionLabel.hidden = !selected;
    selectionLabel.textContent = selected ? ` · ${selectionPreview(selected)}` : "";
    contextArea.textContent = context?.area ?? "";
    submissionStatus.textContent = "";
    submissionStatus.className = "";
    close.hidden = Boolean(context);
    dialog.showModal();
    positionComposer();
    (context ? message : close).focus({ preventScroll: true });
    drawMarker();
    schedule();
  }

  function setBusy(sending) {
    busy = sending;
    types.disabled = sending;
    message.readOnly = sending;
    submit.setAttribute("aria-disabled", String(sending));
    cancel.setAttribute("aria-disabled", String(sending));
  }

  async function send(event) {
    event.preventDefault();
    checkLocation();
    const draft = session;
    if (!draft?.context || busy || form.hidden || (selected && !selected.isConnected)) return;
    const text = message.value.trim();
    const type = radios.find((radio) => radio.checked)?.value;
    if (!text || text.length > 2000) {
      formError.textContent = "Bitte gib eine Anmerkung mit maximal 2.000 Zeichen ein.";
      message.setAttribute("aria-invalid", "true");
      message.focus();
      return;
    }
    if (!typeLabels.has(type)) return;
    setBusy(true);
    formError.textContent = "";
    submissionStatus.textContent = "Deine Anmerkung wird gesendet …";
    const stillCurrent = () => !signal.aborted && session === draft;
    try {
      if (!listed && !(await loadList())) throw new Error("Feedback bootstrap failed");
      checkLocation();
      if (!stillCurrent() || (selected && !selected.isConnected)) return;
      await create({ ...draft.context, text, type });
    } catch {
      if (stillCurrent()) {
        submissionStatus.textContent = "";
        formError.textContent = "Der Versand konnte nicht bestätigt werden. Dein Text bleibt hier erhalten. Versuch es erneut.";
        submit.textContent = "Erneut versuchen";
      }
      return;
    } finally {
      if (!signal.aborted) setBusy(false);
    }
    if (stillCurrent()) {
      message.value = "";
      form.hidden = true;
      submissionStatus.className = "success";
      submissionStatus.textContent = "Danke! Deine Anmerkung ist angekommen.";
      close.hidden = false;
      positionComposer();
      close.focus({ preventScroll: true });
    }
    // An in-flight list can predate the successful create; refresh after it,
    // without treating a refresh failure as a failure to submit.
    if (listing) await listing;
    if (!signal.aborted && !(await loadList()) && stillCurrent()) {
      submissionStatus.textContent = "Danke! Deine Anmerkung ist angekommen. Die Liste konnte gerade nicht aktualisiert werden.";
    }
  }

  const checkLocation = bindGestures({
    host, signal, isOpen: () => dialog.open || busy, open: openComposer, hover: setHover,
    navigate: () => closeComposer(false), scroll: drawMarker,
  });

  on(keyboard, "click", () => openComposer());
  on(toggle, "click", () => {
    if (panel.hidden) openDrawer(toggle);
    else closeDrawer();
  });
  function updatePins(numbered) {
    pinController?.update(pinMode.value === "all" ? numbered :
      pinMode.value === "open" ? numbered.filter(({ item }) => groupOf(item) === "open") : []);
  }
  on(pinMode, "change", () => {
    try { localStorage.setItem(preferenceKey, pinMode.value); } catch { /* Session-only fallback. */ }
    updatePins(numberedItems());
  });
  on(drawerClose, "click", () => closeDrawer());
  on(bubble, "keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeDrawer();
    }
  });
  on(message, "input", () => {
    if (message.hasAttribute("aria-invalid")) {
      message.removeAttribute("aria-invalid");
      formError.textContent = "";
    }
  });
  on(dialog, "cancel", (event) => {
    event.preventDefault();
    if (!busy) closeComposer();
  });
  on(cancel, "click", () => { if (!busy) closeComposer(); });
  on(close, "click", () => closeComposer());
  on(form, "submit", send);
  on(message, "keydown", (event) => {
    if (event.key !== "Enter" || !event.metaKey || event.shiftKey || event.altKey || event.ctrlKey || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    if (!busy && !event.repeat) form.requestSubmit(submit);
  });
  on(window, "resize", positionComposer);
  on(document, "keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      closeDrawer();
    }
  });

  pinController = createPins({
    host, ui, getContext,
    onSelect: (id) => {
      const found = numberedItems().find(({ item }) => String(item.id) === String(id));
      if (!found) return;
      if (panel.hidden) openDrawer(toggle, found.item);
      else focusItem(found.item);
    },
  });

  function start() {
    document.body.append(host);
    void loadList();
  }
  if (document.body) start();
  else on(document, "DOMContentLoaded", start);

  return () => {
    controller.abort();
    pinController?.destroy();
    if (frame) window.cancelAnimationFrame(frame);
    closeComposer(false);
    host.remove();
  };
}
