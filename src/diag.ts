// Loading diagnostics: if anything fails or stalls during start-up, show it on screen
// so a player (or tester on a phone) can screenshot the reason instead of a frozen bar.
export const boot = { step: 'starting the game engine', last: Date.now(), done: false };

function show(msg: string) {
  const box = document.getElementById('loading');
  if (!box || boot.done) return;
  let p = box.querySelector<HTMLElement>('.err');
  if (!p) { p = document.createElement('p'); p.className = 'err'; box.firstElementChild?.appendChild(p); }
  p.textContent = msg;
}

export function installDiagnostics() {
  window.addEventListener('error', e => show(`Error while ${boot.step}: ${e.message || e.error}`));
  window.addEventListener('unhandledrejection', e => show(`Error while ${boot.step}: ${(e.reason && (e.reason.message || e.reason)) ?? 'unknown'}`));
  const t = window.setInterval(() => {
    if (boot.done) { clearInterval(t); return; }
    if (Date.now() - boot.last > 8000) {
      const gl = (() => { try { const c = document.createElement('canvas'); return c.getContext('webgl2') ? 'WebGL2' : c.getContext('webgl') ? 'WebGL1' : 'no WebGL'; } catch { return 'WebGL check failed'; } })();
      show(`Stuck while ${boot.step} (${gl}; ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '')}). Please screenshot this for Claude.`);
    }
  }, 2000);
}
export function step(name: string) { boot.step = name; boot.last = Date.now(); }
