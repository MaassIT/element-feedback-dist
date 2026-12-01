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
  font: normal 1rem/1.45 system-ui, sans-serif;
  color: #162538;
  color-scheme: light;
  --edge: max(.75rem, env(safe-area-inset-right));
  --bottom: max(.75rem, env(safe-area-inset-bottom));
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
button:focus-visible, textarea:focus-visible, input:focus-visible, ul:focus-visible {
  outline: 3px solid #145bab;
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
  position: absolute;
  right: 0;
  bottom: calc(100% + .5rem);
  width: min(24rem, calc(100vw - var(--edge) - .75rem));
  max-height: min(32rem, calc(100dvh - var(--bottom) - 4.25rem));
  padding: 1rem;
}
h2 { margin: 0 0 .65rem; font-size: 1.2rem; }
p { margin: .55rem 0; overflow-wrap: anywhere; }
p:empty { margin: 0; }
.hint, .meta { color: #3a526a; font-size: .875rem; }
ul { margin: 0; padding: 0; list-style: none; }
li { padding: .65rem 0; border-top: 1px solid #d5dfe8; }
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
.selection-label { font-weight: 700; color: #5e247a; }
fieldset { margin: 0 0 .75rem; padding: .35rem .65rem; border: 1px solid #bcc9d5; border-radius: .55rem; }
legend { padding: 0 .2rem; font-weight: 650; }
.choices { display: flex; flex-wrap: wrap; gap: .1rem .7rem; }
.choices label { display: inline-flex; gap: .35rem; align-items: center; min-height: 44px; cursor: pointer; }
.choices input { margin: 0; }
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
  outline: 3px solid #7d149d;
  box-shadow: 0 0 0 6px white, inset 0 0 0 3px white;
  background: #d84cff16;
}
.marker.selected {
  outline: 4px dashed #7d149d;
  box-shadow: 0 0 0 7px white, inset 0 0 0 3px white;
}
@media (forced-colors: active) {
  .marker, .marker.selected { outline-color: Highlight; }
  .marker::before { content: ""; position: absolute; inset: 0; border: 2px solid CanvasText; }
}
@media print { aside { display: none; } }
`;
