import { anchorPath, keyboardTarget } from "./anchor.js";
import { bindGestures } from "./gestures.js";
import { css } from "./style.js";

const typeLabels = new Map([
  ["aenderung", "Änderungswunsch"],
  ["fehler", "Bug"],
  ["frage", "Frage"],
]);
const statusLabels = new Map([
  ["open", "Offen"], ["new", "Offen"], ["inprogress", "In Bearbeitung"],
  ["done", "Erledigt"], ["closed", "Erledigt"], ["resolved", "Erledigt"],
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

function itemRow(item) {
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
  const row = node("li", {}, meta, node("p", {}, item.text));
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
  const rows = node("ul", { tabindex: "0", "aria-label": "Bestätigte Anmerkungen" });
  const panel = node("section", { class: "panel", id: "panel", "aria-labelledby": "list-title", hidden: "" },
    node("h2", { id: "list-title" }, "Deine Anmerkungen"),
    node("p", { class: "hint" },
      "Weitere Anmerkungen: Cmd-Klick oder auf Touchscreens gedrückt halten. Per Tastatur: Cmd/Strg + Enter auf dem gewünschten Element."),
    listNotice, rows);
  const bubble = node("div", { class: "bubble", hidden: "" }, toggle, panel);

  const dialog = node("dialog", { id: "composer", "aria-labelledby": "composer-title", "aria-describedby": "context" });
  const contextArea = node("span");
  const selectionLabel = node("span", { class: "selection-label" }, " · Element markiert");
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
  const submit = node("button", { class: "primary", type: "submit" }, "Anmerkung senden");
  const cancel = node("button", { type: "button" }, "Abbrechen");
  const close = node("button", { type: "button", hidden: "" }, "Schließen");
  const form = node("form", { autocomplete: "off" },
    types, node("label", { class: "message" }, "Deine Anmerkung", message),
    node("p", { class: "hint", id: "message-hint" },
      "Maximal 2.000 Zeichen. Bitte keine Kundendaten, Zugangsdaten oder persönlichen Links einfügen."),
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

  function on(element, name, listener) {
    element.addEventListener(name, listener, { signal });
  }

  function setExpanded(expanded) {
    panel.hidden = !expanded;
    toggle.setAttribute("aria-expanded", String(expanded));
  }

  function renderList() {
    count.textContent = String(items.length);
    if (!items.length && root.activeElement && bubble.contains(root.activeElement)) {
      keyboard.focus({ preventScroll: true });
    }
    bubble.hidden = items.length === 0;
    if (bubble.hidden) setExpanded(false);
    const fragment = document.createDocumentFragment();
    for (const item of items) fragment.append(itemRow(item));
    rows.replaceChildren(fragment);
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
    setExpanded(panel.hidden);
    if (!panel.hidden) void loadList();
  });
  on(bubble, "keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
      toggle.focus({ preventScroll: true });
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
  on(window, "resize", positionComposer);

  function start() {
    document.body.append(host);
    void loadList();
  }
  if (document.body) start();
  else on(document, "DOMContentLoaded", start);

  return () => {
    controller.abort();
    if (frame) window.cancelAnimationFrame(frame);
    closeComposer(false);
    host.remove();
  };
}
