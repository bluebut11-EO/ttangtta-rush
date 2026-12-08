/* bgm.js — orchestral background music from audio files (arranged from the game's own tunes,
   rendered with MuseScore + Muse Sounds). Each file is fetched once, decoded, and looped
   sample-accurately with Web Audio, so the loop point has no gap.
   The game's code music stays as the fallback: it plays until a file is ready, and for any
   track that has no file or whose file fails to load.
   Use: BGM.init(audioContext, musicBusNode, { name: loopSeconds, ... }, 'media/music/')
        BGM.play(name, { loop, onStart, onEnd, onFail, when })   BGM.stop()   BGM.prefetch([names])
   when: an AudioContext time to start on (to line the file up with the game's own beat). */
(function(){
'use strict';
const DELAY = 1105; // mp3 encoder + decoder delay in samples, trimmed when the browser keeps it
const BGM = {
  ctx: null, out: null, files: {}, base: 'media/music/', bufs: {}, loading: {}, cur: null, token: 0,
  init(ctx, out, files, base){ this.ctx = ctx; this.out = out; this.files = Object.assign({}, files || {}); if (base) this.base = base; },
  has(name){ return !!(this.ctx && this.files[name]); },
  load(name){
    if (this.bufs[name]) return Promise.resolve(this.bufs[name]);
    if (this.loading[name]) return this.loading[name];
    const p = fetch(this.base + name + '.mp3')
      .then(r => { if (!r.ok) throw new Error('bgm ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
      .then(b => { this.bufs[name] = b; delete this.loading[name]; return b; })
      .catch(e => { delete this.loading[name]; this.files[name] = 0; throw e; });
    this.loading[name] = p;
    return p;
  },
  prefetch(names){ for (const n of names) if (this.has(n)) this.load(n).catch(() => {}); },
  playing(){ return this.cur ? this.cur.name : null; },
  play(name, opt = {}){
    if (this.cur && this.cur.name === name && opt.loop !== false){ this.token++; if (opt.onStart) opt.onStart(); return; }
    const tok = ++this.token;
    this.fadeOut(opt.fadeOut ?? .6, opt.when);
    this.load(name).then(buf => {
      if (tok !== this.token) return;
      const c = this.ctx, now = Math.max(c.currentTime, opt.when || 0), src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf;
      const want = this.files[name] || buf.duration;
      const extra = Math.max(0, buf.duration - want);
      const lead = Math.min(extra, DELAY / buf.sampleRate);
      if (opt.loop !== false){ src.loop = true; src.loopStart = lead; src.loopEnd = Math.min(buf.duration, lead + want); }
      const fin = opt.fadeIn ?? .8;
      g.gain.setValueAtTime(.0001, now); g.gain.linearRampToValueAtTime(1, now + fin);
      src.connect(g); g.connect(this.out);
      // late (file decoded after the beat it was meant for): start inside the loop so it stays on the beat
      const late = opt.when && opt.loop !== false ? Math.max(0, c.currentTime - opt.when) % want : 0;
      src.start(now, lead + late);
      const cur = { name, src, g };
      this.cur = cur;
      if (opt.loop === false) src.onended = () => { if (this.cur === cur){ this.cur = null; if (opt.onEnd) opt.onEnd(); } };
      if (opt.onStart) opt.onStart();
    }).catch(() => { if (tok === this.token && opt.onFail) opt.onFail(); });
  },
  fadeOut(sec, when){
    const c = this.cur; if (!c) return; this.cur = null;
    const now = Math.max(this.ctx.currentTime, when || 0), v = c.g.gain.value;
    c.g.gain.cancelScheduledValues(now); c.g.gain.setValueAtTime(v, now); c.g.gain.linearRampToValueAtTime(.0001, now + Math.max(.05, sec));
    c.src.onended = null;
    try { c.src.stop(now + Math.max(.05, sec) + .05); } catch (e) {}
  },
  stop(sec = .5){ this.token++; this.fadeOut(sec); }
};
window.BGM = BGM;
})();
