/* Ttangtta Rush / 땅따 러시 — 게임 소개(인트로)
 * 그림은 전부 코드로 그린다(캔버스). 장면 5개, 약 28초. 화면을 누르면 다음 장면, '건너뛰기'로 바로 끝.
 * 움직임 줄이기(prefers-reduced-motion) 설정이면 애니메이션 없이 각 장면의 마지막 그림만 보여 준다.
 */
(() => {
'use strict';
const TT = window.TT = window.TT || {};

/* 장면: 글 키(i18n), 길이(초) */
const SCENES = [
  { k:'in0', d:5.5 },  // 헌정
  { k:'in1', d:5.5 },  // 알록달록한 큰 지도
  { k:'in2', d:5.5 },  // 하룻밤에 지워진 지도
  { k:'in3', d:7.0 },  // 하는 방법: 나가서 선 긋고 돌아오기
  { k:'in4', d:5.5 },  // 조심 + 색을 되찾자
];
const COLS = 10, ROWS = 8;
const LAND = ['#7BC96F', '#F2B35E', '#7CC8EE', '#F0806A', '#A99BF0']; // 들판, 사막, 얼음, 화산, 하늘
const GREY = '#E6E8EC', ME = { c:'#19B394', l:'#8EE3CF', d:'#0E7A64' }, RIVAL = { c:'#FF8A1F', l:'#FFC890', d:'#C25E05' };
const HOME = { c0:1, c1:3, r0:3, r1:5 };
/* 3장면: 집에서 나가 한 바퀴 돌고 돌아오는 길 */
const PATH1 = [[3,4],[4,4],[5,4],[6,4],[6,3],[6,2],[5,2],[4,2],[3,2],[2,2],[2,3]];
const FILL1 = { c0:2, c1:6, r0:2, r1:4 };
/* 4장면: 한 번 더 나갔다가 상대가 오기 직전에 돌아오기 */
const PATH2 = [[6,4],[7,4],[8,4],[8,5],[8,6],[7,6],[6,6],[5,6],[5,5],[5,4]];
const FILL2 = { c0:5, c1:8, r0:4, r1:6 };

let cv, cx, raf = 0, last = 0, idx = 0, sT = 0, onDone = null, reduce = false;
let W = 0, H = 0, dpr = 1, cs = 0, ox = 0, oy = 0;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = p => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
const easeBack = p => { p = clamp(p, 0, 1); const s = 1.5; return 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); };
function shade(hex, f){
  const n = parseInt(hex.slice(1), 16), k = v => clamp(Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f), 0, 255);
  return '#' + ((k(n >> 16) << 16) | (k((n >> 8) & 255) << 8) | k(n & 255)).toString(16).padStart(6, '0');
}
function regionOf(c, r){
  if (c >= 3 && c <= 6 && r >= 3 && r <= 4) return 4;
  return (r < 4 ? 0 : 2) + (c < 5 ? 0 : 1);
}
const inBox = (c, r, b) => c >= b.c0 && c <= b.c1 && r >= b.r0 && r <= b.r1;

function resize(){
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cs = Math.floor(Math.min(W * .88 / COLS, H * .5 / ROWS));
  ox = Math.round((W - cs * COLS) / 2); oy = Math.round(H * .4 - cs * ROWS / 2);
}

/* 칸 하나(2.5D: 위 면 + 옆 면) */
function cell(c, r, col, h, lift, alpha){
  const x = ox + c * cs, y = oy + r * cs - lift, g = Math.max(1, cs * .06), s = cs - g;
  cx.globalAlpha = alpha;
  cx.fillStyle = shade(col, -.25);
  rr(x + g / 2, y + g / 2 - h + s * .18, s, s, cs * .18); cx.fill();
  cx.fillStyle = col;
  rr(x + g / 2, y + g / 2 - h, s, s, cs * .18); cx.fill();
  cx.globalAlpha = 1;
}
function rr(x, y, w, h, r){
  cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
}
/* 동글동글 캐릭터(눈 둘) */
function buddy(px, py, pal, dir, bob){
  const s = cs * .82, x = ox + px * cs + (cs - s) / 2, y = oy + py * cs + (cs - s) / 2 - cs * .3 - bob;
  cx.fillStyle = 'rgba(29,39,56,.18)'; cx.beginPath(); cx.ellipse(x + s / 2, oy + py * cs + cs * .72, s * .42, s * .14, 0, 0, Math.PI * 2); cx.fill();
  cx.fillStyle = pal.d; rr(x, y + s * .16, s, s, s * .28); cx.fill();
  cx.fillStyle = pal.c; rr(x, y, s, s, s * .28); cx.fill();
  const ex = dir[0] * s * .1, ey = dir[1] * s * .1;
  for (const k of [-1, 1]){
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x + s / 2 + k * s * .2 + ex, y + s * .45 + ey, s * .15, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#1D2738'; cx.beginPath(); cx.arc(x + s / 2 + k * s * .2 + ex * 1.6, y + s * .45 + ey * 1.6, s * .075, 0, Math.PI * 2); cx.fill();
  }
}
/* 길 위의 위치(칸 단위, 보간) */
function along(path, d){
  d = clamp(d, 0, path.length - 1); const i = Math.floor(d), f = d - i, a = path[i], b = path[Math.min(path.length - 1, i + 1)];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dir: [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], i };
}
function trailLine(path, upto, pal){
  if (upto <= 0) return;
  cx.strokeStyle = pal.c; cx.lineWidth = cs * .32; cx.lineCap = 'round'; cx.lineJoin = 'round';
  cx.beginPath();
  for (let i = 0; i <= Math.floor(upto); i++){ const p = path[i]; const X = ox + (p[0] + .5) * cs, Y = oy + (p[1] + .5) * cs - cs * .1; i ? cx.lineTo(X, Y) : cx.moveTo(X, Y); }
  const e = along(path, upto); cx.lineTo(ox + (e.x + .5) * cs, oy + (e.y + .5) * cs - cs * .1);
  cx.globalAlpha = .75; cx.stroke(); cx.globalAlpha = 1;
}

/* 장면별 그림 */
function draw(){
  const a = reduce ? 99 : sT, sc = idx;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sky = cx.createLinearGradient(0, 0, 0, H);
  if (sc === 2){ sky.addColorStop(0, '#DDE3EA'); sky.addColorStop(1, '#F4F6F8'); }
  else { sky.addColorStop(0, '#CFEFFF'); sky.addColorStop(1, '#FFF8EB'); }
  cx.fillStyle = sky; cx.fillRect(0, 0, W, H);

  if (sc === 0){ drawDedication(a); return; }
  /* 판 그림자 */
  cx.fillStyle = 'rgba(29,39,56,.10)'; rr(ox - cs * .2, oy - cs * .1, cs * COLS + cs * .4, cs * ROWS + cs * .5, cs * .4); cx.fill();
  const erX = sc === 2 ? -1.5 + ease(a / 3.6) * (COLS + 3) : 0;
  const p1 = clamp((a - .6) * 3.2, 0, PATH1.length - 1), filled1 = sc === 3 ? p1 >= PATH1.length - 1 : sc === 4;
  const t1 = sc === 3 ? Math.max(0, a - .6 - (PATH1.length - 1) / 3.2) : 99;
  const p2 = sc === 4 ? clamp((a - .4) * 3.6, 0, PATH2.length - 1) : 0, done2 = sc === 4 && p2 >= PATH2.length - 1;
  const t2 = sc === 4 ? Math.max(0, a - .4 - (PATH2.length - 1) / 3.6) : 0;
  const wave = sc === 4 ? Math.max(0, t2 - .7) : 0; // 색이 돌아오는 물결

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++){
    let col = GREY, h = cs * .08, lift = 0, al = 1;
    if (sc === 1){
      const p = (a - .15 - (c + r) * .07) / .45;
      col = LAND[regionOf(c, r)]; h = cs * .2; lift = (1 - easeBack(p)) * cs * 1.2; al = clamp(p * 2, 0, 1);
    } else if (sc === 2){
      if (c + .5 > erX){ col = LAND[regionOf(c, r)]; h = cs * .2; }
    } else {
      if (inBox(c, r, HOME)){ col = ME.c; h = cs * .22; }
      if (filled1 && inBox(c, r, FILL1)){
        const p = (t1 - (Math.abs(c - 2) + Math.abs(r - 3)) * .06) / .35;
        col = ME.c; h = cs * .22; lift = inBox(c, r, HOME) ? 0 : (1 - easeBack(p)) * cs * .5; if (p <= 0 && !inBox(c, r, HOME)){ col = GREY; h = cs * .08; lift = 0; }
      }
      if (done2 && inBox(c, r, FILL2)){
        const p = (t2 - (Math.abs(c - 6) + Math.abs(r - 5)) * .06) / .35;
        if (p > 0){ col = ME.c; h = cs * .22; lift = (1 - easeBack(p)) * cs * .5; }
      }
      if (sc === 4 && col === GREY){
        const d = Math.hypot(c - 4, r - 4), p = (wave - d * .12) / .4;
        if (p > 0){ col = LAND[regionOf(c, r)]; h = cs * .08 + cs * .12 * ease(p); lift = (1 - easeBack(p)) * cs * .4; }
      }
    }
    cell(c, r, col, h, lift, al);
  }

  if (sc === 2) drawEraser(erX, a);
  if (sc === 3){
    if (!filled1) trailLine(PATH1, p1, ME);
    const e = along(PATH1, p1);
    buddy(e.x, e.y, ME, e.dir, filled1 ? Math.abs(Math.sin(t1 * 6)) * cs * .15 * (t1 < 1.2) : Math.abs(Math.sin(a * 9)) * cs * .06);
    if (reduce){ trailLine(PATH1, PATH1.length - 1, ME); }
  }
  if (sc === 4){
    if (!done2) trailLine(PATH2, p2, ME);
    const e = along(PATH2, p2);
    /* 상대: 아래에서 선을 향해 오다가, 내가 먼저 돌아오면 멈춤 */
    const rp = Math.min(ease(a / 3.4), done2 ? ease(((PATH2.length - 1) / 3.6 + .4) / 3.4) : 1);
    const rx = 9.6 - rp * 1.8, ry = 8.2 - rp * 1.3;
    buddy(rx, ry, RIVAL, [-1, -1], 0);
    if (!done2 && p2 > 2){ // 조심 표시(깜빡이지 않음)
      cx.fillStyle = '#E5394F'; cx.font = `${Math.round(cs * .9)}px Jua, sans-serif`; cx.textAlign = 'center';
      cx.fillText('!', ox + (rx + .5) * cs, oy + ry * cs - cs * .45);
    }
    buddy(e.x, e.y, ME, e.dir, done2 ? Math.abs(Math.sin(t2 * 6)) * cs * .15 * (t2 < 1.2) : Math.abs(Math.sin(a * 9)) * cs * .06);
  }
}

/* 지우개: 분홍 몸통 + 파란 띠, 지나간 자리에 가루 */
function drawEraser(erX, a){
  if (erX < -1 || erX > COLS + 1) return;
  const x = ox + erX * cs, y = oy + ROWS * cs * (.5 + .32 * Math.sin(a * 5)) - cs;
  cx.save(); cx.translate(x, y); cx.rotate(-.35);
  const w = cs * 2.4, h = cs * 1.3;
  cx.fillStyle = 'rgba(29,39,56,.18)'; rr(-w / 2 + 6, -h / 2 + 10, w, h, cs * .3); cx.fill();
  cx.fillStyle = '#F7A1B5'; rr(-w / 2, -h / 2, w, h, cs * .3); cx.fill();
  cx.fillStyle = '#4C7DDB'; cx.fillRect(-w * .05, -h / 2, w * .38, h);
  cx.fillStyle = 'rgba(255,255,255,.4)'; rr(-w / 2 + cs * .2, -h / 2 + cs * .15, w * .3, h * .2, cs * .1); cx.fill();
  cx.restore();
  cx.fillStyle = '#C9CED6';
  for (let i = 0; i < 10; i++){
    const px = x - cs * (.6 + (i * 37 % 13) / 6), py = oy + ((i * 53 + Math.floor(a * 3) * 7) % (ROWS * 10)) / 10 * cs;
    cx.beginPath(); cx.arc(px, py, cs * .08, 0, Math.PI * 2); cx.fill();
  }
}

/* 헌정 장면: 로고 타일 두 개 + 천천히 떠오르는 색 칸 */
function drawDedication(a){
  for (let i = 0; i < 18; i++){
    const sp = 18 + (i * 7) % 14, x = ((i * 97) % 100) / 100 * W, y = H + 20 - ((a * sp + i * 61) % (H + 60));
    const s = 10 + (i * 5) % 14;
    cx.globalAlpha = .45; cx.fillStyle = LAND[i % 5]; rr(x, y, s, s, s * .25); cx.fill();
  }
  cx.globalAlpha = 1;
  const s = Math.min(W * .26, 110), gap = s * .16, y0 = H * .3 - s / 2;
  [['땅', ME], ['따', RIVAL]].forEach(([ch, pal], k) => {
    const p = ease((a - k * .25) / .6), x = W / 2 + (k ? gap / 2 : -gap / 2 - s), y = y0 - Math.sin(a * 2 + k) * 4 + (1 - p) * 40;
    cx.globalAlpha = clamp(p * 1.5, 0, 1);
    cx.fillStyle = pal.d; rr(x, y + s * .1, s, s, s * .22); cx.fill();
    cx.fillStyle = pal.c; rr(x, y, s, s, s * .22); cx.fill();
    cx.fillStyle = '#fff'; cx.font = `${Math.round(s * .64)}px Jua, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(ch, x + s / 2, y + s * .54);
  });
  cx.globalAlpha = clamp((a - .5) * 2, 0, 1);
  cx.fillStyle = '#1D2738'; cx.font = `${Math.round(s * .4)}px Jua, sans-serif`; cx.textBaseline = 'alphabetic';
  cx.fillText('RUSH', W / 2, y0 + s * 1.55);
  /* 하트 하나 */
  const hp = ease((a - 1) / .8), hx = W / 2, hy = y0 + s * 1.95, hs = s * .16 * hp;
  cx.globalAlpha = hp; cx.fillStyle = '#E5394F';
  cx.beginPath(); cx.moveTo(hx, hy + hs); cx.bezierCurveTo(hx - hs * 1.6, hy - hs * .2, hx - hs * .6, hy - hs * 1.3, hx, hy - hs * .4);
  cx.bezierCurveTo(hx + hs * .6, hy - hs * 1.3, hx + hs * 1.6, hy - hs * .2, hx, hy + hs); cx.fill();
  cx.globalAlpha = 1;
}

/* 진행 */
function setScene(i){
  idx = i; sT = 0;
  const tx = $('introTxt'); tx.classList.remove('show'); tx.innerHTML = TT.t(SCENES[i].k);
  void tx.offsetWidth; tx.classList.add('show');
  $('introDots').innerHTML = SCENES.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'past' : ''}"></i>`).join('');
}
function next(){ if (idx + 1 >= SCENES.length) finish(); else setScene(idx + 1); }
function finish(){
  if (!raf && !onDone) return;
  cancelAnimationFrame(raf); raf = 0;
  window.removeEventListener('resize', resize);
  const f = onDone; onDone = null; if (f) f();
}
function frame(now){
  raf = 0;
  const dt = Math.min(.05, (now - last) / 1000); last = now; sT += dt;
  if (sT >= SCENES[idx].d){ next(); if (!onDone) return; }
  draw();
  raf = requestAnimationFrame(frame);
}

TT.Intro = {
  /* 인트로 시작. done: 끝나거나 건너뛰면 한 번 불림 */
  play(done){
    cv = $('introCv'); cx = cv.getContext('2d');
    reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    onDone = done; resize(); window.addEventListener('resize', resize);
    setScene(0); last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  },
  next(){ if (onDone) next(); },
  skip(){ finish(); },
  get scene(){ return idx; },
  get running(){ return !!onDone; },
  total: SCENES.reduce((s, x) => s + x.d, 0),
};
})();
