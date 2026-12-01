export const css = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  display: block !important;
  z-index: 2147483000 !important;
  pointer-events: none !important;
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
aside, dialog {
  font: normal 1rem/1.5 ui-sans-serif, system-ui, sans-serif;
  color: #162538;
  color-scheme: light;
  --edge: max(1rem, env(safe-area-inset-right));
  --bottom: max(1rem, env(safe-area-inset-bottom));
  --orange: #f47721;
  --ink: #202b37;
  --muted: #647384;
}
button, textarea, input { font: inherit; }
button {
  min-height: 44px;
  padding: .5rem .85rem;
  border: 1px solid #687c91;
  border-radius: .55rem;
  color: #162538;
  background: #fff;
  cursor: pointer;
  pointer-events: auto;
}
button:hover { background: #edf2f7; }
button[aria-disabled="true"] { cursor: wait; }
button:focus-visible, textarea:focus-visible, input:focus-visible, ul:focus-visible, li:focus-visible {
  outline: 3px solid #b95512;
  outline-offset: 3px;
}
.keyboard, .bubble {
  position: fixed;
  inset: auto var(--edge) var(--bottom) auto;
}
.keyboard { z-index: 1; }
.keyboard:not(:focus-visible) {
  width: 1px;
  height: 1px;
  min-height: 0;
  padding: 0;
  border: 0;
  clip-path: inset(50%);
  overflow: hidden;
  white-space: nowrap;
  pointer-events: none;
}
.bubble-toggle {
  border-radius: 999px;
  box-shadow: 0 4px 16px #13273c33;
}
.count {
  display: inline-block;
  min-width: 1.5rem;
  padding-inline: .25rem;
  border-radius: 999px;
  background: #e6eef7;
  font-weight: 650;
  text-align: center;
}
.panel, dialog {
  border: 1px solid #bcc9d5;
  border-radius: .75rem;
  background: #fff;
  box-shadow: 0 16px 48px #13273c44;
  overflow: auto;
  overscroll-behavior: contain;
  pointer-events: auto;
}
.panel {
  position: fixed;
  inset: 0 0 0 auto;
  width: min(27rem, 100vw);
  height: 100dvh;
  max-height: 100dvh;
  padding: max(1.25rem, env(safe-area-inset-top)) max(1.25rem, env(safe-area-inset-right)) max(1.25rem, env(safe-area-inset-bottom)) 1.25rem;
  border-radius: 0;
  border-block: 0;
  border-right: 0;
  display: flex;
  flex-direction: column;
  gap: .55rem;
}
h2 { margin: 0 0 .65rem; font-size: 1.2rem; }
.panel-heading { display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
.panel-heading h2 { margin: 0; font-size: 1.35rem; letter-spacing: -.025em; }
p { margin: .55rem 0; overflow-wrap: anywhere; }
p:empty { margin: 0; }
.hint, .meta { color: #3a526a; font-size: .875rem; }
ul { margin: .25rem 0 0; padding: 0; list-style: none; overflow: auto; overscroll-behavior: contain; }
li { position: relative; padding: .8rem .75rem; border: 1px solid #e0e5e9; border-radius: .75rem; margin-bottom: .65rem; background: #fff; }
li:hover { border-color: #e3a06f; }
.item-heading { display: flex; align-items: flex-start; gap: .6rem; }
.item-number { flex: 0 0 auto; display: inline-grid; place-items: center; min-width: 2rem; height: 2rem; padding: 0 .35rem; border-radius: 50%; background: var(--orange); color: #20170f; font-size: .78rem; font-weight: 800; }
.meta { color: var(--muted); font-size: .82rem; padding-top: .25rem; }
.show-item { min-height: 36px; margin-top: .65rem; padding: .35rem .7rem; color: #803c0e; border-color: #e5b28e; }
.pin-preference { display: flex; align-items: center; gap: .5rem; min-height: 44px; color: var(--muted); font-size: .9rem; }
.pin-preference select { padding: .4rem; font: inherit; }
.status-filters { display: flex; flex-wrap: wrap; gap: .35rem; }
.status-filters button { flex: 1; min-height: 44px; }
.status-filters button[aria-pressed="true"] { background: #873e10; color: white; }
li p { margin: 0; white-space: pre-wrap; }
li p + p { margin-top: .45rem; }
.answer {
  padding: .5rem .75rem;
  border-inline-start: 3px solid #375779;
  background: #edf3fa;
}
dialog {
  position: fixed;
  inset: var(--dock-top, 0) 0 0 var(--dock-left, 0);
  width: min(30rem, calc(100vw - 1.5rem));
  height: fit-content;
  max-height: calc(100dvh - 1.5rem);
  margin: var(--dock-margin, auto);
  padding: clamp(1rem, 4vw, 1.5rem);
}
dialog:not([open]) { display: none; }
dialog::backdrop { background: #081b3644; }
.context { margin-bottom: .85rem; }
.selection-label { font-weight: 700; color: #9c4b12; }
fieldset { margin: 0 0 .75rem; padding: .35rem .65rem; border: 1px solid #bcc9d5; border-radius: .55rem; }
legend { padding: 0 .2rem; font-weight: 650; }
.choices { display: flex; gap: .35rem; padding: .25rem; border-radius: .8rem; background: #f1f3f5; }
.choices label { position: relative; flex: 1; display: flex; align-items: center; justify-content: center; min-height: 44px; padding: .35rem .55rem; border-radius: .6rem; cursor: pointer; text-align: center; font-size: .9rem; }
.choices input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }
.choices label:has(input:checked) { background: #fff; color: #8d400c; box-shadow: 0 1px 5px #17253624; font-weight: 700; }
.choices label:has(input:focus-visible) { outline: 3px solid #b95512; outline-offset: 2px; }
.message { display: grid; gap: .35rem; font-weight: 650; }
textarea {
  width: 100%;
  min-height: 5rem;
  padding: .55rem;
  border: 1px solid #687c91;
  border-radius: .5rem;
  color: inherit;
  background: #fff;
  font-size: max(1rem, 16px);
  font-weight: normal;
  resize: vertical;
}
.actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .85rem; }
.primary { background: #18395c; color: #fff; border-color: #18395c; font-weight: 650; }
.primary:hover { background: #254f7a; }
.error { color: #9c2523; }
.success { color: #1b6545; }
.marker {
  position: fixed;
  pointer-events: none;
  border-radius: 3px;
  outline: 3px solid var(--orange);
  box-shadow: 0 0 0 5px #fff, inset 0 0 0 2px #fff;
  background: #f477211c;
}
.marker.selected {
  outline: 4px solid #c65a12;
  box-shadow: 0 0 0 6px white, inset 0 0 0 3px white;
}
.pin-layer { position: fixed; inset: 0; pointer-events: none; }
.pin-marker {
  position: fixed; width: 28px; height: 28px; min-height: 28px; padding: 0;
  display: grid; place-items: center;
  border: 2px solid #fff; border-radius: 50%; background: var(--orange);
  color: #20170f; font-size: .75rem; font-weight: 800; line-height: 1;
  pointer-events: auto; box-shadow: 0 2px 8px #17253655;
}
.pin-ring { position: fixed; pointer-events: none; border: 2px solid var(--orange); border-radius: 4px; background: #f477211a; }
@media (forced-colors: active) {
  .marker, .marker.selected { outline-color: Highlight; }
  .marker::before { content: ""; position: absolute; inset: 0; border: 2px solid CanvasText; }
}
@media print { aside { display: none; } }
`;
