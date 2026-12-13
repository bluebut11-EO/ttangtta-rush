/* Ttangtta Rush / 땅따 러시 — 게임 본체 (규칙, 봇, 2.5D 그리기, 화면, 원정, 저장) */
(() => {
'use strict';
const TT = window.TT, R = TT.RULES, AU = TT.Audio, t = TT.t, L = TT.L, josa = TT.josa;
const { PALETTE, SKINS, TRAILS, BOT_NAMES, PATS, MISSIONS, REGIONS, STAGES, STORY, CAST, PERSONAS } = TT;
const W = R.GRID_W, H = R.GRID_H, N = W * H;
for (const st of STAGES){ // rules.js 의 난이도 수치를 스테이지에 붙임
  const b = TT.STAGE_BALANCE[st.id] || {};
  if (b.n != null) st.goal.n = b.n;
  st.star3 = b.star3 ?? 15; st.speedMul = b.speed ?? 1; st.aggrMul = b.aggr ?? 1;
}
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // right, down, left, up

/* ================= profile (local save) ================= */
const KEY = 'ttangtta-rush-v1'; // 키는 그대로 두고 새 항목만 추가 (이전 저장 데이터 호환)
const DEF = { coins:0, xp:0, level:1, skin:0, owned:[0], best:0, games:0, kills:0, wins:0,
  streak:0, lastDay:'', daily:null, sound:true, tutorial:0,
  ver:2, lang:'en', musicVol:0.7, sfxVol:0.8, vibe:true, trail:'basic', gemsTotal:0, introSeen:false,
  camp:{ stars:{}, seen:{}, done:false } };
let P = load();
function load(){
  const base = JSON.parse(JSON.stringify(DEF));
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){ s = null; }
  if (s && typeof s === 'object') Object.assign(base, s);
  return migrate(base);
}
function migrate(p){
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  if (!Array.isArray(p.owned)) p.owned = [0];
  p.owned = p.owned.filter(k => Number.isInteger(k) && k >= 0 && k < SKINS.length);
  if (!p.owned.includes(0)) p.owned.unshift(0);
  if (!Number.isInteger(p.skin) || !p.owned.includes(p.skin)) p.skin = 0;
  if (!p.camp || typeof p.camp !== 'object') p.camp = { stars:{}, seen:{}, done:false };
  if (!p.camp.stars || typeof p.camp.stars !== 'object') p.camp.stars = {};
  if (!p.camp.seen || typeof p.camp.seen !== 'object') p.camp.seen = {};
  p.coins = num(p.coins, 0); p.xp = num(p.xp, 0); p.level = Math.max(1, num(p.level, 1));
  p.musicVol = Math.min(1, Math.max(0, num(p.musicVol, .7))); p.sfxVol = Math.min(1, Math.max(0, num(p.sfxVol, .8)));
  if (p.lang !== 'ko' && p.lang !== 'en') p.lang = 'en';
  if (!TRAILS.some(x => x.id === p.trail)) p.trail = 'basic';
  p.ver = 2;
  return p;
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(P)); } catch(e){} }
TT.lang = P.lang;
function dayStr(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
const today = () => dayStr(new Date());
const yesterday = () => { const d = new Date(); d.setDate(d.getDate()-1); return dayStr(d); };
const xpNeed = lv => R.XP.NEED_BASE + R.XP.NEED_STEP * (lv - 1);

function ensureDaily(){
  const d = today();
  if (P.daily && P.daily.date === d && Array.isArray(P.daily.ms) && P.daily.ms.every(m => MISSIONS[m.t])) return;
  let seed = 0; for (const ch of d) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const next = () => (seed = (seed * 1103515245 + 12345) >>> 0) >>> 8;
  const pool = Object.keys(MISSIONS), ms = [];
  for (let k = 0; k < 3; k++){
    const tp = pool.splice(next() % pool.length, 1)[0], m = MISSIONS[tp];
    ms.push({ t:tp, target: m.targets[next() % m.targets.length], prog:0, done:false });
  }
  P.daily = { date:d, ms }; save();
}
const missionText = m => L(MISSIONS[m.t].txt)(m.target);

/* campaign helpers */
const starsOf = st => P.camp.stars[st.id] || 0;
const totalStars = () => STAGES.reduce((s, st) => s + starsOf(st), 0);
const stageOpen = k => k === 0 || starsOf(STAGES[k-1]) > 0;
const nextStage = () => { for (let k = 0; k < STAGES.length; k++) if (!starsOf(STAGES[k])) return k; return -1; };
const castName = key => key === '나' ? t('you') : L(CAST[key].name);
const trailOpen = tr => totalStars() >= tr.stars;
function grantSkins(){ // 조건을 채운 스킨을 자동으로 넣어 줌. 새로 열린 번호 목록을 돌려줌
  const got = [], st = totalStars();
  SKINS.forEach((s, k) => {
    if (P.owned.includes(k)) return;
    const ok = s.ending ? P.camp.done : s.stars ? st >= s.stars : (s.lv && s.lv <= P.level);
    if (ok){ P.owned.push(k); got.push(k); }
  });
  return got;
}

/* ================= helpers ================= */
const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const turn = (d, s) => (d + s + 4) & 3;
function srand(seed){ let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hashStr(str){ let h = 2166136261; for (const c of str){ h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const easeBack = k => { const c = 1.9; k -= 1; return 1 + (c + 1) * k * k * k + c * k * k; };
function sfx(n, x){ AU.sfx(n, x); }
function buzz(ms){ if (!P.vibe) return; try { navigator.vibrate && navigator.vibrate(ms); } catch(e){} }
function applyAudio(){ AU.setVolume({ music:P.musicVol, sfx:P.sfxVol, muted:!P.sound }); }

/* ================= match ================= */
let G = null, CLOCK = 0;

function makeEnt(id, o){
  const pr = o.persona ? PERSONAS[o.persona] : null, B = R.BOT;
  const ai = pr
    ? { aggr:pr.aggr, greed:pr.greed, maxTrail:pr.maxTrail + rnd(5), wander:pr.wander, hunt:pr.hunt }
    : { aggr:B.AGGR_MIN + Math.random()*B.AGGR_VAR,
        greed:B.GREED_MIN + Math.random()*B.GREED_VAR + Math.min(B.GREED_LEVEL_CAP, (P.level-1)*B.GREED_PER_LEVEL),
        maxTrail:B.TRAIL_MIN + rnd(B.TRAIL_VAR), wander:B.WANDER, hunt:B.HUNT_RANGE };
  Object.assign(ai, { mode:'exit', s:0, legA:4, legB:4, side:1 });
  return { id, col:PALETTE[o.col], colIdx:o.col, pat:o.pat || 'none', name:o.name, nameKey:o.nameKey || null, isPlayer:!!o.isPlayer,
    acc:o.acc || null, rival:!!o.rival, x:0, y:0, md:0, q:[], prog:0, speed:o.speed, alive:false, trailCells:[], trailFrom:0,
    kills:0, respawn:0, deathArea:0, combo:0, lastCap:-99, bestCombo:0, spawnT:0, turnT:-9, ai };
}

function demoRegion(){ const k = nextStage(); return k < 0 ? rnd(REGIONS.length) : STAGES[k].region; }
function freeRegion(){ const open = REGIONS.map((r, i) => i).filter(i => stageOpen(STAGES.findIndex(s => s.region === i))); return open[rnd(open.length)] || 0; }

function newMatch(mode, stage){
  stage = stage || null;
  const region = REGIONS[stage ? stage.region : mode === 'demo' ? demoRegion() : freeRegion()];
  const g = {
    mode, stage, region, owner:new Uint8Array(N), trail:new Uint8Array(N), block:new Uint8Array(N), rise:new Float32Array(N),
    counts:new Int32Array(16), vis:new Uint8Array(N), q:new Int32Array(N), vis2:new Uint8Array(N), q2:new Int32Array(N),
    fd:new Int8Array(N), dist:new Int16Array(N),
    ents:[], player:null, time:0, countdown: mode === 'play' ? R.COUNTDOWN_SEC : 0, over:false, paused:false,
    parts:[], floats:[], rings:[], shake:0, camX:W/2, camY:H/2, zoom:1, kick:0, endDelay:-1, conquer:false, lastTick:-1,
    follow:0, deathReason:'', killerName:null, gems:[], gemT:0, gemsGot:0, peak:0, goalShown:false, tut:null, rival:null,
    intensity:1, warn:0
  };
  G = g;
  const btype = (mode === 'demo' || stage) ? region.block : null;
  if (btype) makeBlocks(g, btype, stage ? hashStr(stage.id) : rnd(1e9));
  g.gemMax = stage ? (stage.gems ? R.GEM_COUNT_STAGE : 2) : mode === 'demo' ? 3 : R.GEM_COUNT_FREE;
  const sm = region.speedMul || 1, used = new Set();
  if (mode === 'play'){
    const sk = SKINS[P.skin] || SKINS[0];
    const p = makeEnt(1, { col:sk.col, pat:sk.pat, name:t('you'), nameKey:'나', isPlayer:true, acc:'beret', speed:R.PLAYER_SPEED * sm });
    g.ents.push(p); g.player = p; used.add(sk.col);
  }
  const specs = [];
  if (stage){
    for (const nm of (stage.cast || [])) specs.push({ key:nm });
    if (stage.rival) specs.push({ key:stage.rival, rival:true });
    for (const pr of stage.bots) specs.push({ persona:pr });
  } else while (specs.length < R.PLAYERS - (g.player ? 1 : 0)) specs.push({});
  const pool = BOT_NAMES.filter(n => !(stage && Object.values(CAST).some(c => c.name.ko === n.ko))).sort(() => Math.random() - .5);
  for (const s of specs){
    const c0 = s.key ? CAST[s.key] : null;
    let c = c0 ? c0.pal : undefined;
    if (c === undefined || used.has(c)){ do { c = rnd(10); } while (used.has(c)); }
    used.add(c);
    const persona = c0 ? c0.persona : s.persona;
    const pr = persona ? PERSONAS[persona] : null;
    const base = pr ? pr.speed : R.BOT_SPEED + Math.random() * R.BOT_SPEED_JITTER;
    const nm = c0 ? c0.name : pool.pop();
    const e = makeEnt(g.ents.length + 1, { col:c, pat: c0 ? 'none' : PATS[rnd(4)], name:L(nm), nameKey: s.key || null, persona,
      acc: c0 ? c0.acc : null, rival: !!s.rival, speed: base * (stage ? stage.speedMul : 1) * sm });
    if (!stage && mode === 'play' && !pr) e.speed = base * sm;
    if (stage) e.ai.aggr = Math.min(1, e.ai.aggr * stage.aggrMul);
    g.ents.push(e); if (s.rival) g.rival = e;
  }
  for (const e of g.ents) spawn(e);
  fillGems(true);
  if (mode === 'play' && ((stage && stage.tutorial) || (!stage && P.tutorial < 2))) g.tut = { phase:0, t:0 };
  const f = g.player || g.ents[0];
  g.camX = f.x + .5; g.camY = f.y + .5;
  return g;
}

function makeBlocks(g, type, seed){
  const r = srand(seed), B = g.block, code = { rock:1, hole:2, lava:3, cloud:4 }[type];
  const put = (x, y) => { if (x >= 3 && y >= 3 && x < W-3 && y < H-3) B[y*W + x] = code; };
  const ell = (cx, cy, rx, ry) => { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if (x*x/(rx*rx+.5) + y*y/(ry*ry+.5) <= 1) put(cx+x, cy+y); };
  const blob = (cx, cy, n) => { let x = cx, y = cy; for (let k = 0; k < n; k++){ put(x, y); const d = (r()*4)|0; x += DX[d]; y += DY[d]; } };
  if (type === 'rock') for (let k = 0; k < 10; k++) blob(6 + ((r()*(W-12))|0), 6 + ((r()*(H-12))|0), 5 + ((r()*6)|0));
  else if (type === 'hole'){ ell(W/2|0, H/2|0, 6, 4); for (let k = 0; k < 3; k++) ell(9 + ((r()*(W-18))|0), 9 + ((r()*(H-18))|0), 2 + ((r()*2)|0), 1 + ((r()*2)|0)); }
  else if (type === 'lava') for (let k = 0; k < 7; k++) blob(7 + ((r()*(W-14))|0), 7 + ((r()*(H-14))|0), 8 + ((r()*8)|0));
  else if (type === 'cloud'){ for (let k = 0; k < 6; k++){ const a = k/6*Math.PI*2 + r()*.4, d = 15 + r()*6; ell((W/2 + Math.cos(a)*d)|0, (H/2 + Math.sin(a)*d)|0, 2 + ((r()*2)|0), 2 + ((r()*1.5)|0)); } ell(W/2|0, H/2|0, 2, 2); }
}

function setOwner(i, id){
  const g = G, p = g.owner[i]; if (p === id) return;
  if (p) g.counts[p]--; g.owner[i] = id; if (id) g.counts[id]++;
}
const pass = (x, y) => inb(x, y) && !G.block[y*W + x];

function spawn(e){
  const g = G; let cx = W/2|0, cy = H/2|0, ok = false;
  for (let tr = 0; tr < 600 && !ok; tr++){
    cx = 5 + rnd(W - 10); cy = 5 + rnd(H - 10); ok = true;
    for (let dy = -R.SPAWN_CLEAR; dy <= R.SPAWN_CLEAR && ok; dy++) for (let dx = -R.SPAWN_CLEAR; dx <= R.SPAWN_CLEAR; dx++){
      const i = (cy+dy)*W + cx+dx; if (g.owner[i] || g.trail[i] || g.block[i]) { ok = false; break; }
    }
    if (ok && tr < 450) for (const o of g.ents) if (o !== e && o.alive && Math.abs(o.x-cx) + Math.abs(o.y-cy) < R.SPAWN_MIN_DIST){ ok = false; break; }
  }
  const rr = R.SPAWN_RADIUS;
  for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++){
    if (Math.abs(dx) === rr && Math.abs(dy) === rr) continue;
    const i = (cy+dy)*W + cx+dx; if (g.block[i]) continue;
    setOwner(i, e.id); g.rise[i] = CLOCK + (Math.abs(dx) + Math.abs(dy)) * .04;
  }
  e.x = cx; e.y = cy; e.prog = 0; e.alive = true; e.trailCells = []; e.q = [];
  e.md = rnd(4); e.spawnT = CLOCK; e.combo = 0;
  e.ai.mode = 'exit'; e.ai.s = 0;
}

/* ---------- core rules ---------- */
function step(e){
  const g = G;
  if (!pass(e.x + DX[e.md], e.y + DY[e.md])){
    // 벽과 바위는 친절하게: 부딪치면 옆으로 미끄러짐
    const opts = [turn(e.md, 1), turn(e.md, -1)].filter(d => pass(e.x + DX[d], e.y + DY[d]));
    if (!opts.length && !e.trailCells.length && pass(e.x - DX[e.md], e.y - DY[e.md])) opts.push((e.md + 2) & 3);
    const ok = opts.filter(d => g.trail[(e.y + DY[d])*W + e.x + DX[d]] !== e.id);
    const qd = e.q.find(d => ok.includes(d));
    e.md = qd ?? ok[0] ?? opts[0] ?? e.md; e.q = []; e.turnT = CLOCK;
  }
  const nx = e.x + DX[e.md], ny = e.y + DY[e.md];
  if (!pass(nx, ny)){ kill(e, null, inb(nx, ny) ? 'block' : 'wall'); return; }
  const from = e.y*W + e.x;
  e.x = nx; e.y = ny;
  if (!e.trailCells.length) e.trailFrom = from;
  const i = ny*W + nx, tr = g.trail[i];
  if (tr){
    if (tr === e.id){ kill(e, null, 'own'); return; }
    const v = g.ents[tr-1]; if (v.alive) kill(v, e, 'cut');
  }
  if (g.owner[i] !== e.id){ g.trail[i] = e.id; e.trailCells.push(i); }
  else if (e.trailCells.length) capture(e);
  if (!e.alive) return;
  if (e.isPlayer){
    const k = g.gems.findIndex(m => m.i === i);
    if (k >= 0) collectGem(g.gems.splice(k, 1)[0]);
  }
  if (e.isPlayer && !g.autopilot){
    if (e.q.length){ const d = e.q.shift(); if (d !== ((e.md+2)&3) && d !== e.md){ e.md = d; e.turnT = CLOCK; if (g.tut) g.tut.turned = true; } }
  } else { const old = e.md; botThink(e); if (e.md !== old) e.turnT = CLOCK; }
}

function capture(e){
  const g = G, id = e.id, before = g.counts[id], own = g.owner, blk = g.block, rise = g.rise, hx = e.x, hy = e.y;
  const setR = i => {
    if (own[i] === id) return; setOwner(i, id);
    rise[i] = CLOCK + Math.min(45, Math.abs(i % W - hx) + Math.abs(((i / W) | 0) - hy)) * R.TILE_WAVE_SEC;
  };
  for (const c of e.trailCells){ if (g.trail[c] === id) g.trail[c] = 0; setR(c); }
  e.trailCells = [];
  // 지도 가장자리에서 '내 땅이 아닌 칸'을 따라 채우기 → 닿지 못한 곳은 감싸인 곳
  const vis = g.vis, q = g.q; vis.fill(0);
  let qh = 0, qt = 0;
  const push = i => { if (!vis[i] && own[i] !== id){ vis[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++){ push(x); push((H-1)*W + x); }
  for (let y = 0; y < H; y++){ push(y*W); push(y*W + W-1); }
  while (qh < qt){
    const i = q[qh++], x = i % W;
    if (x > 0) push(i-1); if (x < W-1) push(i+1);
    if (i >= W) push(i-W); if (i < N-W) push(i+W);
  }
  for (let i = 0; i < N; i++) if (!vis[i] && own[i] !== id && !blk[i]) setR(i);
  const gained = g.counts[id] - before;
  for (const o of g.ents) if (o !== e && o.alive && g.counts[o.id] === 0) kill(o, e, 'land');
  for (let k = g.gems.length - 1; k >= 0; k--){
    const gm = g.gems[k]; if (own[gm.i] !== id) continue;
    g.gems.splice(k, 1); if (e.isPlayer) collectGem(gm); else burst(gm.i % W, (gm.i / W) | 0, '#FFD43B', 6);
  }
  if (!e.isPlayer) return;
  const pct = gained / N * 100;
  if (g.time - e.lastCap < R.COMBO_WINDOW && gained >= R.COMBO_MIN_CELLS) e.combo++; else e.combo = 1;
  e.lastCap = g.time; e.bestCombo = Math.max(e.bestCombo, e.combo);
  g.peak = Math.max(g.peak, g.counts[id] / N * 100);
  const big = pct >= R.BIG_CAPTURE_PCT, huge = pct >= R.HUGE_CAPTURE_PCT;
  floatText(e.x+.5, e.y-.4, '+' + pct.toFixed(1) + '%', e.col.d, pct > 2);
  if (e.combo >= 2) floatText(e.x+.5, e.y-1.6, t('fCombo', e.combo), '#C98F0C', true, .25);
  if (huge) banner(t('bHuge'), 'sun'); else if (big) floatText(e.x+.5, e.y-2.6, t('bBig'), '#E5394F', true, .1);
  burst(e.x, e.y, e.col.c, Math.min(40, 10 + Math.floor(gained/5)), true);
  ring(e.x + .5, e.y + .5, e.col.c, Math.min(14, 1.5 + Math.sqrt(gained) * .45));
  sfx('cap', 1 + pct);
  if (big){ g.shake = Math.max(g.shake, huge ? 9 : 5); g.kick = huge ? .08 : .045; buzz(huge ? 40 : 20); AU.accent(huge ? 2 : 1); }
  if (g.counts[id] / N >= R.CONQUER_RATIO) g.conquer = true;
  if (g.tut && g.tut.phase <= 2){ g.tut.phase = 3; g.tut.t = 0; }
}

function kill(v, killer, reason){
  const g = G; if (!v.alive) return;
  v.alive = false; v.deathArea = g.counts[v.id]; v.deathT = g.time;
  for (const c of v.trailCells) if (g.trail[c] === v.id) g.trail[c] = 0;
  v.trailCells = [];
  for (let i = 0; i < N; i++) if (g.owner[i] === v.id) g.owner[i] = 0;
  g.counts[v.id] = 0;
  burst(v.x, v.y, v.col.c, 26, true); ring(v.x + .5, v.y + .5, v.col.c, 4);
  if (killer){
    killer.kills++;
    if (killer.isPlayer){
      floatText(v.x+.5, v.y-.4, t('fCut'), '#E5394F', true); sfx('kill'); g.shake = Math.max(g.shake, 7); buzz(30);
      if (v.rival) banner(t('bRivalOut', v.name), 'red');
    }
  }
  if (v.isPlayer){
    g.deathReason = reason; g.killerName = killer ? killer.name : null;
    sfx('die'); g.shake = 12; buzz([40,40,80]); g.endDelay = R.PLAYER_DEATH_DELAY;
  } else v.respawn = R.BOT_RESPAWN + Math.random() * R.BOT_RESPAWN_JITTER;
}

function headCollisions(){
  const es = G.ents;
  for (let a = 0; a < es.length; a++) for (let b = a+1; b < es.length; b++){
    const A = es[a], B = es[b];
    if (!A.alive || !B.alive || A.x !== B.x || A.y !== B.y) continue;
    const la = A.trailCells.length, lb = B.trailCells.length;
    if (la > lb) kill(A, B, 'head'); else if (lb > la) kill(B, A, 'head');
    else { kill(A, null, 'head'); kill(B, null, 'head'); }
  }
}

/* ---------- gems (별 조각) ---------- */
function fillGems(all){
  const g = G;
  while (g.gems.length < g.gemMax){
    let placed = false;
    for (let tr = 0; tr < 80; tr++){
      const x = 3 + rnd(W-6), y = 3 + rnd(H-6), i = y*W + x;
      if (g.owner[i] || g.trail[i] || g.block[i] || g.gems.some(m => m.i === i)) continue;
      g.gems.push({ i, t0:CLOCK }); placed = true; break;
    }
    if (!all || !placed) break;
  }
}
function updateGems(dt){
  const g = G; if (g.gems.length >= g.gemMax) return;
  g.gemT -= dt; if (g.gemT > 0) return;
  g.gemT = R.GEM_RESPAWN_SEC; fillGems(false);
}
function collectGem(gm){
  const g = G, x = gm.i % W, y = (gm.i / W) | 0;
  g.gemsGot++; sfx('gem'); buzz(12);
  burst(x, y, '#FFD43B', 14, true); ring(x + .5, y + .5, '#FFC83D', 2.5);
  floatText(x + .5, y - .6, t('fShard'), '#C98F0C', false);
}

/* ---------- bots ---------- */
function bfs(b, pred, maxD){
  const g = G, vis = g.vis2, q = g.q2, fd = g.fd, dist = g.dist, blk = g.block;
  vis.fill(0); vis[b.y*W + b.x] = 1;
  let qh = 0, qt = 0; const back = (b.md + 2) & 3;
  for (let d = 0; d < 4; d++){
    if (d === back && b.trailCells.length) continue;
    const nx = b.x + DX[d], ny = b.y + DY[d]; if (!inb(nx, ny)) continue;
    const i = ny*W + nx; if (g.trail[i] === b.id || blk[i]) continue;
    vis[i] = 1; fd[i] = d; dist[i] = 1; if (pred(i)) return d; q[qt++] = i;
  }
  while (qh < qt){
    const i = q[qh++]; if (dist[i] >= maxD) continue;
    const x = i % W, y = (i / W) | 0;
    for (let d = 0; d < 4; d++){
      const nx = x + DX[d], ny = y + DY[d]; if (!inb(nx, ny)) continue;
      const j = ny*W + nx; if (vis[j] || g.trail[j] === b.id || blk[j]) continue;
      vis[j] = 1; fd[j] = fd[i]; dist[j] = dist[i] + 1;
      if (pred(j)) return fd[j]; q[qt++] = j;
    }
  }
  return -1;
}
function danger(b){
  if (!b.trailCells.length) return false;
  for (const o of G.ents){
    if (o === b || !o.alive) continue;
    if (Math.abs(o.x-b.x) + Math.abs(o.y-b.y) <= R.BOT.DANGER_DIST) return true;
    const tc = b.trailCells;
    for (let k = 0; k < tc.length; k += 2){ const c = tc[k]; if (Math.abs(o.x - c % W) + Math.abs(o.y - ((c / W) | 0)) <= 2) return true; }
  }
  return false;
}
function safe(b, d){ const nx = b.x + DX[d], ny = b.y + DY[d]; return pass(nx, ny) && G.trail[ny*W + nx] !== b.id; }
function botThink(b){
  const g = G, ai = b.ai, home = g.owner[b.y*W + b.x] === b.id, tl = b.trailCells.length;
  let want = b.md;
  if (home){
    if (ai.mode !== 'hunt'){ ai.mode = 'exit'; ai.s = 0; if (Math.random() < ai.wander) want = turn(b.md, Math.random() < .5 ? 1 : -1); }
  } else {
    ai.s++;
    if (ai.mode === 'exit'){
      if (ai.s === 1){
        ai.legA = 2 + rnd(Math.max(2, Math.round(6*ai.greed)));
        ai.legB = 2 + rnd(Math.max(2, Math.round(6*ai.greed)));
        ai.side = Math.random() < .5 ? 1 : -1;
      }
      if (ai.s === ai.legA) want = turn(b.md, ai.side);
      else if (ai.s === ai.legA + ai.legB){ want = turn(b.md, ai.side); ai.mode = 'home'; }
    }
    if (tl > ai.maxTrail || danger(b)) ai.mode = 'home';
  }
  const isEnemyTrail = i => g.trail[i] && g.trail[i] !== b.id;
  if (ai.mode === 'hunt'){
    const d = bfs(b, isEnemyTrail, ai.hunt);
    if (d >= 0) want = d; else ai.mode = home ? 'exit' : 'home';
  } else if (ai.mode !== 'home' && tl < 6 && Math.random() < ai.aggr * .5){
    const d = bfs(b, isEnemyTrail, ai.hunt - 1);
    if (d >= 0){ ai.mode = 'hunt'; want = d; }
  }
  if (b.isPlayer && g.gems.length && ai.mode !== 'home' && tl < 10){ // 자동 테스트용 플레이어: 별 조각도 줍기
    const gi = new Set(g.gems.map(m => m.i)); const d = bfs(b, i => gi.has(i), 12); if (d >= 0) want = d;
  }
  if (ai.mode === 'home' && !home){ const d = bfs(b, i => g.owner[i] === b.id, 400); if (d >= 0) want = d; }
  if (!safe(b, want)){
    const opts = [turn(want,1), turn(want,-1), (want+2)&3].filter(d => d !== ((b.md+2)&3) || !tl);
    for (const d of opts) if (safe(b, d)){ want = d; break; }
  }
  b.md = want;
}

/* ---------- fx ---------- */
function burst(x, y, col, n, confetti){
  const g = G; if (g.parts.length > 320) return;
  for (let k = 0; k < n; k++){
    const a = Math.random()*Math.PI*2, s = 2 + Math.random()*6;
    g.parts.push({ x:x+.5, y:y+.5, vx:Math.cos(a)*s, vy:Math.sin(a)*s - 3, life:.6 + Math.random()*.5, t:0, col,
      sz:.16 + Math.random()*.2, rot:Math.random()*6, vr:(Math.random()-.5)*14, sh: confetti && k % 3 === 0 ? 1 : 0 });
  }
}
function ring(x, y, col, r){ G.rings.push({ x, y, col, r, t:0, life:.55 }); }
function floatText(x, y, txt, col, big, delay=0){ G.floats.push({ x, y, txt, col, big, t:-delay, life:1.2 }); }
let bannerTO = 0;
function banner(txt, cls){
  const b = $('banner'); b.textContent = txt; b.className = cls || ''; b.hidden = false;
  void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerTO); bannerTO = setTimeout(() => { b.hidden = true; }, 1850);
}
function updateFx(dt){
  const g = G;
  for (const p of g.parts){ p.t += dt; p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 12*dt; p.vx *= .96; p.rot += p.vr*dt; }
  g.parts = g.parts.filter(p => p.t < p.life);
  for (const f of g.floats) f.t += dt;
  g.floats = g.floats.filter(f => f.t < f.life);
  for (const r of g.rings) r.t += dt;
  g.rings = g.rings.filter(r => r.t < r.life);
  g.shake = Math.max(0, g.shake - dt*30);
  g.kick = Math.max(0, g.kick - dt*.25);
  // 트레일 꾸미기 입자
  const p = g.player;
  if (p && p.alive && p.trailCells.length && (P.trail === 'comet' || P.trail === 'sparkle') && g.parts.length < 300 && Math.random() < .6){
    const hx = p.x + DX[p.md]*p.prog, hy = p.y + DY[p.md]*p.prog;
    g.parts.push({ x:hx+.5 + (Math.random()-.5)*.4, y:hy+.5 + (Math.random()-.5)*.4, vx:-DX[p.md]*1.5, vy:-DY[p.md]*1.5, life:.5, t:0,
      col: P.trail === 'comet' ? p.col.l : '#FFFFFF', sz:.14 + Math.random()*.12, rot:0, vr:4, sh: P.trail === 'sparkle' ? 2 : 0, ng:1 });
  }
}

/* ---------- loop ---------- */
function update(dt){
  const g = G; if (g.paused || g.over) return;
  CLOCK += dt;
  if (g.countdown > 0){
    const prev = Math.ceil(g.countdown); g.countdown -= dt; const now = Math.ceil(g.countdown);
    if (g.countdown <= 0){ showCount(t('fStart')); sfx('go'); setTimeout(() => { if (G === g) showCount(''); }, 600); }
    else if (now !== prev || !$('count').textContent){ showCount(String(now)); sfx('count'); }
    updateFx(dt); return;
  }
  g.time += dt;
  if (g.mode === 'play'){
    if (g.conquer){ endRound('conquer'); return; }
    if (g.player.alive && g.time >= R.ROUND_SEC){ endRound('time'); return; }
    const left = R.ROUND_SEC - g.time;
    const lv = left <= R.FINAL_SEC ? 3 : left <= R.HURRY_SEC ? 2 : 1;
    if (lv !== g.intensity && g.player.alive){ if (lv === 2) banner(t('bHurry'), 'red'); g.intensity = lv; AU.setIntensity(lv); }
    const lt = Math.ceil(left);
    if (lt <= R.FINAL_SEC && lt !== g.lastTick && g.player.alive){ g.lastTick = lt; sfx('tick'); }
    if (!g.player.alive){ g.endDelay -= dt; if (g.endDelay <= 0){ endRound('dead'); return; } }
    tutorial(dt);
    if (g.stage && !g.goalShown && ['area','gems','kills','survive'].includes(g.stage.goal.t) && goalLive(g).met){
      g.goalShown = true; banner(t('bGoal'), 'sun'); sfx('goal'); burst(g.player.x, g.player.y, '#FFC83D', 24, true);
    }
  } else if (g.time > 100){ newMatch('demo'); return; }
  for (const e of g.ents){
    if (!e.alive){ if (!e.isPlayer){ e.respawn -= dt; if (e.respawn <= 0) spawn(e); } continue; }
    e.prog += e.speed * dt; let guard = 0;
    while (e.prog >= 1 && e.alive && guard++ < 4){ e.prog -= 1; step(e); }
  }
  headCollisions();
  updateGems(dt);
  // 내 선 근처에 상대가 있으면 경고
  const p = g.player; let w = 0;
  if (p && p.alive && p.trailCells.length){
    outer: for (const o of g.ents){
      if (o === p || !o.alive) continue;
      const tc = p.trailCells;
      for (let k = 0; k < tc.length; k += 2){ const c = tc[k]; if (Math.abs(o.x - c % W) + Math.abs(o.y - ((c / W) | 0)) <= 3){ w = 1; break outer; } }
    }
  }
  g.warn = w ? 1 : Math.max(0, g.warn - dt * 2);
  updateFx(dt);
}

function tutorial(dt){
  const g = G, tu = g.tut; if (!tu) return;
  const p = g.player; tu.t += dt;
  if (!p.alive) return;
  if (tu.phase === 0 && (tu.turned || tu.t > 5)){ tu.phase = 1; tu.t = 0; }
  if (tu.phase === 1 && p.trailCells.length > 1){ tu.phase = 2; tu.t = 0; }
  if (tu.phase === 3 && tu.t > 3){ tu.phase = 4; tu.t = 0; }
  if (tu.phase === 4 && tu.t > 4.5){ tu.phase = 5; }
}

function camera(dt){
  const g = G; let f = g.player;
  if (!f){
    f = g.ents[g.follow];
    if (!f.alive){ let best = 0; g.ents.forEach((e, k) => { if (e.alive && g.counts[e.id] > best){ best = g.counts[e.id]; g.follow = k; } }); f = g.ents[g.follow]; }
  }
  const tx = f.x + .5 + (f.alive ? DX[f.md]*f.prog : 0), ty = f.y + .5 + (f.alive ? DY[f.md]*f.prog : 0);
  const k = Math.min(1, dt * (g.player ? 10 : 2.5));
  g.camX += (tx - g.camX) * k; g.camY += (ty - g.camY) * k;
  // 선이 길어지면 살짝 멀리 보기
  const zt = 1 - Math.min(.16, (f.alive ? f.trailCells.length : 0) / 180);
  g.zoom += (zt - g.zoom) * Math.min(1, dt * 2);
}

/* ================= rendering (2.5D) ================= */
const cv = $('game'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, DPR = 1, CS = 24, bgCache = {};
function resize(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = cv.clientWidth || window.innerWidth; VH = cv.clientHeight || window.innerHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  CS = Math.max(16, Math.min(34, Math.min(VW, VH) / 17));
  bgCache = {};
}
window.addEventListener('resize', resize);

function rrp(c, x, y, w, h, r){
  c.beginPath(); c.moveTo(x+r, y); c.arcTo(x+w, y, x+w, y+h, r); c.arcTo(x+w, y+h, x, y+h, r);
  c.arcTo(x, y+h, x, y, r); c.arcTo(x, y, x+w, y, r); c.closePath();
}
function star(c, x, y, r, pts, inner){
  c.beginPath();
  for (let k = 0; k < pts * 2; k++){ const a = k * Math.PI / pts - Math.PI/2, rr = k % 2 ? r * inner : r; c.lineTo(x + Math.cos(a)*rr, y + Math.sin(a)*rr); }
  c.closePath();
}

/* 지역별 배경 무늬 (한 번 그려 두고 반복) */
function drawDecor(c, id, S){
  const r = srand(hashStr(id));
  const each = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]){ c.save(); c.translate(ox, oy); fn(); c.restore(); } };
  if (id === 'field'){
    for (let k = 0; k < 28; k++){ const x = r()*S, y = r()*S; each(() => { c.strokeStyle = 'rgba(52,110,36,.35)'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x-3, y-8); c.moveTo(x+2, y); c.lineTo(x+3, y-9); c.moveTo(x+4, y); c.lineTo(x+8, y-6); c.stroke(); }); }
    for (let k = 0; k < 9; k++){ const x = r()*S, y = r()*S, col = ['#FFFFFF','#FFE066','#FFB3C7'][k % 3]; each(() => {
      c.fillStyle = col; for (let p = 0; p < 5; p++){ const a = p/5*Math.PI*2; c.beginPath(); c.arc(x + Math.cos(a)*3.2, y + Math.sin(a)*3.2, 2.6, 0, 7); c.fill(); }
      c.fillStyle = '#F4A300'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }); }
  } else if (id === 'desert'){
    for (let k = 0; k < 7; k++){ const x = r()*S, y = r()*S, w = 40 + r()*40; each(() => { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x - w/2, y); c.quadraticCurveTo(x, y - 14, x + w/2, y); c.stroke(); }); }
    for (let k = 0; k < 14; k++){ const x = r()*S, y = r()*S, s = 2 + r()*3; each(() => { c.fillStyle = 'rgba(130,85,40,.28)'; c.beginPath(); c.ellipse(x, y, s*1.4, s, 0, 0, 7); c.fill(); }); }
  } else if (id === 'ice'){
    for (let k = 0; k < 8; k++){ const x = r()*S, y = r()*S, s = 10 + r()*14; each(() => { c.fillStyle = 'rgba(255,255,255,.6)';
      c.beginPath(); for (let p = 0; p < 6; p++){ const a = p/6*Math.PI*2 + r()*.3, d = s * (.7 + r()*.4); c.lineTo(x + Math.cos(a)*d, y + Math.sin(a)*d*.7); } c.closePath(); c.fill(); }); }
    for (let k = 0; k < 10; k++){ const x = r()*S, y = r()*S; each(() => { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14, y); c.stroke(); }); }
  } else if (id === 'volcano'){
    for (let k = 0; k < 10; k++){ const x = r()*S, y = r()*S, s = 8 + r()*10; each(() => { c.fillStyle = 'rgba(0,0,0,.25)';
      c.beginPath(); c.moveTo(x - s, y + s*.5); c.lineTo(x - s*.3, y - s*.6); c.lineTo(x + s*.6, y - s*.4); c.lineTo(x + s, y + s*.5); c.closePath(); c.fill(); }); }
    for (let k = 0; k < 6; k++){ let x = r()*S, y = r()*S; const pts = [[x, y]]; for (let p = 0; p < 4; p++){ x += (r()-.5)*24; y += 6 + r()*10; pts.push([x, y]); }
      each(() => { c.strokeStyle = 'rgba(255,122,47,.6)'; c.lineWidth = 2.5; c.beginPath(); pts.forEach(q => c.lineTo(q[0], q[1])); c.stroke(); }); }
    for (let k = 0; k < 14; k++){ const x = r()*S, y = r()*S; each(() => { c.fillStyle = 'rgba(255,190,90,.55)'; c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); }); }
  } else if (id === 'sky'){
    for (let k = 0; k < 6; k++){ const x = r()*S, y = r()*S, s = 9 + r()*8; each(() => { c.fillStyle = 'rgba(255,255,255,.75)';
      for (const [dx, dy, rr] of [[-s, 0, s*.8], [0, -s*.4, s], [s, 0, s*.75], [0, s*.2, s*.9]]){ c.beginPath(); c.arc(x+dx, y+dy, rr, 0, 7); c.fill(); } }); }
  }
}
function backdrop(reg){
  let b = bgCache[reg.id];
  if (!b){
    const grad = ctx.createLinearGradient(0, 0, 0, VH); grad.addColorStop(0, reg.sky[0]); grad.addColorStop(1, reg.sky[1]);
    const TS = 220, tile = document.createElement('canvas'); tile.width = tile.height = Math.round(TS * DPR);
    const tc = tile.getContext('2d'); tc.scale(DPR, DPR); drawDecor(tc, reg.id, TS);
    const vg = ctx.createRadialGradient(VW/2, VH/2, Math.min(VW, VH) * .35, VW/2, VH/2, Math.max(VW, VH) * .75);
    vg.addColorStop(0, 'rgba(229,57,79,0)'); vg.addColorStop(1, 'rgba(229,57,79,.35)');
    b = bgCache[reg.id] = { grad, pat: ctx.createPattern(tile, 'repeat'), TS: Math.round(TS * DPR), vg };
  }
  return b;
}

const LB = new Float32Array(N); // 이번 프레임 칸 높이(0~1)
const PAT_ALPHA = .28;

function render(){
  const g = G, reg = g.region, T = CLOCK;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bd = backdrop(reg);
  ctx.fillStyle = bd.grad; ctx.fillRect(0, 0, VW, VH);
  const Z = CS * g.zoom * (1 + g.kick);
  // 시차 배경 무늬
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const px = (-(g.camX * Z * .35) * DPR) % bd.TS, py = (-(g.camY * Z * .35) * DPR) % bd.TS;
  ctx.translate(px, py); ctx.fillStyle = bd.pat; ctx.fillRect(-px, -py, cv.width, cv.height); ctx.restore();

  const sx = g.shake ? (Math.random()-.5)*g.shake : 0, sy = g.shake ? (Math.random()-.5)*g.shake : 0;
  const ox = Math.round(VW/2 - g.camX*Z + sx), oy = Math.round(VH/2 - g.camY*Z + sy);
  const x0 = Math.max(0, Math.floor(-ox/Z) - 1), x1 = Math.min(W-1, Math.ceil((VW-ox)/Z));
  const y0 = Math.max(0, Math.floor(-oy/Z) - 2), y1 = Math.min(H-1, Math.ceil((VH-oy)/Z) + 1);
  const BW = W*Z, BH = H*Z;

  // 보드: 그림자 + 두께 + 바닥
  ctx.fillStyle = 'rgba(20,25,40,.12)'; ctx.fillRect(ox + 10, oy + 18, BW, BH);
  ctx.fillStyle = 'rgba(20,25,40,.14)'; ctx.fillRect(ox + 4, oy + 8, BW, BH);
  ctx.fillStyle = reg.edge; ctx.fillRect(ox, oy + BH - 1, BW, Z * .45);
  ctx.fillStyle = reg.floor; ctx.fillRect(ox, oy, BW, BH);
  ctx.lineWidth = 1;
  if (Z > 13){
    ctx.strokeStyle = reg.grid; ctx.beginPath();
    for (let x = x0; x <= x1+1; x++){ const X = ox + x*Z + .5; ctx.moveTo(X, oy + y0*Z); ctx.lineTo(X, oy + (y1+1)*Z); }
    for (let y = y0; y <= y1+1; y++){ const Y = oy + y*Z + .5; ctx.moveTo(ox + x0*Z, Y); ctx.lineTo(ox + (x1+1)*Z, Y); }
    ctx.stroke();
  }
  ctx.strokeStyle = reg.grid2; ctx.beginPath();
  for (let x = Math.ceil(x0/8)*8; x <= x1+1; x += 8){ const X = ox + x*Z + .5; ctx.moveTo(X, oy + y0*Z); ctx.lineTo(X, oy + (y1+1)*Z); }
  for (let y = Math.ceil(y0/8)*8; y <= y1+1; y += 8){ const Y = oy + y*Z + .5; ctx.moveTo(ox + x0*Z, Y); ctx.lineTo(ox + (x1+1)*Z, Y); }
  ctx.stroke();

  drawBlocks(g, ox, oy, Z, x0, x1, y0, y1, T);
  drawTerritory(g, ox, oy, Z, x0, x1, y0, y1, T);
  ctx.strokeStyle = reg.edge; ctx.lineWidth = 3; ctx.strokeRect(ox - 1.5, oy - 1.5, BW + 3, BH + 3);
  drawTrails(g, ox, oy, Z, T);
  drawGems(g, ox, oy, Z, T);
  drawHeads(g, ox, oy, Z, T);
  // rings
  for (const r of g.rings){
    const k = r.t / r.life, e = 1 - Math.pow(1 - k, 3);
    ctx.globalAlpha = (1 - k) * .8; ctx.strokeStyle = r.col; ctx.lineWidth = Z * .3 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(ox + r.x*Z, oy + r.y*Z, r.r * Z * e, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // particles
  for (const p of g.parts){
    const a = 1 - p.t/p.life; ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.col;
    const s = p.sz*Z, X = ox + p.x*Z, Y = oy + p.y*Z;
    if (p.sh === 2){ star(ctx, X, Y, s, 4, .4); ctx.fill(); }
    else if (p.sh === 1){ ctx.save(); ctx.translate(X, Y); ctx.rotate(p.rot); ctx.fillRect(-s/2, -s/4, s, s/2); ctx.restore(); }
    else ctx.fillRect(X - s/2, Y - s/2, s, s);
  }
  ctx.globalAlpha = 1;
  // floating text
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (const f of g.floats){
    if (f.t < 0) continue;
    const k = f.t / f.life, sc = k < .15 ? .5 + k/.15*.5 : 1;
    const fs = (f.big ? Z*1.0 : Z*.75) * sc;
    ctx.globalAlpha = k > .7 ? (1 - k)/.3 : 1;
    ctx.font = fs + 'px Jua, system-ui, sans-serif';
    const X = ox + f.x*Z, Y = oy + (f.y - k*1.4)*Z;
    ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round'; ctx.strokeText(f.txt, X, Y);
    ctx.fillStyle = f.col; ctx.fillText(f.txt, X, Y);
  }
  ctx.globalAlpha = 1;
  drawPointers(g, ox, oy, Z, T);
  // 남은 30초: 가장자리 붉은 빛 (천천히 숨쉬듯, 깜빡임 없음)
  if (g.mode === 'play' && g.intensity >= 2 && !g.over){
    ctx.globalAlpha = .45 + .2 * Math.sin(T * Math.PI * (g.intensity >= 3 ? 2 : 1));
    ctx.fillStyle = bd.vg; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
  }
}

function drawBlocks(g, ox, oy, Z, x0, x1, y0, y1, T){
  const B = g.block, code = { rock:1, hole:2, lava:3, cloud:4 }[g.region.block];
  if (!code) return;
  const has = (x, y) => inb(x, y) && B[y*W + x] === code;
  const cells = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (B[y*W + x]) cells.push(x, y);
  if (!cells.length) return;
  const fillAll = (col, fn) => { ctx.fillStyle = col; ctx.beginPath(); for (let k = 0; k < cells.length; k += 2) fn(cells[k], cells[k+1], ox + cells[k]*Z, oy + cells[k+1]*Z); ctx.fill(); };
  if (code === 1){ // 바위: 솟은 돌
    const h = Z * .38;
    fillAll('rgba(40,30,20,.18)', (x, y, X, Y) => { if (!has(x, y+1)) ctx.rect(X + Z*.12, Y + Z, Z, Z*.3); });
    fillAll('#8A6A47', (x, y, X, Y) => { if (!has(x, y+1)) ctx.rect(X, Y + Z - h, Z + .6, h); });
    fillAll('#C9A57A', (x, y, X, Y) => ctx.rect(X, Y - h, Z + .6, Z + .6));
    fillAll('rgba(255,255,255,.35)', (x, y, X, Y) => { if (!has(x, y-1)) ctx.rect(X, Y - h, Z, Z*.12); });
    fillAll('rgba(90,60,30,.25)', (x, y, X, Y) => { if ((x*7 + y*3) % 5 === 0) ctx.rect(X + Z*.3, Y - h + Z*.4, Z*.25, Z*.18); });
  } else if (code === 2){ // 얼음 구멍(물)
    fillAll('#4FA3D1', (x, y, X, Y) => ctx.rect(X, Y, Z + .6, Z + .6));
    fillAll('#2D6E99', (x, y, X, Y) => { if (!has(x, y-1)) ctx.rect(X, Y, Z + .6, Z*.35); });
    fillAll('rgba(255,255,255,.55)', (x, y, X, Y) => { if ((x + y) % 3 === 0) ctx.rect(X + Z*.2, Y + Z*(.55 + .1*Math.sin(T*2 + x)), Z*.45, Z*.08); });
    fillAll('#FFFFFF', (x, y, X, Y) => { if (!has(x, y+1)) ctx.rect(X, Y + Z - Z*.12, Z + .6, Z*.12); });
  } else if (code === 3){ // 용암
    fillAll('#D9441C', (x, y, X, Y) => ctx.rect(X, Y, Z + .6, Z + .6));
    fillAll('#8E2A0E', (x, y, X, Y) => { if (!has(x, y-1)) ctx.rect(X, Y, Z + .6, Z*.3); });
    for (let k = 0; k < cells.length; k += 2){
      const x = cells[k], y = cells[k+1];
      ctx.globalAlpha = .35 + .3 * Math.sin(T*3 + x*.7 + y*1.3);
      ctx.fillStyle = '#FFC45C'; ctx.beginPath(); ctx.arc(ox + (x+.5)*Z, oy + (y+.6)*Z, Z*.28, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (code === 4){ // 구름 틈
    fillAll('#7F95DA', (x, y, X, Y) => ctx.rect(X, Y, Z + .6, Z + .6));
    fillAll('#5E72BE', (x, y, X, Y) => { if (!has(x, y-1)) ctx.rect(X, Y, Z + .6, Z*.4); });
    fillAll('#FFFFFF', (x, y, X, Y) => {
      for (let d = 0; d < 4; d++) if (!has(x + DX[d], y + DY[d])){ const cx = X + Z*(.5 + DX[d]*.5), cy = Y + Z*(.5 + DY[d]*.5); ctx.moveTo(cx + Z*.32, cy); ctx.arc(cx, cy, Z*.32, 0, 7); }
    });
  }
}

function drawTerritory(g, ox, oy, Z, x0, x1, y0, y1, T){
  const own = g.owner, es = g.ents, rise = g.rise, TH = Z * .22;
  const present = new Uint8Array(16);
  let rising = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){
    const i = y*W + x, o = own[i]; if (!o) continue;
    present[o] = 1;
    let k = (T - rise[i]) / R.TILE_RISE_SEC;
    k = k >= 1 ? 1 : k <= 0 ? 0 : easeBack(k);
    LB[i] = k; if (k < 1) rising++;
  }
  const loop = fn => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const i = y*W + x; if (own[i]) fn(i, x, y, own[i], ox + x*Z, oy + y*Z, LB[i] * TH); } };
  // 바닥 그림자
  ctx.fillStyle = 'rgba(30,35,55,.16)'; ctx.beginPath();
  loop((i, x, y, o, X, Y, l) => {
    if (y === H-1 || own[i+W] !== o) ctx.rect(X + Z*.14, Y + Z, Z, Z*.3 * LB[i]);
    if (x === W-1 || own[i+1] !== o) ctx.rect(X + Z, Y + Z*.2, Z*.14, Z);
  });
  ctx.fill();
  for (let o = 1; o < 16; o++){
    if (!present[o]) continue; const e = es[o-1];
    ctx.fillStyle = e.col.c; ctx.beginPath();
    loop((i, x, y, oo, X, Y, l) => { if (oo !== o || l <= .3) return; if (y === H-1 || own[i+W] !== o || LB[i+W] < LB[i] - .05) ctx.rect(X, Y + Z - l, Z + .6, l + .5); });
    ctx.fill();
  }
  for (let o = 1; o < 16; o++){
    if (!present[o]) continue; const e = es[o-1];
    ctx.fillStyle = e.col.l; ctx.beginPath();
    loop((i, x, y, oo, X, Y, l) => { if (oo === o) ctx.rect(X, Y - l, Z + .6, Z + .6); });
    ctx.fill();
    // 무늬
    if (e.pat === 'none') continue;
    if (e.pat === 'rainbow'){
      ctx.globalAlpha = .55;
      loop((i, x, y, oo, X, Y, l) => { if (oo !== o) return; ctx.fillStyle = `hsl(${(x*9 + y*6 + T*40) % 360},90%,72%)`; ctx.fillRect(X, Y - l, Z + .6, Z + .6); });
      ctx.globalAlpha = 1; continue;
    }
    ctx.globalAlpha = PAT_ALPHA; ctx.fillStyle = e.col.c; ctx.strokeStyle = e.col.c; ctx.beginPath();
    if (e.pat === 'check') loop((i, x, y, oo, X, Y, l) => { if (oo === o && ((x + y) & 1)) ctx.rect(X, Y - l, Z + .6, Z + .6); });
    else if (e.pat === 'dot') loop((i, x, y, oo, X, Y, l) => { if (oo === o){ ctx.moveTo(X + Z*.64, Y - l + Z/2); ctx.arc(X + Z/2, Y - l + Z/2, Z*.14, 0, 7); } });
    if (e.pat === 'stripe'){ ctx.lineWidth = Z*.16; loop((i, x, y, oo, X, Y, l) => { if (oo === o){ ctx.moveTo(X, Y - l + Z); ctx.lineTo(X + Z, Y - l); } }); ctx.stroke(); }
    else ctx.fill();
    ctx.globalAlpha = 1;
  }
  // 빛: 위/왼쪽 모서리 하이라이트
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath();
  loop((i, x, y, o, X, Y, l) => {
    if (y === 0 || own[i-W] !== o) ctx.rect(X, Y - l, Z + .6, Z*.09);
    if (x === 0 || own[i-1] !== o) ctx.rect(X, Y - l, Z*.07, Z + .6);
  });
  ctx.fill();
  // 막 솟아오르는 칸은 하얗게 빛남
  if (rising){
    ctx.fillStyle = '#FFFFFF';
    loop((i, x, y, o, X, Y, l) => { const k = LB[i]; if (k >= 1) return; ctx.globalAlpha = Math.max(0, Math.min(1, 1 - k)) * .7; ctx.fillRect(X, Y - l, Z + .6, Z + .6); });
    ctx.globalAlpha = 1;
  }
}

function trailPath(e, ox, oy, Z){
  const p = new Path2D(), hx = e.x + DX[e.md]*e.prog, hy = e.y + DY[e.md]*e.prog;
  const f = e.trailFrom ?? e.trailCells[0], c0 = e.trailCells[0];
  const fx = f % W, fy = (f / W) | 0, cx0 = c0 % W, cy0 = (c0 / W) | 0;
  p.moveTo(ox + ((fx + cx0)/2 + .5)*Z, oy + ((fy + cy0)/2 + .5)*Z);
  for (const c of e.trailCells) p.lineTo(ox + (c % W + .5)*Z, oy + (((c / W) | 0) + .5)*Z);
  p.lineTo(ox + (hx + .5)*Z, oy + (hy + .5)*Z);
  return p;
}
function drawTrails(g, ox, oy, Z, T){
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const e of g.ents){
    if (!e.alive || !e.trailCells.length) continue;
    const path = trailPath(e, ox, oy, Z), style = e.isPlayer ? P.trail : 'basic';
    if (e.isPlayer && g.warn > 0){
      ctx.globalAlpha = g.warn * (.35 + .2 * Math.sin(T * 8)); ctx.strokeStyle = '#E5394F'; ctx.lineWidth = Z * 1.05; ctx.stroke(path);
    }
    ctx.globalAlpha = .18; ctx.strokeStyle = '#1D2738'; ctx.lineWidth = Z * .56;
    ctx.save(); ctx.translate(Z*.08, Z*.16); ctx.stroke(path); ctx.restore();
    ctx.globalAlpha = 1;
    if (style === 'glow'){
      ctx.globalAlpha = .55; ctx.strokeStyle = e.col.l; ctx.lineWidth = Z*.95; ctx.stroke(path);
      ctx.globalAlpha = .95; ctx.strokeStyle = e.col.c; ctx.lineWidth = Z*.42; ctx.stroke(path);
      ctx.globalAlpha = .7; ctx.strokeStyle = '#fff'; ctx.lineWidth = Z*.12; ctx.stroke(path);
    } else if (style === 'dash'){
      ctx.globalAlpha = .55; ctx.strokeStyle = e.col.l; ctx.lineWidth = Z*.56; ctx.stroke(path);
      ctx.globalAlpha = .95; ctx.strokeStyle = e.col.c; ctx.lineWidth = Z*.5; ctx.setLineDash([Z*.45, Z*.35]); ctx.lineDashOffset = -T * Z * 3; ctx.stroke(path);
      ctx.setLineDash([]);
    } else if (style === 'rainbow'){
      const pts = e.trailCells; ctx.lineWidth = Z*.56; ctx.globalAlpha = .85;
      for (let k = 1; k < pts.length; k++){
        const a = pts[k-1], b = pts[k];
        ctx.strokeStyle = `hsl(${(k*22 + T*160) % 360},85%,58%)`; ctx.beginPath();
        ctx.moveTo(ox + (a % W + .5)*Z, oy + (((a / W) | 0) + .5)*Z); ctx.lineTo(ox + (b % W + .5)*Z, oy + (((b / W) | 0) + .5)*Z); ctx.stroke();
      }
      ctx.globalAlpha = .4; ctx.strokeStyle = '#fff'; ctx.lineWidth = Z*.14; ctx.stroke(path);
    } else {
      ctx.globalAlpha = .68; ctx.strokeStyle = e.col.c; ctx.lineWidth = Z*.58; ctx.stroke(path);
      if (style === 'sparkle' || style === 'comet'){
        ctx.globalAlpha = .9; ctx.fillStyle = style === 'comet' ? e.col.l : '#fff';
        e.trailCells.forEach((c, k) => { if (k % 3) return; const s = Z * (.12 + .08 * Math.sin(T*6 + k)); star(ctx, ox + (c % W + .5)*Z, oy + (((c / W) | 0) + .5)*Z, s, 4, .4); ctx.fill(); });
      }
    }
    ctx.globalAlpha = 1;
  }
}

function drawGems(g, ox, oy, Z, T){
  for (const gm of g.gems){
    const x = gm.i % W, y = (gm.i / W) | 0, age = Math.min(1, (T - gm.t0) / .4);
    const X = ox + (x + .5)*Z, Y = oy + (y + .5)*Z - Z*.15 + Math.sin(T*3 + gm.i) * Z*.08;
    if (X < -Z || Y < -Z || X > VW + Z || Y > VH + Z) continue;
    ctx.globalAlpha = .3 + .15 * Math.sin(T*4 + gm.i); ctx.fillStyle = '#FFE27A';
    ctx.beginPath(); ctx.arc(X, Y, Z*.62*age, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(30,35,55,.18)'; ctx.beginPath(); ctx.ellipse(X, oy + (y+.85)*Z, Z*.3*age, Z*.1*age, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.sin(T*2 + gm.i) * .25);
    star(ctx, 0, 0, Z*.42*easeBack(age), 5, .48); ctx.fillStyle = '#FFD43B'; ctx.fill();
    ctx.lineWidth = Math.max(1.5, Z*.07); ctx.strokeStyle = '#C98F0C'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-Z*.1, -Z*.1, Z*.07, 0, 7); ctx.fill();
    ctx.restore();
  }
}

/* 캐릭터: 둥근 블록 몸 + 눈 + 소품. 게임과 대화 초상화가 같은 그림을 씀 */
function drawChar(c, cx, cy, s, col, acc, fx, fy, opt){
  opt = opt || {};
  const r = s * .28;
  rrp(c, cx - s/2, cy - s/2 + s*.12, s, s, r); c.fillStyle = col.d; c.fill();
  rrp(c, cx - s/2, cy - s/2, s, s, r); c.fillStyle = col.c; c.fill();
  rrp(c, cx - s/2 + s*.12, cy - s/2 + s*.07, s*.46, s*.16, s*.08); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
  if (acc === 'hood'){ // 회색 망토 두건 (눈보다 먼저)
    c.fillStyle = '#56606C'; rrp(c, cx - s*.56, cy - s*.62, s*1.12, s*.5, s*.24); c.fill();
    c.beginPath(); c.moveTo(cx - s*.1, cy - s*.62); c.lineTo(cx + s*.25, cy - s*.92); c.lineTo(cx + s*.2, cy - s*.55); c.fill();
  }
  let px = -fy, py = fx;
  if (!fx && !fy){ px = 1; py = 0; }
  const blink = opt.blink ? .25 : 1;
  for (const side of [-1, 1]){
    const ex = cx + px*side*s*.2 + fx*s*.1, ey = cy + py*side*s*.2 + fy*s*.1 - s*.04;
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, ey, s*.15, s*.15*blink, 0, 0, 7); c.fill();
    c.fillStyle = '#1D2738'; c.beginPath(); c.ellipse(ex + fx*s*.06, ey + fy*s*.06 + (opt.front ? s*.02 : 0), s*.075, s*.075*blink, 0, 0, 7); c.fill();
  }
  if (opt.front){
    c.strokeStyle = '#1D2738'; c.lineWidth = s*.045; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy + s*.17, s*.1, .2, Math.PI - .2); c.stroke();
    c.fillStyle = 'rgba(255,120,140,.35)';
    for (const side of [-1, 1]){ c.beginPath(); c.ellipse(cx + side*s*.32, cy + s*.12, s*.08, s*.05, 0, 0, 7); c.fill(); }
  }
  drawAcc(c, acc, cx, cy, s);
}
function drawAcc(c, acc, x, y, s){
  const top = y - s/2;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (acc === 'beret'){
    c.fillStyle = '#24305E'; c.beginPath(); c.ellipse(x - s*.08, top + s*.02, s*.36, s*.13, -.2, 0, 7); c.fill();
    c.fillRect(x - s*.1, top - s*.16, s*.05, s*.08);
    c.fillStyle = '#E5394F'; c.beginPath(); c.arc(x + s*.18, top - s*.01, s*.05, 0, 7); c.fill();
  } else if (acc === 'straw'){
    c.fillStyle = '#E8C66A'; c.beginPath(); c.ellipse(x, top + s*.04, s*.62, s*.14, 0, 0, 7); c.fill();
    rrp(c, x - s*.3, top - s*.24, s*.6, s*.28, s*.12); c.fill();
    c.fillStyle = '#C0392B'; c.fillRect(x - s*.3, top - s*.04, s*.6, s*.07);
  } else if (acc === 'goggles'){
    c.fillStyle = '#5B3A1E'; c.fillRect(x - s*.5, top + s*.06, s, s*.1);
    for (const side of [-1, 1]){ c.fillStyle = '#9AD7F0'; c.beginPath(); c.arc(x + side*s*.19, top + s*.1, s*.12, 0, 7); c.fill();
      c.strokeStyle = '#2E2A28'; c.lineWidth = s*.04; c.stroke(); }
  } else if (acc === 'earmuff'){
    c.strokeStyle = '#F06BA8'; c.lineWidth = s*.08; c.beginPath(); c.arc(x, top + s*.25, s*.48, Math.PI*1.08, Math.PI*1.92); c.stroke();
    for (const side of [-1, 1]){ c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(x + side*s*.5, y - s*.12, s*.16, 0, 7); c.fill();
      c.fillStyle = '#F9B9D6'; c.beginPath(); c.arc(x + side*s*.5, y - s*.12, s*.08, 0, 7); c.fill(); }
  } else if (acc === 'horn'){
    c.fillStyle = '#FFD43B'; c.strokeStyle = '#C98F0C'; c.lineWidth = s*.04;
    c.beginPath(); c.moveTo(x - s*.1, top + s*.04); c.lineTo(x + s*.02, top - s*.26); c.lineTo(x + s*.12, top + s*.04); c.closePath(); c.fill(); c.stroke();
  } else if (acc === 'glasses'){
    c.fillStyle = '#C9CDD6'; c.beginPath(); c.arc(x, top - s*.08, s*.17, 0, 7); c.fill();
    c.strokeStyle = '#1D2738'; c.lineWidth = s*.035;
    for (const side of [-1, 1]){ c.beginPath(); c.arc(x + side*s*.2, y - s*.04, s*.17, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(x - s*.03, y - s*.05); c.lineTo(x + s*.03, y - s*.05); c.stroke();
  }
}

function drawHeads(g, ox, oy, Z, T){
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const e of g.ents){
    if (!e.alive) continue;
    const hx = ox + (e.x + DX[e.md]*e.prog + .5)*Z, hy = oy + (e.y + DY[e.md]*e.prog + .5)*Z;
    if (hx < -2*Z || hy < -3*Z || hx > VW + 2*Z || hy > VH + 2*Z) continue;
    const age = CLOCK - e.spawnT, sc = age < .35 ? .4 + easeBack(age/.35)*.6 : 1;
    const tk = Math.max(0, 1 - (CLOCK - e.turnT) / .18), sq = tk * .14;
    const s = Z * 1.18 * sc, bob = Math.sin(CLOCK * 14 + e.id) * Z * .03;
    ctx.fillStyle = 'rgba(29,39,56,.2)'; ctx.beginPath(); ctx.ellipse(hx, hy + s*.5, s*.48, s*.16, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(hx, hy - s*.06 + bob); ctx.scale(1 + sq, 1 - sq);
    drawChar(ctx, 0, 0, s, e.col, e.acc, DX[e.md], DY[e.md]);
    ctx.restore();
    // 이름표
    const fs = Math.max(11, Z*.5);
    ctx.font = fs + 'px Jua, system-ui, sans-serif';
    const tw = ctx.measureText(e.name).width + fs*.8, ty = hy - s*(e.acc ? 1.12 : .95);
    rrp(ctx, hx - tw/2, ty - fs*.62, tw, fs*1.24, fs*.6);
    ctx.fillStyle = e.isPlayer ? '#2547D0' : e.rival ? '#FFC83D' : 'rgba(255,255,255,.9)'; ctx.fill();
    ctx.fillStyle = e.isPlayer ? '#fff' : '#1D2738'; ctx.fillText(e.name, hx, ty + fs*.06);
  }
  ctx.textBaseline = 'alphabetic';
}

/* 화면 밖 라이벌/별 조각 방향 표시 + 튜토리얼 화살표 */
function drawPointers(g, ox, oy, Z, T){
  if (g.mode !== 'play' || !g.player || !g.player.alive) return;
  const pts = [];
  if (g.rival && g.rival.alive) pts.push([g.rival.x + .5, g.rival.y + .5, g.rival.col.c]);
  if (g.stage && g.stage.goal.t === 'gems' && g.gems.length){
    let best = null, bd = 1e9; for (const gm of g.gems){ const d = Math.abs(gm.i % W - g.player.x) + Math.abs(((gm.i / W) | 0) - g.player.y); if (d < bd){ bd = d; best = gm; } }
    if (best) pts.push([best.i % W + .5, ((best.i / W) | 0) + .5, '#E3A90B']);
  }
  const m = 46, cx = VW/2, cy = VH/2;
  for (const [x, y, col] of pts){
    const X = ox + x*Z, Y = oy + y*Z;
    if (X > m && X < VW - m && Y > m + 60 && Y < VH - m) continue;
    const a = Math.atan2(Y - cy, X - cx);
    const k = Math.min((VW/2 - m) / Math.abs(Math.cos(a) || 1e-6), (VH/2 - m) / Math.abs(Math.sin(a) || 1e-6));
    ctx.save(); ctx.translate(cx + Math.cos(a)*k, cy + Math.sin(a)*k); ctx.rotate(a);
    ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -11); ctx.lineTo(-4, 0); ctx.lineTo(-8, 11); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  }
  // 튜토리얼: 집 쪽 화살표
  const tu = g.tut, p = g.player;
  if (tu && tu.phase === 2 && p.trailCells.length){
    const f = p.trailFrom, hx = p.x + DX[p.md]*p.prog + .5, hy = p.y + DY[p.md]*p.prog + .5;
    const a = Math.atan2((((f / W) | 0) + .5) - hy, (f % W + .5) - hx), d = Z * (1.5 + .2 * Math.sin(T*8));
    ctx.save(); ctx.translate(ox + hx*Z + Math.cos(a)*d, oy + hy*Z + Math.sin(a)*d); ctx.rotate(a);
    ctx.fillStyle = '#2547D0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(Z*.5, 0); ctx.lineTo(-Z*.2, -Z*.4); ctx.lineTo(-Z*.2, Z*.4); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  }
}

/* ---------- HUD ---------- */
const mini = $('mini'), mctx = mini.getContext('2d'), mimg = mctx.createImageData(W, H);
let hudT = 0, rgbCache = {};
const hexRgb = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
function rgbOf(h){ return rgbCache[h] || (rgbCache[h] = hexRgb(h)); }
function playerArea(g){ const p = g.player; return p.alive ? g.counts[p.id] : p.deathArea; }
function standings(g){
  const p = g.player, area = playerArea(g);
  return g.ents.map(e => ({ e, a: e === p ? area : (e.alive ? g.counts[e.id] : 0) })).sort((a, b) => b.a - a.a);
}
function goalText(st){
  const gl = st.goal;
  return gl.t === 'area' ? t('gArea', gl.n) : gl.t === 'gems' ? t('gGems', gl.n) : gl.t === 'beat' ? t('gBeat', castName(st.rival))
    : gl.t === 'kills' ? t('gKills', gl.n) : gl.t === 'survive' ? t('gSurvive', gl.n) : t('gRank', gl.n);
}
function goalLive(g){
  const st = g.stage, p = g.player, gl = st.goal;
  if (gl.t === 'area') return { met: g.peak >= gl.n, txt: t('lArea', gl.n, g.peak.toFixed(1)) };
  if (gl.t === 'gems') return { met: g.gemsGot >= gl.n, txt: t('lGems', Math.min(g.gemsGot, gl.n), gl.n) };
  if (gl.t === 'kills') return { met: p.kills >= gl.n, txt: t('lKills', Math.min(p.kills, gl.n), gl.n) };
  if (gl.t === 'beat'){ const a = playerArea(g), b = g.rival && g.rival.alive ? g.counts[g.rival.id] : 0, nm = castName(st.rival);
    return { met: a > b, txt: a > b ? t('lAhead', nm) : t('lBehind', nm) }; }
  if (gl.t === 'survive'){ const sec = Math.floor(p.alive ? g.time : (p.deathT || 0)); return { met: sec >= gl.n, txt: t('lSurvive', gl.n, Math.min(sec, gl.n)) }; }
  const r = standings(g).findIndex(s => s.e === p) + 1;
  return { met: r <= gl.n, txt: t('lRank', gl.n, r) };
}
function hud(dt){
  const g = G; if (g.mode !== 'play') return;
  const tip = $('tip');
  if (g.over){ tip.hidden = true; return; }
  hudT -= dt; if (hudT > 0) return; hudT = .12;
  const p = g.player, left = Math.max(0, R.ROUND_SEC - g.time);
  const tEl = $('timer'); tEl.textContent = Math.floor(left/60) + ':' + String(Math.floor(left%60)).padStart(2,'0');
  tEl.classList.toggle('hurry', left <= R.HURRY_SEC); tEl.classList.toggle('final', left <= R.FINAL_SEC);
  $('mine').innerHTML = (playerArea(g) / N * 100).toFixed(1) + '<small>%</small>';
  const gEl = $('goal');
  if (g.stage){ const gl = goalLive(g); gEl.hidden = false; gEl.textContent = gl.txt; gEl.classList.toggle('met', gl.met); }
  else gEl.hidden = true;
  let html = '', shown = 0, meShown = false;
  standings(g).filter(r => r.e.alive || r.e.isPlayer).forEach((r, k) => {
    if (shown < 4 || (r.e.isPlayer && !meShown)){
      html += `<div class="r${r.e.isPlayer ? ' me' : ''}${r.e.rival ? ' rv' : ''}"><i style="background:${r.e.col.c}"></i><span>${k+1}. ${r.e.name}</span><b>${(r.a/N*100).toFixed(1)}%</b></div>`;
      shown++; if (r.e.isPlayer) meShown = true;
    }
  });
  $('board').innerHTML = html;
  // minimap
  const d = mimg.data;
  for (let i = 0; i < N; i++){
    const o = g.owner[i], tr = g.trail[i], k = i*4;
    if (o || tr){ const c = rgbOf(tr ? g.ents[tr-1].col.c : g.ents[o-1].col.l); d[k] = c[0]; d[k+1] = c[1]; d[k+2] = c[2]; }
    else if (g.block[i]){ d[k] = 120; d[k+1] = 128; d[k+2] = 140; }
    else { d[k] = 244; d[k+1] = 248; d[k+2] = 250; }
    d[k+3] = 255;
  }
  const dot = (x, y, c) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ if (!inb(x+dx, y+dy)) continue; const k = ((y+dy)*W + x+dx)*4; d[k] = c[0]; d[k+1] = c[1]; d[k+2] = c[2]; } };
  for (const gm of g.gems){ const k = gm.i*4; d[k] = 255; d[k+1] = 200; d[k+2] = 40; }
  if (g.rival && g.rival.alive) dot(g.rival.x, g.rival.y, [201,143,12]);
  if (p.alive) dot(p.x, p.y, [29,39,56]);
  mctx.putImageData(mimg, 0, 0);
  // 튜토리얼과 경고 말풍선
  let msg = '';
  const tu = g.tut;
  if (tu && g.countdown <= 0 && tu.phase <= 4) msg = t('tut' + tu.phase);
  else if (g.warn > .5 && p.alive && (P.games < 6 || (g.stage && g.stage.region === 0))) msg = t('warn');
  tip.hidden = !msg; if (msg) tip.textContent = msg;
}
function showCount(s){ const el = $('count'); el.hidden = !s; el.innerHTML = s ? '<span>' + s + '</span>' : ''; }

/* ================= input ================= */
function queueDir(d){
  const g = G; if (!g || g.mode !== 'play' || g.paused || g.over) return;
  const p = g.player; if (!p.alive) return;
  const last = p.q.length ? p.q[p.q.length-1] : p.md;
  if (d === last || d === ((last+2)&3)) return;
  if (p.q.length < R.INPUT_QUEUE) p.q.push(d);
}
const KEYMAP = { ArrowRight:0, KeyD:0, ArrowDown:1, KeyS:1, ArrowLeft:2, KeyA:2, ArrowUp:3, KeyW:3 };
window.addEventListener('keydown', ev => {
  unlockAudio();
  if (screen === 'story' && (ev.code === 'Space' || ev.code === 'Enter')){ storyTap(); ev.preventDefault(); return; }
  if (screen === 'intro' && (ev.code === 'Space' || ev.code === 'Enter')){ TT.Intro.next(); ev.preventDefault(); return; }
  if (ev.code in KEYMAP && G && G.mode === 'play' && screen === null){ queueDir(KEYMAP[ev.code]); ev.preventDefault(); return; }
  if (ev.code === 'Space' && G && G.mode === 'play' && !G.over && (screen === null || screen === 'pause')){ togglePause(); ev.preventDefault(); return; }
  if (ev.code === 'Escape'){ if (screen !== 'title') handleBack(); ev.preventDefault(); return; }
  if (ev.code === 'Enter' && screen === 'results'){ $('againBtn').click(); }
});
let tp = null;
cv.addEventListener('pointerdown', ev => { tp = { x:ev.clientX, y:ev.clientY }; try { cv.setPointerCapture(ev.pointerId); } catch(e){} });
cv.addEventListener('pointermove', ev => {
  if (!tp) return;
  const dx = ev.clientX - tp.x, dy = ev.clientY - tp.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < R.SWIPE_PX) return;
  queueDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3));
  tp = { x:ev.clientX, y:ev.clientY };
});
const endTouch = () => { tp = null; };
cv.addEventListener('pointerup', endTouch); cv.addEventListener('pointercancel', endTouch);
function unlockAudio(){ if (AU.unlock()) applyAudio(); }
window.addEventListener('pointerdown', unlockAudio, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden){
    if (G && G.mode === 'play' && !G.over && !G.paused && G.player) togglePause();
    AU.suspend();
  } else AU.resume();
});

/* ================= screens ================= */
const SCREENS = ['intro', 'title', 'map', 'brief', 'story', 'howto', 'settings', 'pause', 'results'];
let screen = 'title', setReturn = 'title';
function show(name){
  for (const s of SCREENS){ const el = $(s); el.hidden = s !== name; if (s === name){ el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); el.scrollTop = 0; } }
  screen = name;
  const playing = G && G.mode === 'play' && (name === null || name === 'pause' || (name === 'settings' && setReturn === 'pause'));
  $('hud').hidden = !playing; $('mini').hidden = !playing;
  if (!playing || name !== null){ $('tip').hidden = true; $('banner').hidden = true; }
  if (!playing) showCount('');
  if (name !== 'title') armBack();
}
/* 안드로이드 뒤로가기: 기록 한 칸을 걸어 두고 popstate 로 받음 */
function armBack(){ if (!history.state || !history.state.tt){ try { history.pushState({ tt:1 }, ''); } catch(e){} } }
window.addEventListener('popstate', () => {
  if (screen === 'title') return; // 시작 화면에서는 앱을 나가도록 둠
  handleBack(); if (screen !== 'title') armBack();
});
function handleBack(){
  if (screen === null){ togglePause(); }
  else if (screen === 'pause'){ togglePause(); }
  else if (screen === 'settings'){ closeSettings(); }
  else if (screen === 'story'){ storyEnd(); }
  else if (screen === 'intro'){ TT.Intro.skip(); }
  else if (screen === 'brief'){ openMap(); }
  else if (screen === 'map' || screen === 'howto'){ goHome(); }
  else if (screen === 'results'){ $('homeBtn').click(); }
}

function applyLang(){
  TT.lang = P.lang;
  document.documentElement.lang = P.lang;
  document.title = t('appName');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  $('langEn').classList.toggle('on', P.lang === 'en'); $('langKo').classList.toggle('on', P.lang === 'ko');
  if (G && G.player){ G.player.name = t('you'); for (const e of G.ents) if (e.nameKey && !e.isPlayer) e.name = castName(e.nameKey); }
}

function swatchStyle(sk){
  const c = PALETTE[sk.col];
  let bg = c.l;
  if (sk.pat === 'dot') bg = `radial-gradient(circle, ${c.c}66 22%, transparent 24%) 0 0/15.5px 15.5px, ${c.l}`;
  else if (sk.pat === 'stripe') bg = `repeating-linear-gradient(135deg, ${c.c}55 0 4px, transparent 4px 11px), ${c.l}`;
  else if (sk.pat === 'check') bg = `conic-gradient(${c.c}55 25%, transparent 0 50%, ${c.c}55 0 75%, transparent 0) 0 0/20.6px 20.6px, ${c.l}`;
  else if (sk.pat === 'rainbow') bg = 'linear-gradient(135deg,#FF8FA3,#FFD166,#8EE3CF,#99D6F2,#C9C5FF)';
  return `background:${bg};box-shadow:0 6px 0 ${c.c}`;
}
function trailSwatch(id){
  const c = (PALETTE[(SKINS[P.skin] || SKINS[0]).col]);
  if (id === 'dash') return `background:repeating-linear-gradient(90deg,${c.c} 0 9px,transparent 9px 15px)`;
  if (id === 'glow') return `background:${c.c};box-shadow:0 0 0 3px ${c.l},0 0 10px ${c.c}`;
  if (id === 'sparkle') return `background:radial-gradient(circle,#fff 30%,transparent 34%) 0 0/10px 10px,${c.c}`;
  if (id === 'rainbow') return 'background:linear-gradient(90deg,#FF5C7A,#FFB13B,#FFE14D,#5FD38D,#4DB8FF,#8E7CFF)';
  if (id === 'comet') return `background:linear-gradient(90deg,transparent,${c.l} 40%,${c.c})`;
  return `background:${c.c};opacity:.75`;
}

let buyArm = -1;
function renderTitle(){
  ensureDaily(); grantSkins(); save();
  $('tLv').textContent = P.level;
  $('tXp').style.width = Math.min(100, P.xp / xpNeed(P.level) * 100) + '%';
  $('tCoins').textContent = P.coins;
  $('tStreakPill').hidden = !(P.streak > 0 && (P.lastDay === today() || P.lastDay === yesterday()));
  $('tStreak').textContent = P.lang === 'ko' ? P.streak + '일째' : 'Day ' + P.streak;
  const nk = nextStage();
  $('campSub').textContent = (nk < 0 ? t('campDone') : STAGES[nk].id + ' ' + L(STAGES[nk].name)) + '  ★ ' + totalStars() + '/' + STAGES.length*3;
  if (buyArm < 0) $('skinHint').textContent = t('tapToPick');
  const wrap = $('skins'); wrap.innerHTML = '';
  SKINS.forEach((sk, k) => {
    const owned = P.owned.includes(k), nm = L(sk.name);
    const b = document.createElement('button');
    b.className = 'skin' + (P.skin === k ? ' sel' : '') + (owned ? '' : ' locked') + (buyArm === k ? ' buy' : '');
    b.setAttribute('aria-label', nm + (owned ? '' : t('lockedSuffix')));
    const lockTxt = buyArm === k ? t('tapAgainBuy') : sk.ending ? t('lockEnding') : sk.stars ? t('lockStars', sk.stars) : t('lockLv', sk.lv, sk.price);
    b.innerHTML = `<div class="sw" style="${swatchStyle(sk)}">${owned ? '' : `<div class="lk">${lockTxt}</div>`}</div><div class="nm">${nm}</div>`;
    b.onclick = () => {
      sfx('ui');
      if (owned){ P.skin = k; buyArm = -1; save(); renderTitle(); return; }
      if (!sk.price){ buyArm = -1; renderTitle(); return; }
      if (P.coins < sk.price){ buyArm = -1; renderTitle(); $('skinHint').textContent = t('needCoins', sk.price - P.coins); return; }
      if (buyArm !== k){ buyArm = k; renderTitle(); $('skinHint').textContent = t('tapAgainHint'); return; }
      P.coins -= sk.price; P.owned.push(k); P.skin = k; buyArm = -1; save(); sfx('lvl');
      renderTitle(); $('skinHint').textContent = t('unlockedItem', nm);
    };
    wrap.appendChild(b);
  });
  const tw = $('trails'); tw.innerHTML = '';
  TRAILS.forEach(tr => {
    const ok = trailOpen(tr), nm = L(tr.name), b = document.createElement('button');
    b.className = 'skin trail' + (P.trail === tr.id ? ' sel' : '') + (ok ? '' : ' locked');
    b.setAttribute('aria-label', nm + (ok ? '' : t('lockedSuffix')));
    b.innerHTML = `<div class="sw"><i style="${trailSwatch(tr.id)}"></i>${ok ? '' : `<div class="lk">${t('lockStars', tr.stars)}</div>`}</div><div class="nm">${nm}</div>`;
    b.onclick = () => { sfx('ui'); if (!ok) return; P.trail = tr.id; save(); renderTitle(); };
    tw.appendChild(b);
  });
  const mw = $('missions'); mw.innerHTML = '';
  for (const m of P.daily.ms){
    const def = MISSIONS[m.t], pct = Math.min(100, m.prog / m.target * 100);
    const el = document.createElement('div');
    el.className = 'mission' + (m.done ? ' done' : '');
    el.innerHTML = `<div class="mt">${missionText(m)}</div><div class="mr">${m.done ? '✓' : '+' + def.rw + 'C'}</div><div class="bar"><i style="width:${pct}%"></i></div>`;
    mw.appendChild(el);
  }
  $('sBest').textContent = P.best.toFixed(1) + '%';
  $('sWins').textContent = P.wins;
  $('sKills').textContent = P.kills;
}

function setScene(name){
  if (name === 'title'){ AU.play('title'); AU.setIntensity(1); AU.duck('menu'); }
  else if (name === 'map'){ AU.play('map'); AU.setIntensity(1); AU.duck('menu'); }
  else if (name === 'story'){ AU.play('story'); AU.setIntensity(1); AU.duck('story'); }
  else if (name === 'play'){ AU.play(G.region.music); AU.setIntensity(1); AU.duck('normal'); }
}

function goHome(){
  stopCount();
  newMatch('demo'); buyArm = -1;
  renderTitle(); show('title'); setScene('title');
}
/* 게임 소개: 처음 한 번 자동, 이후 시작 화면의 '게임 소개'로 다시 보기 */
function openIntro(){
  stopCount(); show('intro'); setScene('story');
  TT.Intro.play(() => { P.introSeen = true; save(); goHome(); });
}
function startFree(){
  unlockAudio(); stopCount();
  newMatch('play', null); show(null); setScene('play');
  $('timer').textContent = '2:30'; hudT = 0;
}
function startStage(k){
  unlockAudio(); stopCount();
  newMatch('play', STAGES[k]); show(null); setScene('play');
  $('timer').textContent = '2:30'; hudT = 0;
}
function togglePause(){
  const g = G; if (!g || g.mode !== 'play' || g.over) return;
  g.paused = !g.paused;
  if (g.paused){ $('pGoal').textContent = g.stage ? g.stage.id + ' · ' + goalText(g.stage) : ''; $('quitBtn').hidden = !g.stage; show('pause'); AU.duck('pause'); }
  else { show(null); AU.duck('normal'); }
}

/* ---------- campaign screens ---------- */
/* SpriteCook 그림: 등장인물 초상화와 지역 섬. 그림이 아직 없으면 예전 코드 그림을 씀 */
const CAST_ART = { '먹선':'mukseon', '보리':'bori', '탱자':'tangja', '솜이':'somi', '깨비':'kkaebi', '지우':'jiu', '나':'me' };
const ARTS = {};
function artImg(path, onload){
  let im = ARTS[path];
  if (!im){ im = ARTS[path] = new Image(); im.decoding = 'async'; im.src = 'art/' + path + '.webp'; im._wait = []; im.onload = () => { const w = im._wait; im._wait = []; w.forEach(f => f()); }; }
  if (im.complete && im.naturalWidth) return im;
  if (onload) im._wait.push(onload);
  return null;
}
Object.values(CAST_ART).forEach(k => artImg('cast/' + k));
REGIONS.forEach(r => artImg('region/' + r.id));
function regionIcon(reg, cls){ return `<img class="${cls || 'risl'}" src="art/region/${reg.id}.webp" alt="" onerror="this.replaceWith(document.createTextNode('${reg.icon}'))">`; }
function portrait(canvas, who, opt){
  const c = canvas.getContext('2d'), S = canvas.width;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S);
  // 그림 초상화 ('나'는 기본 민트 스킨일 때만: 다른 스킨은 색이 달라서 코드 그림)
  const ak = who && CAST_ART[who] && !(who === '나' && (SKINS[P.skin] || SKINS[0]).col !== 0) ? CAST_ART[who] : null;
  if (ak){
    const im = artImg('cast/' + ak, () => { if (canvas._who === who) portrait(canvas, who, opt); });
    canvas._who = who;
    if (im){
      const a = im.naturalWidth / im.naturalHeight, h = S * .86 / Math.max(1, a), w = h * a;
      c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(S/2, S*.92, w*.36, S*.05, 0, 0, 7); c.fill();
      c.drawImage(im, S/2 - w/2, S*.94 - h, w, h);
      return;
    }
  }
  const s = S * .5, cx = S/2, cy = S * .56;
  c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(cx, cy + s*.62, s*.55, s*.14, 0, 0, 7); c.fill();
  if (!who){ // 해설: 지도 두루마리
    c.fillStyle = '#FFF6DA'; rrp(c, cx - s*.6, cy - s*.45, s*1.2, s*.9, s*.08); c.fill();
    c.strokeStyle = '#C98F0C'; c.lineWidth = s*.04; c.stroke();
    c.strokeStyle = '#19B394'; c.lineWidth = s*.06; c.beginPath(); c.moveTo(cx - s*.4, cy + s*.2); c.lineTo(cx - s*.1, cy - s*.15); c.lineTo(cx + s*.15, cy + s*.1); c.lineTo(cx + s*.4, cy - s*.25); c.stroke();
    star(c, cx + s*.4, cy - s*.25, s*.12, 5, .45); c.fillStyle = '#FFD43B'; c.fill();
    return;
  }
  let col, acc;
  if (who === '나'){ col = PALETTE[(SKINS[P.skin] || SKINS[0]).col]; acc = 'beret'; }
  else if (who === '먹선'){ const m = CAST['먹선']; col = { c:m.col, l:m.light, d:m.dark }; acc = 'glasses'; }
  else { const m = CAST[who]; col = PALETTE[m.pal]; acc = m.acc; }
  drawChar(c, cx, cy, s, col, acc, 0, 0, Object.assign({ front:true }, opt));
}
function regionStyle(el, reg){
  el.style.background = `linear-gradient(160deg, ${reg.sky[0]}, ${reg.sky[1]})`;
  el.classList.toggle('dark', reg.id === 'volcano');
}
function openMap(){
  stopCount();
  if (!G || G.mode !== 'demo') newMatch('demo');
  $('mStars').textContent = totalStars() + '/' + STAGES.length*3;
  const wrap = $('regions'); wrap.innerHTML = '';
  const nk = nextStage();
  REGIONS.forEach((reg, ri) => {
    const sts = STAGES.map((s, k) => ({ s, k })).filter(o => o.s.region === ri);
    const open = stageOpen(sts[0].k);
    const card = document.createElement('div'); card.className = 'region' + (open ? '' : ' locked');
    regionStyle(card, reg);
    const rivalKey = sts.map(o => o.s.rival).filter(Boolean).pop();
    card.innerHTML = `<div class="rh"><span class="ri">${regionIcon(reg)}</span><div><div class="rn">${ri+1}. ${L(reg.name)}</div><div class="rb">${open ? L(reg.blurb) : t('lockedRegion')}</div></div><canvas width="112" height="112"></canvas></div><div class="stagebtns"></div>`;
    if (rivalKey) portrait(card.querySelector('canvas'), rivalKey); else card.querySelector('canvas').remove();
    const sb = card.querySelector('.stagebtns');
    for (const { s, k } of sts){
      const ok = stageOpen(k), st = starsOf(s), b = document.createElement('button');
      b.className = 'sbtn' + (ok ? '' : ' lock') + (k === nk ? ' next' : '');
      b.innerHTML = `<b>${ok ? s.id : '🔒'}</b><span>${L(s.name)}</span><div class="st">${[0,1,2].map(i => `<span class="${i < st ? 'on' : ''}">★</span>`).join('')}</div>`;
      b.onclick = () => { if (!ok) return; sfx('ui'); openBrief(k); };
      sb.appendChild(b);
    }
    wrap.appendChild(card);
  });
  show('map'); setScene('map');
  const nx = wrap.querySelector('.sbtn.next'); if (nx) setTimeout(() => nx.scrollIntoView({ block:'center', behavior:'smooth' }), 80);
}
let briefK = 0;
function openBrief(k){
  briefK = k; const st = STAGES[k], reg = REGIONS[st.region];
  $('bRegion').innerHTML = regionIcon(reg, 'risl sm') + ' ' + L(reg.name);
  regionStyle($('bTop'), reg);
  $('bId').textContent = st.id; $('bName').textContent = L(st.name);
  portrait($('bPor'), st.rival || '먹선');
  $('bRival').textContent = st.rival
    ? t('rivalLine', castName(st.rival), L(PERSONAS[CAST[st.rival].persona].label), L(CAST[st.rival].home))
    : t('noRival');
  $('bGoal').textContent = goalText(st);
  const got = starsOf(st);
  $('bChecks').innerHTML = [goalText(st), t('sSurvive'), t('sArea', st.star3)].map((s, i) => `<div class="chk${i < got ? ' ok' : ''}"><span class="s">★</span>${s}</div>`).join('');
  $('bRule').textContent = st.tutorial ? t('ruleTut') : L(reg.blurb);
  $('bStory').hidden = !STORY[st.id];
  show('brief'); setScene('map');
}
function goStage(k){
  const st = STAGES[k];
  if (STORY[st.id] && !P.camp.seen[st.id]) playStory(st.id, () => { P.camp.seen[st.id] = 1; save(); startStage(k); });
  else startStage(k);
}

/* ---------- story ---------- */
let story = null, typeIv = 0;
function playStory(key, done){
  const lines = STORY[key]; if (!lines){ done && done(); return; }
  story = { key, lines, k:-1, done, typing:false };
  const reg = REGIONS[Math.max(0, Math.min(REGIONS.length - 1, (+key[0] || 1) - 1))];
  $('story').style.background = `linear-gradient(170deg, ${reg.sky[0]}, ${reg.sky[1]})`;
  $('sDots').innerHTML = lines.map(() => '<i></i>').join('');
  show('story'); setScene('story');
  storyNext();
}
function storyNext(){
  if (!story) return;
  story.k++;
  if (story.k >= story.lines.length){ storyEnd(); return; }
  const [who, ko, en] = story.lines[story.k], txt = P.lang === 'ko' ? ko : en;
  const por = $('sPor'); portrait(por, who); por.classList.remove('pop'); void por.offsetWidth; por.classList.add('pop');
  $('sWho').textContent = who ? castName(who) : '';
  const line = $('sLine'); line.classList.toggle('narr', !who); line.textContent = '';
  [...$('sDots').children].forEach((d, i) => d.classList.toggle('on', i <= story.k));
  clearInterval(typeIv); story.typing = true; let n = 0;
  typeIv = setInterval(() => {
    n += P.lang === 'ko' ? 1 : 2; line.textContent = txt.slice(0, n);
    if (n % 4 === 0) sfx('type');
    if (n >= txt.length){ clearInterval(typeIv); if (story) story.typing = false; }
  }, 28);
  story.full = txt;
}
function storyTap(){
  if (!story) return;
  if (story.typing){ clearInterval(typeIv); story.typing = false; $('sLine').textContent = story.full; return; }
  sfx('ui'); storyNext();
}
function storyEnd(){
  clearInterval(typeIv);
  if (!story) return;
  const d = story.done; story = null; d && d();
}
$('story').addEventListener('click', ev => { if (ev.target.id === 'storySkip') return; storyTap(); });
$('storySkip').onclick = () => { sfx('ui'); storyEnd(); };

/* ---------- settings ---------- */
function openSettings(from){
  setReturn = from;
  $('vMusic').value = Math.round(P.musicVol * 100); $('oMusic').textContent = $('vMusic').value;
  $('vSfx').value = Math.round(P.sfxVol * 100); $('oSfx').textContent = $('vSfx').value;
  $('tSound').setAttribute('aria-checked', String(!!P.sound));
  $('tVibe').setAttribute('aria-checked', String(!!P.vibe));
  applyLang();
  show('settings');
}
function closeSettings(){
  save();
  if (setReturn === 'pause' && G && G.mode === 'play' && !G.over){ show('pause'); }
  else { renderTitle(); show('title'); }
}
$('vMusic').oninput = e => { P.musicVol = e.target.value / 100; $('oMusic').textContent = e.target.value; applyAudio(); };
$('vSfx').oninput = e => { P.sfxVol = e.target.value / 100; $('oSfx').textContent = e.target.value; applyAudio(); };
$('vSfx').onchange = () => sfx('coin');
$('tSound').onclick = () => { P.sound = !P.sound; $('tSound').setAttribute('aria-checked', String(P.sound)); applyAudio(); save(); unlockAudio(); sfx('ui'); };
$('tVibe').onclick = () => { P.vibe = !P.vibe; $('tVibe').setAttribute('aria-checked', String(P.vibe)); save(); buzz(30); };
$('langEn').onclick = () => { P.lang = 'en'; save(); applyLang(); sfx('ui'); };
$('langKo').onclick = () => { P.lang = 'ko'; save(); applyLang(); sfx('ui'); };

/* ---------- end of round + rewards ---------- */
let countIv = 0, resultTOs = [];
function stopCount(){ clearInterval(countIv); resultTOs.forEach(clearTimeout); resultTOs = []; }
let resultNext = null;
function endRound(reason){
  const g = G; if (g.over) return; g.over = true;
  const p = g.player, survived = p.alive;
  const area = playerArea(g), pct = area / N * 100;
  g.peak = Math.max(g.peak, survived ? pct : 0);
  const st = standings(g), rank = st.findIndex(s => s.e === p) + 1;
  const RW = R.REWARD, X = R.XP;
  const lines = [];
  const add = (label, v) => { if (v > 0) lines.push([label, v]); };
  add(t('rwLand', pct.toFixed(1)), Math.round(pct * RW.PER_PCT));
  add(t('rwCuts', p.kills), p.kills * RW.PER_KILL);
  add(t('rwRank', rank), RW.RANK[rank-1] || 0);
  if (survived) add(t('rwSurvive'), RW.SURVIVE);
  if (reason === 'conquer') add(t('rwConquer'), RW.CONQUER);
  add(t('rwGems', g.gemsGot), g.gemsGot * RW.PER_GEM);
  if (P.lastDay !== today()){
    P.streak = P.lastDay === yesterday() ? P.streak + 1 : 1; P.lastDay = today();
    add(t('rwStreak', P.streak), Math.min(RW.STREAK_MAX, RW.STREAK_STEP * P.streak));
  }
  // stage stars
  const stage = g.stage; let stars = 0, goalOk = false, checks = [];
  const starsBefore = totalStars();
  if (stage){
    const gl = stage.goal;
    const rivalA = (st.find(s => s.e === g.rival) || { a:0 }).a;
    goalOk = gl.t === 'area' ? g.peak >= gl.n : gl.t === 'gems' ? g.gemsGot >= gl.n : gl.t === 'kills' ? p.kills >= gl.n
      : gl.t === 'beat' ? area > rivalA : gl.t === 'survive' ? (survived ? g.time : p.deathT) >= gl.n : rank <= gl.n;
    const s2 = survived, s3 = g.peak >= stage.star3;
    checks = [[goalOk, goalText(stage)], [s2, t('sSurvive')], [s3, t('sArea', stage.star3)]];
    stars = goalOk ? 1 + (s2 ? 1 : 0) + (s3 ? 1 : 0) : 0;
    // 목표까지 얼마나 왔는지 (0~1). 실패 화면에서 "조금만 더!"를 보여 주는 데 씀
    const prog = goalOk ? 1 : gl.t === 'area' ? g.peak / gl.n : gl.t === 'gems' ? g.gemsGot / gl.n : gl.t === 'kills' ? p.kills / gl.n
      : gl.t === 'beat' ? (rivalA ? area / rivalA : 0) : gl.t === 'survive' ? (survived ? g.time : p.deathT) / gl.n : gl.n / rank;
    g.result = { goalOk, prog: Math.min(1, prog), stars, rivalA, area, rank };
    const prev = starsOf(stage);
    if (stars > prev){ add(t('rwStars', stars - prev), (stars - prev) * RW.NEW_STAR); P.camp.stars[stage.id] = stars; }
    if (stage.id === STAGES[STAGES.length-1].id && goalOk) P.camp.done = true;
  }
  ensureDaily();
  for (const m of P.daily.ms){
    if (m.done) continue;
    if (m.t === 'area') m.prog = Math.max(m.prog, Math.floor(pct));
    else if (m.t === 'kills') m.prog += p.kills;
    else if (m.t === 'games') m.prog += 1;
    else if (m.t === 'combo') m.prog = Math.max(m.prog, p.bestCombo);
    else if (m.t === 'survive') m.prog += survived ? 1 : 0;
    else if (m.t === 'top') m.prog = Math.max(m.prog, rank === 1 ? 1 : 0);
    else if (m.t === 'gems') m.prog += g.gemsGot;
    if (m.prog >= m.target){ m.done = true; add(t('rwMission', missionText(m)), MISSIONS[m.t].rw); }
  }
  const coins = lines.reduce((s, l) => s + l[1], 0);
  const xpGain = Math.round(pct * X.PER_PCT) + p.kills * X.PER_KILL + (X.RANK[rank-1] || 0) + (survived ? X.SURVIVE : 0) + X.BASE;
  const oldLv = P.level, oldXp = P.xp;
  P.coins += coins; P.games++; P.kills += p.kills; if (rank === 1) P.wins++;
  P.best = Math.max(P.best, pct); P.tutorial++; P.gemsTotal += g.gemsGot;
  P.xp += xpGain;
  while (P.xp >= xpNeed(P.level)){ P.xp -= xpNeed(P.level); P.level++; }
  const newSkins = grantSkins();
  const newTrails = TRAILS.filter(tr => tr.stars > starsBefore && tr.stars <= totalStars());
  save();

  // music + jingle
  AU.setIntensity(0); AU.duck('results');
  const good = stage ? goalOk : (rank === 1 || reason === 'conquer');
  const carded = !!window.EndCard;
  if (!carded) setTimeout(() => sfx(good ? 'win' : 'lose'), reason === 'dead' ? 200 : 350);

  // headline
  $('rBadge').textContent = stage ? (goalOk ? t('badgeClear') : t('badgeFail'))
    : reason === 'dead' ? t('badgeOut') : reason === 'conquer' ? t('badgeConquer') : t('badgeTime');
  $('rRank').textContent = t('rank', rank);
  const k = g.killerName, dr = g.deathReason;
  const why = reason !== 'dead' ? '' : k ? (dr === 'head' ? t('subHead', k) : dr === 'land' ? t('subLand', k) : t('subCut', k))
    : (dr === 'own' ? t('deathOwn') : dr === 'block' ? t('deathBlock') : t('deathWall')) + '.';
  $('rSub').textContent = reason === 'dead' ? why + ' ' + t('subRanked')
    : reason === 'conquer' ? t('subConquer')
    : rank === 1 ? t('subFirst') : t('subGap', st[0].e.name, ((st[0].a - area)/N*100).toFixed(1));
  // stage card
  $('rStage').hidden = !stage;
  if (stage){
    $('rStageId').textContent = stage.id; $('rStageName').textContent = L(stage.name);
    const si = [...$('rStars').children]; si.forEach(i => i.classList.remove('on'));
    for (let i = 0; i < stars; i++) resultTOs.push(setTimeout(() => { si[i].classList.add('on'); sfx('star'); }, 500 + i * 380));
    const res = g.result, nm = $('rNear');
    nm.hidden = goalOk;
    if (!goalOk){
      const gl2 = stage.goal, pc = Math.floor(res.prog * 100);
      const more = gl2.t === 'area' ? t('nArea', Math.max(.1, gl2.n - g.peak).toFixed(1))
        : gl2.t === 'gems' ? t('nCount', gl2.n - g.gemsGot) : gl2.t === 'kills' ? t('nCount', gl2.n - p.kills)
        : gl2.t === 'beat' ? t('nBeat', castName(stage.rival), Math.max(.1, (res.rivalA - area) / N * 100).toFixed(1))
        : gl2.t === 'survive' ? t('nSec', Math.max(1, Math.ceil(gl2.n - p.deathT))) : t('nRank', rank - gl2.n);
      nm.innerHTML = `<b>${t('nPct', pc)}</b><span>${more}</span><div class="nbar"><i style="width:0%"></i></div>`;
      resultTOs.push(setTimeout(() => { const bi = nm.querySelector('.nbar i'); if (bi) bi.style.width = pc + '%'; }, 200));
    }
    $('rChecks').innerHTML = checks.map(([ok, s]) => `<div class="chk${ok ? ' ok' : ''}"><span class="s">${ok ? '★' : '☆'}</span>${s}</div>`).join('');
    const gl = stage.goal.t;
    $('rHint').textContent = goalOk ? '' : (dr === 'own' && reason === 'dead') ? t('hOwn')
      : gl === 'area' ? t('hArea') : gl === 'gems' ? t('hGems') : gl === 'beat' ? t('hBeat', castName(stage.rival))
      : gl === 'kills' ? t('hKills') : gl === 'survive' ? t('hSurvive') : t('hRank');
  }
  $('rPct').textContent = pct.toFixed(1) + '%';
  $('rKills').textContent = p.kills;
  $('rCombo').textContent = 'x' + p.bestCombo;
  $('rRewards').innerHTML = lines.map(l => `<div class="rw"><span>${l[0]}</span><b>+${l[1]}</b></div>`).join('') || `<div class="rw"><span>${t('rwNone')}</span><b>+0</b></div>`;
  $('rUnlocks').innerHTML = (P.level > oldLv ? `<div class="unlock"><div class="sw" style="background:var(--blue);box-shadow:0 4px 0 var(--blue-dark);display:grid;place-items:center;color:#fff;font-family:var(--f-display);font-size:18px">${P.level}</div><div><b>${t('levelUp')}</b><br>${t('reachedLv', P.level)}</div></div>` : '')
    + newSkins.map(i => `<div class="unlock"><div class="sw" style="${swatchStyle(SKINS[i])}"></div><div><b>${t('newSkin', L(SKINS[i].name))}</b><br>${t('pickAtHome')}</div></div>`).join('')
    + newTrails.map(tr => `<div class="unlock"><div class="sw" style="background:var(--paper);display:grid;place-items:center"><i style="display:block;width:34px;height:9px;border-radius:5px;${trailSwatch(tr.id)}"></i></div><div><b>${t('newTrail', L(tr.name))}</b><br>${t('pickAtHome')}</div></div>`).join('');
  $('rXpTxt').textContent = '+' + xpGain + ' XP';
  $('rLv').textContent = 'Lv ' + oldLv;
  const bar = $('rXp');
  bar.style.transition = 'none'; bar.style.width = (oldXp / xpNeed(oldLv) * 100) + '%';
  resultTOs.push(setTimeout(() => {
    bar.style.transition = '';
    if (P.level > oldLv){
      bar.style.width = '100%';
      resultTOs.push(setTimeout(() => { bar.style.transition = 'none'; bar.style.width = '0%'; $('rLv').textContent = 'Lv ' + P.level; sfx('lvl');
        resultTOs.push(setTimeout(() => { bar.style.transition = ''; bar.style.width = (P.xp / xpNeed(P.level) * 100) + '%'; }, 40)); }, 950));
    } else bar.style.width = (P.xp / xpNeed(P.level) * 100) + '%';
  }, 300));
  const tot = $('rTotal'); let shown = 0; const steps = Math.max(1, Math.min(30, coins));
  tot.textContent = '0'; clearInterval(countIv);
  countIv = setInterval(() => { shown = Math.min(coins, shown + Math.ceil(coins / steps)); tot.textContent = shown; if (shown % 3 === 0) sfx('coin'); if (shown >= coins) clearInterval(countIv); }, 35);
  // buttons
  const kIdx = stage ? STAGES.indexOf(stage) : -1;
  if (!stage){ $('homeBtn').textContent = t('home'); $('againBtn').textContent = t('again'); resultNext = startFree; }
  else {
    $('homeBtn').textContent = t('toMap');
    const endKey = stage.id[0] + '-end', isLast = kIdx === STAGES.length - 1;
    if (goalOk){
      $('againBtn').textContent = isLast ? (STORY[endKey] && !P.camp.seen[endKey] ? t('ending') : t('toMap')) : t('next');
      resultNext = () => {
        const proceed = () => { if (!isLast) openBrief(kIdx + 1); else openMap(); };
        if (stage.id.endsWith('-3') && STORY[endKey] && !P.camp.seen[endKey]) playStory(endKey, () => { P.camp.seen[endKey] = 1; save(); proceed(); });
        else proceed();
      };
    } else { $('againBtn').textContent = t('retry'); resultNext = () => startStage(kIdx); }
  }
  if (carded){
    const music = AU.current();
    resultTOs.push(setTimeout(() => {
      if (G !== g) return;
      AU.stopNow();
      EndCard.show({ img: good ? 'art/end/win.webp' : 'art/end/lose.webp', win: good, cue: good ? 'end_win' : 'end_lose',
        title: good ? t('ecWin') : t('ecLose'), sub: good ? t('ecWinSub') : t('ecLoseSub'), hint: t('ecTap') })
        .then(() => { if (G !== g) return; if (music) AU.play(music); AU.duck('results'); show('results'); });
    }, reason === 'dead' ? 500 : 400));
  } else resultTOs.push(setTimeout(() => { if (G === g) show('results'); }, reason === 'dead' ? 0 : 250));
}

/* ---------- wiring ---------- */
$('campBtn').onclick = () => {
  sfx('ui'); unlockAudio();
  if (!totalStars() && !P.camp.seen['1-1']) goStage(0); // 처음이면 바로 이야기 → 1-1
  else openMap();
};
$('playBtn').onclick = () => { sfx('ui'); startFree(); };
$('introBtn').onclick = () => { sfx('ui'); openIntro(); };
$('intro').onclick = () => { if (TT.Intro.running){ sfx('ui'); TT.Intro.next(); } };
$('introSkip').onclick = ev => { ev.stopPropagation(); sfx('ui'); TT.Intro.skip(); };
$('againBtn').onclick = () => { sfx('ui'); resultNext && resultNext(); };
$('homeBtn').onclick = () => { sfx('ui'); if (G && G.stage) openMap(); else goHome(); };
$('howBtn').onclick = () => { sfx('ui'); show('howto'); };
$('howClose').onclick = () => { sfx('ui'); renderTitle(); show('title'); };
$('mapBack').onclick = () => { sfx('ui'); goHome(); };
$('briefBack').onclick = () => { sfx('ui'); openMap(); };
$('bGo').onclick = () => { sfx('ui'); goStage(briefK); };
$('bStory').onclick = () => { sfx('ui'); const k = briefK; playStory(STAGES[k].id, () => openBrief(k)); };
$('setBtn').onclick = () => { sfx('ui'); openSettings('title'); };
$('setBack').onclick = () => { sfx('ui'); closeSettings(); };
$('setDone').onclick = () => { sfx('ui'); closeSettings(); };
$('pSetBtn').onclick = () => { sfx('ui'); openSettings('pause'); };
$('pauseBtn').onclick = () => { togglePause(); };
$('resumeBtn').onclick = () => { sfx('ui'); togglePause(); };
$('exitBtn').onclick = () => { sfx('ui'); G.over = true; AU.setIntensity(1); save(); goHome(); };
$('quitBtn').onclick = () => { sfx('ui'); const st = G && G.stage; G.over = true; AU.setIntensity(1); if (st) openMap(); else goHome(); };

let last = performance.now(), fpsN = 0, fpsT = 0, fps = 60;
function frame(now){
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  fpsN++; fpsT += dt; if (fpsT >= 1){ fps = fpsN / fpsT; fpsN = 0; fpsT = 0; }
  if (G){
    try { update(dt); camera(dt); render(); hud(dt); }
    catch(e){ console.error(e); }
  }
  requestAnimationFrame(frame);
}

// 자동 테스트용 (헤드리스 브라우저)
window.__ttang = {
  get G(){ return G; }, get P(){ return P; }, get screen(){ return screen; }, get fps(){ return fps; },
  start: startFree, home: goHome, stage: k => startStage(k), map: openMap, brief: openBrief, stages: STAGES,
  sim(seconds, dt = 1/60){ for (let s = 0; s < seconds && !G.over; s += dt){ update(dt); camera(dt); } render(); hud(1); },
  queue: queueDir, back: handleBack, audio: () => AU._debug(),
  autopilot(on){ if (G) G.autopilot = !!on; }, intro: () => TT.Intro, openIntro: () => openIntro()
};

resize();
applyLang(); applyAudio();
goHome();
if (!P.introSeen) openIntro();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')){
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
})();
