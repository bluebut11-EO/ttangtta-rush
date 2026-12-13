/* endcard.js — a full-screen picture card for winning or losing, with its own short song.
   The card stays up exactly as long as its song plays (a thin bar shows how much is left),
   and a tap closes it early. Without the song file it stays up for `fallback` seconds.
   Use: await EndCard.show({ img, title, sub, win, cue, hint, fallback })
   cue: a name in BGM_FILES (js/bgm.js). The caller stops its own music first and starts the next
   music after the promise resolves. */
(function(){
'use strict';
const CSS = `
#endCard{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;
  background:rgba(6,8,20,.78);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;transition:opacity .35s;
  touch-action:manipulation;-webkit-user-select:none;user-select:none}
#endCard.on{opacity:1}
#endCard .ecBox{position:relative;width:min(560px,100%);display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}
#endCard .ecPic{position:relative;width:100%;aspect-ratio:16/9;border-radius:20px;overflow:hidden;
  box-shadow:0 0 0 3px var(--ec-edge),0 18px 50px rgba(0,0,0,.55),0 0 46px var(--ec-glow)}
#endCard .ecPic img{width:100%;height:100%;object-fit:cover;display:block}
#endCard .ecTitle{font-size:clamp(28px,8vw,44px);line-height:1.1;color:var(--ec-title);text-shadow:0 3px 0 rgba(0,0,0,.35),0 0 18px var(--ec-glow)}
#endCard .ecSub{font-size:clamp(16px,4.4vw,20px);line-height:1.4;color:#F2EEE6;max-width:30em}
#endCard .ecHint{font-size:14px;color:rgba(255,255,255,.62);opacity:0;transition:opacity .5s}
#endCard .ecHint.on{opacity:1}
#endCard .ecBar{width:min(260px,70%);height:5px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden}
#endCard .ecBar i{display:block;height:100%;width:100%;background:var(--ec-edge);transform-origin:left center;transform:scaleX(0)}
#endCard.win .ecPic{animation:ecPop .7s cubic-bezier(.2,1.5,.4,1) both}
#endCard.win .ecTitle{animation:ecBounce .8s .25s cubic-bezier(.2,1.6,.4,1) both}
#endCard.lose .ecPic{animation:ecSoft 1.4s ease-out both}
#endCard.lose .ecTitle{animation:ecRise 1s .3s ease-out both}
#endCard .ecSub{animation:ecRise .8s .5s ease-out both}
#endCard .ecFx{position:absolute;inset:-30px;pointer-events:none;overflow:visible}
#endCard .ecBox>*:not(.ecFx){position:relative;z-index:1}
#endCard .ecFx b{position:absolute;width:var(--s);height:var(--s);left:var(--x);top:var(--y);border-radius:50%;
  background:radial-gradient(circle,#fff 0,var(--c) 40%,transparent 70%);opacity:0;animation:ecTwinkle var(--d) var(--w) ease-in-out infinite}
#endCard.lose .ecFx b{border-radius:50% 50% 50% 0;width:calc(var(--s) * .55);height:calc(var(--s) * .55);background:rgba(170,200,255,.55);
  animation:ecDrift var(--d) var(--w) linear infinite}
@keyframes ecPop{0%{transform:scale(.72) rotate(-2deg);opacity:0}100%{transform:none;opacity:1}}
@keyframes ecBounce{0%{transform:translateY(24px) scale(.6);opacity:0}100%{transform:none;opacity:1}}
@keyframes ecSoft{0%{transform:scale(1.04);filter:blur(6px) saturate(.4) brightness(.7);opacity:0}100%{transform:none;filter:none;opacity:1}}
@keyframes ecRise{0%{transform:translateY(14px);opacity:0}100%{transform:none;opacity:1}}
@keyframes ecTwinkle{0%,100%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(1.15)}}
@keyframes ecDrift{0%{opacity:0;transform:translateY(-20px)}15%{opacity:.8}100%{opacity:0;transform:translateY(90px)}}
@media (prefers-reduced-motion:reduce){#endCard *{animation:none!important}}
`;
let styled = false, open = null;
function css(){ if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
function fx(win){
  const cols = win ? ['#FFD95A', '#FF9ED2', '#8FE3FF', '#B8FF9A', '#FFFFFF'] : ['#AFC8FF'];
  let h = '';
  for (let i = 0; i < (win ? 22 : 14); i++){
    const x = Math.random() * 100, y = win ? Math.random() * 58 : Math.random() * 40, s = 10 + Math.random() * (win ? 20 : 12);
    h += `<b style="--x:${x}%;--y:${y}%;--s:${s}px;--c:${cols[i % cols.length]};--d:${(win ? 1.2 : 3) + Math.random() * 1.6}s;--w:${(Math.random() * 1.5).toFixed(2)}s"></b>`;
  }
  return h;
}
const EndCard = {
  isOpen(){ return !!open; },
  show(o){
    css();
    if (open) open.close();
    return new Promise(resolve => {
      const win = !!o.win;
      const el = document.createElement('div');
      el.id = 'endCard'; el.className = win ? 'win' : 'lose';
      el.style.setProperty('--ec-edge', o.edge || (win ? '#FFD24A' : '#8FB4FF'));
      el.style.setProperty('--ec-glow', o.glow || (win ? 'rgba(255,210,74,.45)' : 'rgba(143,180,255,.3)'));
      el.style.setProperty('--ec-title', o.titleColor || (win ? '#FFE27A' : '#DCE7FF'));
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', o.title || '');
      el.innerHTML = `<div class="ecBox"><div class="ecFx">${fx(win)}</div><div class="ecPic"><img alt="" src="${o.img}"></div>
        <div class="ecTitle"></div><div class="ecSub"></div><div class="ecBar"><i></i></div><div class="ecHint"></div></div>`;
      el.querySelector('.ecTitle').textContent = o.title || '';
      el.querySelector('.ecSub').textContent = o.sub || '';
      el.querySelector('.ecHint').textContent = o.hint || '';
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('on'));
      const bar = el.querySelector('.ecBar i');
      const t0 = performance.now(); let done = false, timer = 0, canTap = false;
      const run = sec => { bar.style.transition = `transform ${sec}s linear`; requestAnimationFrame(() => { bar.style.transform = 'scaleX(1)'; }); clearTimeout(timer); timer = setTimeout(() => close(), sec * 1000 + 250); };
      const close = () => {
        if (done) return; done = true; open = null; clearTimeout(timer);
        if (window.BGM && BGM.playing() === o.cue) BGM.stop(.35);
        el.classList.remove('on'); setTimeout(() => el.remove(), 380);
        resolve();
      };
      open = { close };
      setTimeout(() => { canTap = true; el.querySelector('.ecHint').classList.add('on'); }, 900);
      const tap = e => { e.preventDefault(); e.stopPropagation(); if (canTap) close(); };
      el.addEventListener('pointerdown', tap); el.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
      const fb = o.fallback || 8;
      if (o.cue && window.BGM && BGM.has(o.cue)){
        let started = false;
        BGM.play(o.cue, { loop: false, fadeIn: .03, fadeOut: .25,
          onStart: () => { started = true; const b = BGM.bufs[o.cue]; run(Math.max(2, (b ? b.duration : fb) - (performance.now() - t0) / 1000)); },
          onEnd: () => close(), onFail: () => run(fb) });
        setTimeout(() => { if (!started && !done) run(fb); }, 2500); // file still downloading: don't keep the player waiting
      } else run(fb);
    });
  }
};
window.EndCard = EndCard;
})();
