/* 땅따 러시 — 코드로 만드는 음악과 효과음 (Web Audio, 파일 없음)
 * - 장면/지역별 테마: 조성, 템포, 악기 음색, 드럼 패턴이 다름
 * - 레이어: 패드(화음) + 베이스 + 드럼 + 멜로디 + 아르페지오
 * - 강도: 0 잔잔 / 1 보통 / 2 남은 30초(템포↑, 16비트 하이햇, 아르페지오) / 3 마지막 10초
 * - 큰 땅을 먹으면 다음 8분음표에 맞춰 심벌 + 화음 찌르기 + 상승 아르페지오
 * - 룩어헤드 스케줄러(25ms 간격, 0.12초 앞까지 예약)로 끊김 없이
 */
(function(){
'use strict';
const TT = window.TT = window.TT || {};
const A = TT.Audio = {};

let ctx = null, master, comp, musicGain, musicTone, mDry, mWet, conv, sfxGain, sfxWet, noiseBuf;
const vol = { music: 0.7, sfx: 0.8, muted: false };
let duckLevel = 1, duckFreq = 18000;

/* ---------- 음계와 테마 ---------- */
const SC = {
  major:[0,2,4,5,7,9,11], minor:[0,2,3,5,7,8,10], harm:[0,2,3,5,7,8,11], dorian:[0,2,3,5,7,9,10],
  phrygdom:[0,1,4,5,7,8,10], lydian:[0,2,4,6,7,9,11], mixo:[0,2,4,5,7,9,10]
};
const KITS = {
  soft: { k:'x.......x.......', s:'........x.......', h:'..x...x...x...x.', hv:.6 },
  pop:  { k:'x...x...x...x...', s:'....x.......x...', h:'..x...x...x...x.', h2:'xxxxxxxxxxxxxxxx', k3:'x.x.x.x.x.x.x.x.', p:'............x...' },
  tres: { k:'x..x..x...x.x...', s:'....x.......x...', h:'x.x.x.x.x.x.x.x.', h2:'xxxxxxxxxxxxxxxx', k3:'x..x..x.x..x..x.', p:'..x...x..x....x.' },
  half: { k:'x.........x.....', s:'........x.......', h:'x.x.x.x.x.x.x.x.', h2:'xxxxxxxxxxxxxxxx', k3:'x...x...x...x...', p:'......x.......x.' },
  rock: { k:'x.x...x.x.x...x.', s:'....x.......x...', h:'x.x.x.x.x.x.x.x.', h2:'xxxxxxxxxxxxxxxx', k3:'x.x.x.x.x.x.x.xx', p:'....x.......x..x' },
};
const THEMES = {
  title:   { bpm:112, root:60, sc:'major',   prog:[0,5,3,4], lead:'pluck',  pad:'tri', bass:'r...r.o.r...r.o.', kit:'soft', seed:3 },
  map:     { bpm:100, root:67, sc:'mixo',    prog:[0,6,3,0], lead:'bell',   pad:'tri', bass:'r.......f.......', kit:'soft', seed:8 },
  story:   { bpm:84,  root:60, sc:'major',   prog:[0,3,5,4], lead:'bell',   pad:'tri', bass:'r...............', kit:null,   seed:5, sparse:true },
  field:   { bpm:126, root:62, sc:'major',   prog:[0,4,5,3], lead:'square', pad:'tri', bass:'r.r.o.r.r.r.o.f.', kit:'pop',  seed:11 },
  desert:  { bpm:128, root:57, sc:'phrygdom',prog:[0,3,1,0], lead:'saw',    pad:'saw', bass:'r..r..r.r..r..o.', kit:'tres', seed:21, swing:.1 },
  ice:     { bpm:120, root:64, sc:'minor',   prog:[0,5,2,6], lead:'bell',   pad:'tri', bass:'r.....r.r.....f.', kit:'half', seed:31 },
  volcano: { bpm:138, root:55, sc:'harm',    prog:[0,5,3,4], lead:'saw',    pad:'saw', bass:'r.rro.r.r.rro.f.', kit:'rock', seed:41 },
  sky:     { bpm:132, root:65, sc:'lydian',  prog:[0,1,5,4], lead:'square', pad:'tri', bass:'r.r.o.r.f.r.o.r.', kit:'pop',  seed:51 },
};
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed){ let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 테마마다 멜로디를 시드로 만들어 둔다 (A, A', 시퀀스, 마무리) */
const RHY = ['x.x.x..x.x.x....','x..x..x.x.x.x...','x.x.xx.x..x.x...','x...x.x.x.x.x.x.','x.x...x.x.x.x...','x..x..x...x.x.x.','x.x.x.x.x...x...'];
function makeMelody(th, salt){
  const R = rng(th.seed * 7 + salt), sc = SC[th.sc];
  const rA = RHY[(R() * RHY.length) | 0], rB = RHY[(R() * RHY.length) | 0];
  const bars = []; let cur = 9;
  const genBar = (b, rh) => {
    const deg = th.prog[b], tones = [deg, deg + 2, deg + 4], notes = [];
    for (let s = 0; s < 16; s++){
      if (rh[s] !== 'x') continue;
      if (th.sparse && s % 4 && R() < .6) continue;
      if (s % 4 === 0){
        let best = cur, bd = 99;
        for (const c of tones) for (let o = -14; o <= 14; o += 7){
          const v = c + o; if (v < 5 || v > 15) continue;
          const d = Math.abs(v - cur) + R() * 1.5; if (d < bd){ bd = d; best = v; }
        }
        cur = best;
      } else cur = clamp(cur + [-1, 1, 1, -1, 2, -2, 0][(R() * 7) | 0], 5, 15);
      notes.push({ s, i: cur });
    }
    return notes;
  };
  bars[0] = genBar(0, rA); bars[1] = genBar(1, rB);
  const sh = th.prog[2] - th.prog[0];
  bars[2] = bars[0].map(n => { let i = n.i + sh; while (i > 15) i -= 7; while (i < 5) i += 7; return { s:n.s, i }; });
  bars[3] = genBar(3, rB).filter(n => n.s <= 10);
  const r3 = th.prog[3]; bars[3].push({ s:12, i: r3 + 7 <= 15 ? r3 + 7 : r3 });
  for (const bar of bars){
    for (let k = 0; k < bar.length; k++){ const nx = k + 1 < bar.length ? bar[k+1].s : 16; bar[k].len = clamp(nx - bar[k].s, 1, 4); }
  }
  const mb = th.root > 62 ? th.root - 12 : th.root;
  return bars.map(bar => bar.map(n => ({ s:n.s, len:n.len, m: mb + 12 * Math.floor(n.i / 7) + sc[((n.i % 7) + 7) % 7] })));
}
for (const k in THEMES){ const t = THEMES[k]; t.mel = [makeMelody(t, 1), makeMelody(t, 2)]; }

function chordNotes(th, deg, base){
  const sc = SC[th.sc], out = [];
  for (const k of [0, 2, 4]){ const i = deg + k; out.push(base + 12 * Math.floor(i / 7) + sc[i % 7]); }
  return out;
}

/* ---------- 오디오 그래프 ---------- */
function build(){
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  try { ctx = new AC({ latencyHint:'playback' }); } catch(e){ try { ctx = new AC(); } catch(e2){ ctx = null; return false; } }
  comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
  master = ctx.createGain(); master.gain.value = vol.muted ? 0 : 1;
  master.connect(comp); comp.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = vol.music * .55;
  musicTone = ctx.createBiquadFilter(); musicTone.type = 'lowpass'; musicTone.frequency.value = 18000; musicTone.Q.value = .4;
  musicTone.connect(musicGain); musicGain.connect(master);
  mDry = ctx.createGain(); mDry.connect(musicTone);
  mWet = ctx.createGain(); mWet.gain.value = .32;
  conv = ctx.createConvolver(); conv.buffer = impulse(2.2, 2.6);
  mWet.connect(conv); conv.connect(musicTone);
  sfxGain = ctx.createGain(); sfxGain.gain.value = vol.sfx * .9; sfxGain.connect(master);
  sfxWet = ctx.createGain(); sfxWet.gain.value = .18; sfxWet.connect(conv);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (window.BGM) BGM.init(ctx, musicTone, BGM_FILES, 'media/music/');
  return true;
}
function impulse(sec, decay){
  const len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++){
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++){ const k = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, decay) * (i < 90 ? i / 90 : 1); }
  }
  return buf;
}

/* ---------- 악기 ---------- */
function env(t, a, peak, dec, sus, end, rel){
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (sus < 1) g.gain.setTargetAtTime(Math.max(0.0001, peak * sus), t + a, dec / 3);
  g.gain.setTargetAtTime(0.0001, end, rel / 4);
  return g;
}
function noise(t, dur){ const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.start(t, Math.random() * .5); s.stop(t + dur); return s; }

function kick(t, v){
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + .13);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + .32);
  o.connect(g); g.connect(mDry); o.start(t); o.stop(t + .34);
}
function snare(t, v){
  const n = noise(t, .2), hp = ctx.createBiquadFilter(), g = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 1400;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + .16);
  n.connect(hp); hp.connect(g); g.connect(mDry); g.connect(mWet);
  const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + .08);
  og.gain.setValueAtTime(v * .7, t); og.gain.exponentialRampToValueAtTime(0.001, t + .09);
  o.connect(og); og.connect(mDry); o.start(t); o.stop(t + .1);
}
function hat(t, v, open){
  const n = noise(t, open ? .3 : .06), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  bp.type = 'highpass'; bp.frequency.value = 7500;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + (open ? .25 : .045));
  n.connect(bp); bp.connect(g); g.connect(mDry);
}
function perc(t, v){
  const n = noise(t, .12), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.5;
  g.gain.setValueAtTime(0.0001, t);
  for (const d of [0, .012, .024]){ g.gain.setValueAtTime(v, t + d); g.gain.exponentialRampToValueAtTime(v * .2, t + d + .01); }
  g.gain.exponentialRampToValueAtTime(0.001, t + .12);
  n.connect(bp); bp.connect(g); g.connect(mDry); g.connect(mWet);
}
function crash(t, v, dest){
  const n = noise(t, 1.6), hp = ctx.createBiquadFilter(), g = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 4500;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
  n.connect(hp); hp.connect(g); g.connect(dest || mDry); g.connect(mWet);
}
function riser(t, dur, v){
  const n = noise(t, dur + .05), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(5000, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * .9); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + .05);
  n.connect(bp); bp.connect(g); g.connect(mDry); g.connect(mWet);
}
function bass(t, m, dur, v){
  const o = ctx.createOscillator(), lp = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m), t);
  lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(260, t + .16);
  const g = env(t, .006, v, .2, .6, t + dur, .08);
  o.connect(lp); lp.connect(g); g.connect(mDry); o.start(t); o.stop(t + dur + .15);
  const s = ctx.createOscillator(), sg = env(t, .006, v * .8, .2, .8, t + dur, .08);
  s.type = 'sine'; s.frequency.setValueAtTime(mtof(m - 12), t); s.connect(sg); sg.connect(mDry); s.start(t); s.stop(t + dur + .15);
}
function pad(t, notes, dur, kind, v){
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'saw' ? 1300 : 2200; lp.Q.value = .7;
  const g = env(t, .12, v, .5, .75, t + dur - .05, .35);
  lp.connect(g); g.connect(mDry); g.connect(mWet);
  for (const m of notes) for (const det of [-8, 8]){
    const o = ctx.createOscillator(); o.type = kind === 'saw' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(mtof(m), t); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + .5);
  }
}
function lead(t, m, dur, kind, v, dest){
  const f = mtof(m), out = dest || mDry;
  if (kind === 'bell'){
    const c = ctx.createOscillator(), mo = ctx.createOscillator(), mg = ctx.createGain();
    c.type = 'sine'; mo.type = 'sine'; c.frequency.setValueAtTime(f, t); mo.frequency.setValueAtTime(f * 3.5, t);
    mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * .05, t + .6);
    mo.connect(mg); mg.connect(c.frequency);
    const g = env(t, .004, v * 1.3, .5, .15, t + Math.max(.4, dur), .5);
    c.connect(g); g.connect(out); g.connect(dest ? sfxWet : mWet);
    c.start(t); mo.start(t); c.stop(t + dur + 1); mo.stop(t + dur + 1);
    return;
  }
  const o = ctx.createOscillator(), lp = ctx.createBiquadFilter();
  o.type = kind === 'saw' ? 'sawtooth' : kind === 'pluck' ? 'triangle' : 'square';
  o.frequency.setValueAtTime(f, t);
  lp.type = 'lowpass'; lp.Q.value = 2;
  lp.frequency.setValueAtTime(kind === 'saw' ? 3600 : 3000, t); lp.frequency.exponentialRampToValueAtTime(kind === 'saw' ? 1200 : 1800, t + .25);
  if (dur > .3){ // 긴 음에 비브라토
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + .25);
    lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + .3);
  }
  const g = env(t, .006, v, kind === 'pluck' ? .2 : .25, kind === 'pluck' ? .1 : .45, t + dur, .12);
  o.connect(lp); lp.connect(g); g.connect(out); g.connect(dest ? sfxWet : mWet);
  o.start(t); o.stop(t + dur + .3);
}
function blip(t, m, dur, v, dest){
  const o = ctx.createOscillator(), g = env(t, .003, v, .08, .2, t + dur, .05);
  o.type = 'triangle'; o.frequency.setValueAtTime(mtof(m), t);
  o.connect(g); g.connect(dest || mDry); g.connect(dest ? sfxWet : mWet); o.start(t); o.stop(t + dur + .1);
}

/* ---------- 스케줄러 ---------- */
let th = null, pending = null, step = 0, bar = 0, nextT = 0, timer = null;
let intensity = 1, accentQ = 0;
/* 오케스트라 녹음 (js/bgm.js): 파일 이름 -> 반복 길이(초). 스테이지는 남은 30초용 빠른 버전(_hurry)도 있음.
   녹음이 나오는 동안 코드 음악은 박자만 세고(큰 땅 강조음이 화음에 맞도록) 소리는 내지 않는다.
   파일이 아직 없거나 못 받으면 코드 음악이 그대로 나온다. */
const BGM_FILES = {"end_win": 10.945, "end_lose": 12.251, 
  title: 137.1429, map: 153.6, story: 182.8571,
  field: 129.5238, field_hurry: 28.2353, desert: 127.5, desert_hurry: 27.8261,
  ice: 128.0, ice_hurry: 29.5385, volcano: 118.2609, volcano_hurry: 25.7718,
  sky: 116.3636, sky_hurry: 26.8531
};
const HURRY = { field:1, desert:1, ice:1, volcano:1, sky:1 };
let fileOn = false, fileName = null;
function themeId(){ return th ? Object.keys(THEMES).find(k => THEMES[k] === th) : ''; }
function syncFile(t){
  if (!window.BGM) return;
  const id = themeId(), name = id + (intensity >= 2 && HURRY[id] ? '_hurry' : '');
  if (name === fileName) return;
  fileName = name;
  if (!BGM.has(name)){ fileOn = false; BGM.stop(.6); return; }
  if (HURRY[id]) BGM.prefetch([id + '_hurry']);
  if (!BGM.bufs[name]) fileOn = false; // not downloaded yet: the code music fills in until it is
  BGM.play(name, { when: t - (bar % 16) * stepDur() * 16, fadeIn: .5, fadeOut: .6,
    onStart: () => { if (fileName === name) fileOn = true; },
    onFail: () => { if (fileName === name) fileOn = false; } });
}
function stepDur(){ return 60 / (th.bpm * (intensity >= 3 && !fileOn ? 1.15 : intensity >= 2 ? 1.08 : 1)) / 4; }

function scheduleStep(t){
  const s = step % 16, kit = th.kit ? KITS[th.kit] : null, I = intensity;
  const deg = th.prog[bar % 4], sec = Math.floor(bar / 4) % 4;
  if (s === 0) syncFile(t);
  if (!fileOn){
  // 화음 (마디 시작)
  if (s === 0){
    const d = stepDur() * 16;
    pad(t, chordNotes(th, deg, th.root), d, th.pad, th.pad === 'saw' ? .035 : .05);
  }
  // 베이스
  const bc = th.bass[s];
  if (bc !== '.' && I >= 0){
    const r = th.root - 24 + SC[th.sc][deg % 7] + (deg >= 7 ? 12 : 0);
    bass(t, r + (bc === 'o' ? 12 : bc === 'f' ? 7 : 0), stepDur() * 1.6, I === 0 ? .1 : .15);
  }
  // 드럼
  if (kit && I >= 1){
    const kp = I >= 3 && kit.k3 ? kit.k3 : kit.k;
    if (kp[s] === 'x') kick(t, .55);
    if (kit.s[s] === 'x') snare(t, .2);
    const hp = I >= 2 && kit.h2 ? kit.h2 : kit.h;
    if (hp[s] === 'x') hat(t, (s % 4 === 2 ? .07 : .045) * (kit.hv || 1), I >= 2 && s === 14);
    if (kit.p && kit.p[s] === 'x') perc(t, .08);
    if (I >= 3 && bar % 2 === 1 && s >= 12) snare(t, .08 + (s - 12) * .03);
  } else if (kit && I === 0 && kit.h[s] === 'x') hat(t, .03, false);
  // 멜로디: 4마디 단위로 A / A' / 쉬는 구간(아르페지오) / A
  const restSection = sec === 2 && I < 2;
  if (!restSection && I >= 1){
    const mel = th.mel[sec === 1 ? 1 : 0][bar % 4];
    for (const n of mel) if (n.s === s){
      const up = (I >= 2 && sec !== 0 && n.m < 80) ? 12 : 0;
      lead(t, n.m + up, stepDur() * n.len * .9, th.lead, th.lead === 'bell' ? .1 : .075);
    }
  }
  // 아르페지오
  if (I >= 2 || restSection || th.sparse){
    if (s % (th.sparse ? 4 : 1) === 0){
      const ch = chordNotes(th, deg, th.root + 12), m = ch[s % 3] + (s % 6 >= 3 ? 12 : 0);
      blip(t, m, stepDur() * .8, I >= 2 ? .045 : .03);
    }
  }
  }
  // 큰 땅 강조 (8분음표 박자에 맞춤)
  if (accentQ && s % 2 === 0){
    const lvl = accentQ; accentQ = 0;
    crash(t, lvl >= 2 ? .22 : .14);
    const ch = chordNotes(th, deg, th.root + 12);
    for (const m of ch) lead(t, m, .22, 'saw', .05);
    const sd = stepDur() / 2;
    [...ch, ch[0] + 12, ch[1] + 12].slice(0, lvl >= 2 ? 5 : 4).forEach((m, k) => blip(t + k * sd, m + 12, sd * 1.5, .06));
    if (lvl >= 2) kick(t, .6);
  }
}

function tick(){
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (pending !== null && (!th || step % 4 === 0)){
    th = pending ? THEMES[pending] : null; pending = null; step = 0; bar = 0;
    if (!th && window.BGM){ BGM.stop(.6); fileName = null; fileOn = false; }
    nextT = Math.max(nextT, now + .06);
  }
  if (!th) return;
  if (nextT < now - .2) nextT = now + .05; // 백그라운드에서 돌아왔을 때
  while (nextT < now + .12){
    const sw = (th.swing && step % 2) ? stepDur() * th.swing : 0;
    try { scheduleStep(nextT + sw); } catch(e){}
    nextT += stepDur(); step++;
    if (step % 16 === 0) bar++;
  }
}

/* ---------- 효과음 ---------- */
function sfxNow(){ return ctx.currentTime + .005; }
function tone(f, dur, type, v, when, slide){
  const t = sfxNow() + (when || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + dur + .03);
}
function keyRoot(){ return (th || THEMES.field).root; }
function keyScale(){ return SC[(th || THEMES.field).sc]; }
function scaleNote(i, base){ const sc = keyScale(); return base + 12 * Math.floor(i / sc.length) + sc[((i % sc.length) + sc.length) % sc.length]; }

const SFX = {
  cap(n){ // 땅 먹기: 크기만큼 지금 조성의 음계를 올라감
    const k = Math.min(6, 1 + Math.floor(n)), t = sfxNow(), base = keyRoot() + 12;
    for (let i = 0; i < k; i++) lead(t + i * .05, scaleNote(i * 2, base), .16, 'pluck', .11, sfxGain);
    if (n >= 3) lead(t + k * .05, scaleNote(k * 2, base) , .4, 'bell', .08, sfxGain);
  },
  kill(){ tone(880, .08, 'square', .05); tone(1320, .18, 'triangle', .08, .06); const t = sfxNow(); crash(t, .06, sfxGain); },
  die(){ tone(392, .55, 'triangle', .1, 0, .5); tone(294, .6, 'sine', .07, .12, .6); },
  tick(){ tone(1250, .05, 'sine', .07, 0, .7); },
  go(){ tone(660, .1, 'triangle', .08); tone(990, .25, 'triangle', .09, .1); },
  count(){ tone(523, .1, 'triangle', .08); },
  lvl(){ [0, 2, 4, 7].forEach((i, k) => lead(sfxNow() + k * .09, scaleNote(i, 72), .25, 'pluck', .1, sfxGain)); },
  coin(){ tone(1568, .05, 'square', .025); tone(2093, .07, 'square', .02, .03); },
  gem(){ const t = sfxNow(); lead(t, 88, .2, 'bell', .08, sfxGain); lead(t + .07, 95, .35, 'bell', .07, sfxGain); },
  star(){ const t = sfxNow(); [79, 84, 88].forEach((m, k) => lead(t + k * .04, m, .5, 'bell', .07, sfxGain)); },
  goal(){ const t = sfxNow(), r = keyRoot() + 12; [0, 4, 7, 12].forEach((d, k) => lead(t + k * .08, r + d, .3, 'square', .07, sfxGain)); lead(t + .32, r + 16, .6, 'bell', .08, sfxGain); },
  ui(){ tone(880, .04, 'triangle', .05); },
  type(){ tone(1400 + Math.random() * 200, .02, 'triangle', .015); },
  turn(){ tone(620, .025, 'triangle', .02); },
  win(){ const t = sfxNow(), r = 72; [0, 4, 7, 12, 16].forEach((d, k) => lead(t + k * .1, r + d, .35, 'square', .07, sfxGain)); [0, 4, 7].forEach(d => lead(t + .55, r + d, 1.2, 'bell', .06, sfxGain)); crash(t + .55, .08, sfxGain); },
  lose(){ const t = sfxNow(); [67, 64, 60].forEach((m, k) => lead(t + k * .16, m, .35, 'pluck', .08, sfxGain)); lead(t + .5, 62, .9, 'bell', .06, sfxGain); },
};

/* ---------- 공개 함수 ---------- */
A.unlock = () => {
  if (!ctx && !build()) return null;
  if (ctx.state === 'suspended' && !A.hidden){ try { ctx.resume(); } catch(e){} }
  if (!timer) timer = setInterval(tick, 25);
  return ctx;
};
A.ready = () => !!ctx && ctx.state === 'running';
A.play = name => {
  const cur = th ? Object.keys(THEMES).find(k => THEMES[k] === th) : '';
  if (cur === name && pending === null) return;
  pending = name || '';
};
A.stopNow = () => { pending = null; th = null; fileName = null; fileOn = false; if (window.BGM) BGM.stop(.4); };
A.current = () => pending !== null ? pending : (th ? Object.keys(THEMES).find(k => THEMES[k] === th) : '');
A.setIntensity = lv => {
  if (lv === intensity) return;
  if (lv >= 2 && intensity < 2 && ctx && th && ctx.state === 'running') riser(ctx.currentTime + .02, .9, .1);
  intensity = lv;
};
A.accent = lvl => { if (th && intensity >= 1) accentQ = Math.max(accentQ, lvl); };
A.sfx = (name, n) => {
  if (!ctx || ctx.state !== 'running' || vol.muted || vol.sfx <= 0) return;
  try { SFX[name] && SFX[name](n); } catch(e){}
};
function applyMix(){
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(vol.muted ? 0 : 1, t, .05);
  musicGain.gain.setTargetAtTime(vol.music * .55 * duckLevel, t, .12);
  musicTone.frequency.setTargetAtTime(duckFreq, t, .12);
  sfxGain.gain.setTargetAtTime(vol.sfx * .9, t, .05);
}
A.setVolume = (o) => { Object.assign(vol, o); applyMix(); };
/* 덕킹: normal(평소) / pause(일시정지: 작고 먹먹하게) / story(대화: 조금 작게) / menu */
A.duck = mode => {
  const M = { normal:[1, 18000], pause:[.45, 650], story:[.6, 3200], menu:[.85, 9000], results:[.7, 5000] }[mode] || [1, 18000];
  duckLevel = M[0]; duckFreq = M[1]; applyMix();
};
A.hidden = false;
A.suspend = () => { A.hidden = true; if (ctx && ctx.state === 'running'){ try { ctx.suspend(); } catch(e){} } };
A.resume = () => { A.hidden = false; if (ctx && ctx.state === 'suspended'){ try { ctx.resume(); } catch(e){} } };
A._debug = () => ({ state: ctx && ctx.state, theme: A.current(), intensity, step, bar });
})();
