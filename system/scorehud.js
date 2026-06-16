/* ============================================================================
   WKS · The Vault — in-game score HUD
   Shows the player's live projected score + the current Top 3, top-right.
   Reveals itself once the room timer starts (window.__vault.elapsed() > 0).
   Requires leaderboard.js loaded first.
   ============================================================================ */
(function () {
  if (!window.WKSBoard) return;
  function init() {
  if (document.getElementById('score-hud')) return;
  const css = `
  .score-hud{position:fixed;top:64px;right:22px;z-index:40;width:200px;
    background:rgba(0,0,0,0.62);border:1px solid rgba(255,255,255,0.14);
    backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);
    font-family:var(--font-mono,monospace);color:var(--wks-white,#fff);
    opacity:0;transform:translateY(-6px);transition:opacity .5s,transform .5s;pointer-events:none;}
  .score-hud.show{opacity:1;transform:translateY(0);}
  .score-hud .sh-lab{display:block;font-size:9px;letter-spacing:.2em;text-transform:uppercase;color:var(--wks-gray-2,#8a8a8a);}
  .score-hud .sh-me{padding:12px 14px 11px;}
  .score-hud .sh-row{display:flex;justify-content:space-between;align-items:baseline;margin-top:7px;gap:8px;}
  .score-hud .sh-name{font-family:var(--font-body,sans-serif);font-weight:700;font-size:14px;letter-spacing:.02em;color:var(--wks-teal,#00F2FF);text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .score-hud .sh-score{font-weight:700;font-size:20px;color:var(--wks-yellow,#D1FA17);font-variant-numeric:tabular-nums;}
  .score-hud .sh-div{height:1px;background:rgba(255,255,255,0.1);}
  .score-hud .sh-top{padding:11px 14px 13px;}
  .score-hud .sh-top #sh-top-rows{margin-top:8px;display:flex;flex-direction:column;gap:6px;}
  .score-hud .sh-trow{display:flex;align-items:baseline;gap:8px;font-size:12px;}
  .score-hud .sh-tr{color:var(--wks-gray-2,#8a8a8a);width:14px;text-align:right;}
  .score-hud .sh-tn{font-family:var(--font-body,sans-serif);font-weight:700;color:var(--wks-white,#fff);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-transform:uppercase;letter-spacing:.02em;}
  .score-hud .sh-ts{color:var(--wks-gray-3,#bbb);font-variant-numeric:tabular-nums;}
  .score-hud .sh-trow.me .sh-tn{color:var(--wks-teal,#00F2FF);}
  .score-hud .sh-empty{font-size:11px;color:var(--wks-gray-2,#8a8a8a);letter-spacing:.06em;}
  @media (max-width:640px){ .score-hud{width:160px;top:58px;right:12px;} }
  `;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

  const hud = document.createElement('div');
  hud.className = 'score-hud'; hud.id = 'score-hud';
  hud.innerHTML =
    '<div class="sh-me"><span class="sh-lab">Your score · live</span>' +
    '<div class="sh-row"><span class="sh-name" id="sh-name">YOU</span><span class="sh-score" id="sh-score">—</span></div></div>' +
    '<div class="sh-div"></div>' +
    '<div class="sh-top"><span class="sh-lab">Top 3</span><div id="sh-top-rows"></div></div>';
  document.body.appendChild(hud);

  const nameEl = hud.querySelector('#sh-name');
  const scoreEl = hud.querySelector('#sh-score');
  const topRows = hud.querySelector('#sh-top-rows');
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let shown = false;
  function tick() {
    const v = window.__vault;
    const elapsed = (v && typeof v.elapsed === 'function') ? v.elapsed() : 0;
    if (!shown && elapsed > 0) { hud.classList.add('show'); shown = true; }
    nameEl.textContent = WKSBoard.getPlayer() || 'YOU';
    scoreEl.textContent = WKSBoard.computeScore(WKSBoard.getTime() + elapsed, WKSBoard.getHints()).toLocaleString();
  }
  async function refreshTop() {
    try {
      const rows = await WKSBoard.top(3);
      const me = WKSBoard.getUid();
      topRows.innerHTML = rows.length
        ? rows.map((r, i) => '<div class="sh-trow ' + (r.uid === me ? 'me' : '') + '">' +
            '<span class="sh-tr">' + (i + 1) + '</span>' +
            '<span class="sh-tn">' + esc(r.name) + '</span>' +
            '<span class="sh-ts">' + r.score.toLocaleString() + '</span></div>').join('')
        : '<div class="sh-empty">No times yet</div>';
    } catch (e) {}
  }
  setInterval(tick, 1000); tick();
  refreshTop(); setInterval(refreshTop, 15000);
  }
  if (document.body) init();
  else document.addEventListener('DOMContentLoaded', init);
})();
