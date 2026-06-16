/* ============================================================================
   WKS · The Vault — scoring + leaderboard
   ----------------------------------------------------------------------------
   Works in two modes, decided automatically:

   • LOCAL  (default) — scores live in this browser's localStorage. Zero setup,
     works on any host, but each player only sees their own history.

   • GLOBAL — if system/config.js fills in WKS_CONFIG.supabaseUrl + supabaseKey,
     scores are read/written to a shared Supabase table, so every player sees
     one ranking. See config.js for the 5-minute setup + the SQL to run.

   The game never needs to change — only config.js.
   ============================================================================ */
(function () {
  const K = {
    player: 'wks_player', hints: 'wks_hints', time: 'wks_time', done: 'wks_done',
    board: 'wks_board', last: 'wks_last', submitted: 'wks_submitted', uid: 'wks_uid',
  };
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ---- config / mode ---- */
  const CFG = (typeof window !== 'undefined' && window.WKS_CONFIG) || {};
  const REMOTE = !!(CFG.supabaseUrl && CFG.supabaseKey);
  const TABLE = CFG.table || 'scores';

  /* ---- player ---- */
  const sanitize = (name) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12);
  const setPlayer = (name) => { const n = sanitize(name); set(K.player, n); return n; };
  const getPlayer = () => get(K.player, '') || '';

  /* ---- persistent device identity (so replays on this device keep best only) ---- */
  function getUid() {
    let u = get(K.uid, '');
    if (!u) {
      u = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : ('u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
      set(K.uid, u);
    }
    return u;
  }

  /* ---- run lifecycle ---- */
  const startRun = () => { set(K.hints, '0'); set(K.time, '0'); set(K.done, '0'); set(K.submitted, ''); };
  const addHint = () => { const n = (parseInt(get(K.hints, '0'), 10) || 0) + 1; set(K.hints, String(n)); return n; };
  const getHints = () => parseInt(get(K.hints, '0'), 10) || 0;
  const getTime = () => parseFloat(get(K.time, '0')) || 0;
  const getDone = () => parseInt(get(K.done, '0'), 10) || 0;

  /* ---- scoring (higher = better) ---- */
  const BASE = 12000, PER_SECOND = 8, PER_HINT = 500, FLOOR = 100;
  const computeScore = (seconds, hints) =>
    Math.max(FLOOR, Math.max(0, BASE - Math.round(seconds * PER_SECOND) - (hints * PER_HINT)));

  const rankSort = (a, b) => (b.score - a.score) || (a.time - b.time) || (a.hints - b.hints);
  const sameEntry = (a, b) => a && b && a.name === b.name && a.time === b.time && a.hints === b.hints;

  /* ============================================================================
     STORAGE BACKEND
     ============================================================================ */
  function readLocal() { try { return JSON.parse(get(K.board, '[]')) || []; } catch (e) { return []; } }
  function writeLocal(board) { set(K.board, JSON.stringify(board.slice(-1000))); }

  // a run is "better" than another if higher score, or same score in less time
  const isBetter = (a, b) => !b || a.score > b.score || (a.score === b.score && a.time < b.time);
  // collapse to one row per uid (best kept) — defends against any stray duplicates
  function dedupeByUid(rows) {
    const m = new Map();
    for (const r of rows) {
      const k = r.uid || ('anon:' + r.name + ':' + r.time + ':' + r.hints);
      if (isBetter(r, m.get(k))) m.set(k, r);
    }
    return [...m.values()];
  }

  // remote (Supabase REST). Falls back to local cache on any failure.
  const rBase = () => CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/' + TABLE;
  function rHeaders() { return { 'apikey': CFG.supabaseKey, 'Authorization': 'Bearer ' + CFG.supabaseKey, 'Content-Type': 'application/json' }; }
  async function remoteExisting(uid) {
    const res = await fetch(rBase() + '?uid=eq.' + encodeURIComponent(uid) + '&select=score,time,hints', { headers: rHeaders() });
    if (!res.ok) throw new Error('read ' + res.status);
    const rows = await res.json();
    return rows[0] || null;
  }
  async function remoteUpsert(entry) {
    // upsert keyed on uid — one row per player, we only call this when it's an improvement
    const res = await fetch(rBase() + '?on_conflict=uid', {
      method: 'POST',
      headers: Object.assign(rHeaders(), { 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ uid: entry.uid, name: entry.name, score: entry.score, time: entry.time, hints: entry.hints }),
    });
    if (!res.ok) throw new Error('upsert ' + res.status);
  }
  async function remoteTop(n) {
    const url = rBase() + '?select=uid,name,score,time,hints,created_at&order=score.desc,time.asc&limit=' + (n || 200);
    const res = await fetch(url, { headers: rHeaders() });
    if (!res.ok) throw new Error('top ' + res.status);
    const rows = await res.json();
    return rows.map(r => ({ uid: r.uid, name: r.name, score: r.score, time: r.time, hints: r.hints, date: r.created_at ? Date.parse(r.created_at) : 0 }));
  }

  // short cache so the live HUD doesn't hammer the network
  let _cache = { at: 0, rows: null };
  async function getBoard(force) {
    if (!REMOTE) return dedupeByUid(readLocal());
    if (!force && _cache.rows && (Date.now() - _cache.at) < 12000) return _cache.rows;
    try { const rows = dedupeByUid(await remoteTop(200)); _cache = { at: Date.now(), rows }; writeLocal(rows); return rows; }
    catch (e) { return _cache.rows || dedupeByUid(readLocal()); }   // graceful fallback
  }

  /* ---- submit the current run, keeping only this player's BEST, return placement ---- */
  async function submit() {
    const uid = getUid();
    const name = getPlayer() || 'ANONYMOUS';
    const time = Math.round(getTime());
    const hints = getHints();
    const score = computeScore(time, hints);
    const entry = { uid, name, score, time, hints, date: Date.now() };
    set(K.last, JSON.stringify(entry));

    let board;
    if (REMOTE) {
      let existing = null;
      try { existing = await remoteExisting(uid); } catch (e) {}
      if (isBetter(entry, existing)) { try { await remoteUpsert(entry); } catch (e) {} }
      board = await getBoard(true);
      if (!board.some(e => e.uid === uid)) board = board.concat([entry]);   // optimistic if read lagged
    } else {
      board = readLocal();
      const i = board.findIndex(e => e.uid === uid);
      if (i < 0) board.push(entry);
      else if (isBetter(entry, board[i])) board[i] = entry;
      writeLocal(board);
      board = dedupeByUid(board);
    }
    board = board.slice().sort(rankSort);
    const mine = board.find(e => e.uid === uid) || entry;
    const rank = board.findIndex(e => e.uid === uid) + 1;
    return Object.assign({}, mine, { rank: rank || board.length, total: board.length, justSet: isBetter(entry, null) });
  }
  const lastRun = () => { try { return JSON.parse(get(K.last, 'null')); } catch (e) { return null; } };

  async function top(n) { const b = (await getBoard(false)).slice().sort(rankSort); return b.slice(0, n || 10); }

  const fmtTime = (seconds) => {
    const s = Math.max(0, Math.round(seconds));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };

  window.WKSBoard = {
    setPlayer, getPlayer, sanitize, getUid,
    startRun, addHint, getHints, getTime, getDone,
    computeScore, submit, lastRun, top, fmtTime,
    mode: REMOTE ? 'global' : 'local', sameEntry,
  };
})();
