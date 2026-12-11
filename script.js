(() => {
'use strict';

const LETTER = "Some people make ordinary moments feel special simply by being themselves. Your kindness, warmth, and the little things you do make more of a difference than you may realise. I hope life gives you endless reasons to smile, beautiful memories to cherish, and happiness in every new chapter. Thank you for being exactly who you are. Wishing you good health, peace, success, and all the wonderful things life has to offer. Happy Birthday! 🤍";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const rnd = (a, b) => a + Math.random() * (b - a);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Audio (Web Audio API, all sounds synthesised) ---------------- */
const Snd = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx, master, musicBus, sfxBus, noiseBuf, timer = null, nextT = 0, step = 0;
  let unlocked = false, musicOn = true, sfxOn = true;
  const EIGHTH = 60 / 66 / 2;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const PROG = [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55]];

  function init() {
    if (ctx) return true;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = .9; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = .85; sfxBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
    return !!ctx;
  }
  function resume() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
  }
  function tone(f, t, o = {}) {
    const { type = 'sine', a = .005, d = .4, v = .08, to = null, bus = sfxBus } = o;
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type; os.frequency.setValueAtTime(f, t);
    if (to) os.frequency.exponentialRampToValueAtTime(to, t + a + d);
    env(g, t, a, v, d);
    os.connect(g); g.connect(bus);
    os.start(t); os.stop(t + a + d + .05);
  }
  function noise(t, o = {}) {
    const { type = 'bandpass', f = 2000, to = null, q = 1, a = .005, d = .2, v = .08 } = o;
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + a + d);
    env(g, t, a, v, d);
    s.connect(fl); fl.connect(g); g.connect(sfxBus);
    s.start(t, Math.random()); s.stop(t + a + d + .05);
  }

  /* Background music: soft music-box arpeggios over warm pads, scheduled ahead of time */
  function bell(f, t, v, d) {
    tone(f, t, { d, v, bus: musicBus });
    tone(f * 2.01, t, { d: d * .5, v: v * .3, type: 'triangle', bus: musicBus });
  }
  function pad(ch, t) {
    [ch[0], ch[2]].forEach((m, k) => {
      const os = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
      os.type = 'triangle'; os.frequency.value = hz(m); os.detune.value = k ? 4 : -4;
      fl.type = 'lowpass'; fl.frequency.value = 700;
      g.gain.setValueAtTime(.0001, t);
      g.gain.linearRampToValueAtTime(.05, t + 1.2);
      g.gain.linearRampToValueAtTime(.0001, t + EIGHTH * 8 + .8);
      os.connect(fl); fl.connect(g); g.connect(musicBus);
      os.start(t); os.stop(t + EIGHTH * 8 + 1);
    });
  }
  function sched(s, t) {
    const ch = PROG[Math.floor(s / 8) % 4], i = s % 8;
    if (i === 0) { pad(ch, t); tone(hz(ch[0] - 12), t, { d: 1.6, v: .07, bus: musicBus }); }
    bell(hz(ch[[0, 1, 2, 3, 2, 1, 3, 2][i]] + 12), t, .045, 1.4);
    if (i % 4 === 2 && Math.random() < .6) bell(hz(ch[(i / 2 + 1) % 4 | 0] + 24), t + EIGHTH / 2, .025, 1.8);
  }
  function tick() {
    if (!ctx || !timer) return;
    while (nextT < ctx.currentTime + .6) { sched(step, nextT); nextT += EIGHTH; step++; }
  }
  function startMusic() {
    if (!ctx || !musicOn || timer) return;           // guard: never start two loops
    resume();
    nextT = ctx.currentTime + .1;
    timer = setInterval(tick, 120);
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(.55, ctx.currentTime, .8);
  }
  function stopMusic() {
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx) { musicBus.gain.cancelScheduledValues(ctx.currentTime); musicBus.gain.setTargetAtTime(0, ctx.currentTime, .15); }
  }

  /* Sound effects */
  const go = fn => (...a) => {
    if (!sfxOn || !ctx) return;
    resume();
    try { fn(ctx.currentTime + .01, ...a); } catch (e) { /* audio is optional */ }
  };
  const sfx = {
    click: go(t => { tone(1700, t, { d: .05, v: .05 }); tone(2600, t, { d: .03, v: .025 }); }),
    paper: go(t => { for (let k = 0; k < 9; k++) noise(t + k * rnd(.03, .07), { f: rnd(3500, 6000), q: .8, d: .06, v: rnd(.03, .07) }); }),
    seal: go(t => {
      noise(t, { type: 'lowpass', f: 600, d: .12, v: .14 });
      tone(160, t, { to: 60, d: .15, v: .12 });
      noise(t + .02, { type: 'highpass', f: 4500, d: .05, v: .08 });
    }),
    chime: go(t => { [84, 88, 91, 96].forEach((m, i) => { tone(hz(m), t + i * .12, { d: 1.4, v: .07 }); tone(hz(m) * 2.005, t + i * .12, { d: .6, v: .02, type: 'triangle' }); }); }),
    whoosh: go(t => noise(t, { f: 400, to: 3000, q: .7, a: .25, d: .4, v: .06 })),
    ribbon: go(t => {
      noise(t, { type: 'highpass', f: 2500, to: 6000, a: .1, d: .5, v: .06 });
      [.25, .5, .8].forEach(o => noise(t + o, { f: rnd(3000, 5000), q: .8, d: .12, v: .04 }));
    }),
    reveal: go(t => {
      tone(220, t, { type: 'triangle', a: .4, d: .8, v: .05, to: 440 });
      [88, 91, 95, 100].forEach((m, i) => tone(hz(m), t + .4 + i * .1, { d: 1.2, v: .05 }));
      noise(t + .4, { type: 'highpass', f: 5000, d: .8, v: .03 });
    }),
    type: go((t, space) => {
      noise(t, { f: rnd(1800, 3400), q: 3, d: .025, v: rnd(.025, .045) });
      tone(space ? rnd(80, 100) : rnd(110, 150), t, { type: 'triangle', d: .05, v: .03 });
    }),
    blow: go(t => {
      noise(t, { f: 900, to: 350, q: .6, a: .15, d: 1, v: .1 });
      noise(t + .1, { type: 'highpass', f: 3000, a: .2, d: .7, v: .03 });
    }),
    star: go((t, i) => {
      const m = [79, 81, 84, 86, 88, 91, 93][i % 7];
      tone(hz(m), t, { d: 1.6, v: .07 }); tone(hz(m) * 2.005, t, { d: .7, v: .025, type: 'triangle' }); tone(hz(m + 12), t + .12, { d: 1.2, v: .03 });
    }),
    wish: go(t => {
      tone(330, t, { type: 'triangle', a: .8, d: 1.4, v: .05, to: 990 });
      noise(t + .2, { type: 'highpass', f: 4000, to: 9000, a: .6, d: 1.6, v: .025 });
      [91, 95, 98, 103, 107, 110].forEach((m, i) => { tone(hz(m), t + .6 + i * .22, { d: 1.6, v: .045 }); tone(hz(m) * 2.005, t + .6 + i * .22, { d: .7, v: .015, type: 'triangle' }); });
    }),
    sparkle: go(t => { for (let k = 0; k < 5; k++) tone(hz((rnd(84, 100)) | 0), t + k * .09, { d: .5, v: .03 }); }),
    finale: go(t => {
      [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => { tone(hz(m), t + i * .11, { d: 1.8, v: .07 }); tone(hz(m) * 2.005, t + i * .11, { d: .8, v: .02, type: 'triangle' }); });
      [60, 64, 67, 72].forEach(m => tone(hz(m), t + .8, { type: 'triangle', a: .05, d: 2.8, v: .06 }));
      for (let k = 0; k < 14; k++) tone(hz(rnd(84, 100) | 0), t + 1 + k * .13, { d: .6, v: .025 });
    })
  };

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !unlocked) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else resume();
  });

  return {
    available: !!AC,
    sfx,
    unlock() { if (!init()) return; resume(); unlocked = true; if (musicOn) startMusic(); },
    setMusic(on) { musicOn = on; if (on) { if (unlocked) startMusic(); } else stopMusic(); },
    setSfx(on) { sfxOn = on; }
  };
})();

/* ---------------- Particles: dust, sparkles, confetti, hearts ---------------- */
const FX = (() => {
  const cv = $('#fx'), c = cv.getContext('2d');
  const P = [], GOLDS = ['#e8cf94', '#d4b46a', '#c8a45a', '#f3e3b5', '#fff6dc', '#b98f3f'];
  const HEARTS = ['#e8cf94', '#d4b46a', '#e8c9b0', '#f3e3b5'];
  let W, H, last = performance.now();
  const mot = reduce ? 0 : 1, scale = reduce ? .4 : 1;

  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function add(p) { if (P.length < 500) P.push(p); }
  function star(s) {
    c.beginPath(); c.moveTo(0, -s);
    c.quadraticCurveTo(0, 0, s, 0); c.quadraticCurveTo(0, 0, 0, s);
    c.quadraticCurveTo(0, 0, -s, 0); c.quadraticCurveTo(0, 0, 0, -s); c.fill();
  }
  function heart(s) {
    c.beginPath(); c.moveTo(0, s * .35);
    c.bezierCurveTo(-s, -s * .2, -s * .5, -s * .9, 0, -s * .4);
    c.bezierCurveTo(s * .5, -s * .9, s, -s * .2, 0, s * .35); c.fill();
  }
  function frame(now) {
    const dt = Math.min(2.5, (now - last) / 16.67 || 1); last = now;
    c.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if (p.t === 'd') {
        p.x += p.vx * dt * mot; p.y += p.vy * dt * mot;
        if (p.y < -10) { p.y = H + 10; p.x = rnd(0, W); }
        c.globalAlpha = .3 + .35 * Math.sin(p.ph + now / 900);
        c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill();
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) { P.splice(i, 1); continue; }
      c.save(); c.translate(p.x, p.y); c.fillStyle = p.col;
      if (p.t === 'c') {
        p.vx *= .985; p.vy += .16 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.ph += .15 * dt;
        if (p.y > H + 30) { c.restore(); P.splice(i, 1); continue; }
        c.globalAlpha = Math.min(1, p.life / 40);
        c.rotate(p.rot); c.scale(1, Math.cos(p.ph)); c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      } else if (p.t === 's') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += .01 * dt;
        c.globalAlpha = Math.max(0, p.life / p.max); star(p.s * (.5 + .5 * c.globalAlpha));
      } else {
        p.y += p.vy * dt; p.ph += .03 * dt;
        c.translate(Math.sin(p.ph) * p.sw * 14, 0);
        c.globalAlpha = Math.min(.9, p.life / 60, (p.y + 40) / 120); heart(p.s);
      }
      c.restore();
    }
    c.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', size);
  for (let i = 0, n = reduce ? 10 : (innerWidth < 600 ? 26 : 44); i < n; i++)
    add({ t: 'd', x: rnd(0, innerWidth), y: rnd(0, innerHeight), vx: rnd(-.1, .1), vy: -rnd(.1, .35), r: rnd(.8, 2.2), ph: rnd(0, 6.28), col: GOLDS[i % GOLDS.length] });
  requestAnimationFrame(frame);

  return {
    sparks(x, y, n) {
      for (let i = 0, k = Math.round(n * scale); i < k; i++) {
        const a = rnd(0, 6.283), v = rnd(.5, 3.2);
        add({ t: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rnd(3, 8), life: rnd(40, 80), max: 80, col: GOLDS[i % GOLDS.length] });
      }
    },
    confetti(x, y, n) {
      for (let i = 0, k = Math.round(n * scale); i < k; i++) {
        const a = rnd(-Math.PI, 0), v = rnd(3, 12);
        add({ t: 'c', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: rnd(5, 10), h: rnd(3, 6), rot: rnd(0, 6), vr: rnd(-.2, .2), ph: rnd(0, 6), life: 300, col: GOLDS[i % GOLDS.length] });
      }
    },
    drop(n) {
      for (let i = 0, k = Math.round(n * scale); i < k; i++)
        add({ t: 'c', x: rnd(0, W), y: -10, vx: rnd(-1, 1), vy: rnd(1, 3), w: rnd(5, 9), h: rnd(3, 5), rot: rnd(0, 6), vr: rnd(-.15, .15), ph: rnd(0, 6), life: 400, col: GOLDS[i % GOLDS.length] });
    },
    hearts(n) {
      for (let i = 0; i < n; i++)
        add({ t: 'h', x: rnd(20, W - 20), y: H + 20, vy: -rnd(.6, 1.4), sw: rnd(.5, 1.5), ph: rnd(0, 6), s: rnd(6, 14), life: 900, col: HEARTS[i % HEARTS.length] });
    }
  };
})();

/* ---------------- Build decorative pieces ---------------- */
(function buildTitle() {
  const hb = $('#hb'); let n = 0;
  'Happy Birthday!'.split(' ').forEach((word, wi, arr) => {
    const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
    Array.from(word).forEach(ch => {
      const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.style.setProperty('--i', n++); w.appendChild(s);
    });
    hb.appendChild(w);
    if (wi < arr.length - 1) hb.appendChild(document.createTextNode(' '));
  });
})();

(function buildCake() {
  const tiers = [{ x: 38, y: 198, w: 224, h: 64 }, { x: 78, y: 138, w: 144, h: 62 }];
  let drips = '', pearls = '';
  tiers.forEach(t => {
    drips += `<rect x="${t.x - 4}" y="${t.y - 8}" width="${t.w + 8}" height="18" rx="9" fill="url(#frost)"/>`;
    for (let x = t.x + 10; x < t.x + t.w - 14; x += 24)
      drips += `<rect x="${x}" y="${t.y}" width="13" height="${rnd(12, 26) | 0}" rx="6.5" fill="url(#frost)"/>`;
    for (let x = t.x + 10; x < t.x + t.w - 4; x += 13)
      pearls += `<circle cx="${x}" cy="${t.y + t.h - 14}" r="2.6" fill="url(#gold)"/>`;
  });
  $('#drips').innerHTML = drips; $('#pearls').innerHTML = pearls;
  let cs = '';
  [108, 129, 150, 171, 192].forEach((x, i) => {
    cs += `<g><rect x="${x - 3.5}" y="104" width="7" height="34" rx="2" fill="#fffaf0" stroke="#e0d2b0" stroke-width=".8"/>
<rect x="${x - 3.5}" y="114" width="7" height="3" fill="url(#gold)"/><rect x="${x - 3.5}" y="126" width="7" height="3" fill="url(#gold)"/>
<path class="smoke" d="M${x} 96 q-5 -8 0 -14 q5 -6 0 -12"/>
<g class="flame" style="animation-delay:-${(i * .13).toFixed(2)}s"><circle cx="${x}" cy="94" r="13" fill="url(#glow)"/>
<path d="M${x} 80 C${x + 6} 88 ${x + 6} 95 ${x} 99 C${x - 6} 95 ${x - 6} 88 ${x} 80Z" fill="#ffd870"/>
<path d="M${x} 88 C${x + 3} 92 ${x + 3} 96 ${x} 98 C${x - 3} 96 ${x - 3} 92 ${x} 88Z" fill="#fff6d6"/></g></g>`;
  });
  $('#candles').innerHTML = cs;
})();

/* ---------------- Scene controller ---------------- */
const scenes = $$('.scene'), dots = $$('.progress i');
let cur = 0, sparkTimer = null;
const enter = [null, s2, s3, s4, s5, s6, s7, s8];

function setActive(n) {
  scenes.forEach((s, i) => { s.classList.toggle('active', i === n); s.toggleAttribute('inert', i !== n); });
  dots.forEach((d, i) => { d.classList.toggle('on', i === n); d.classList.toggle('done', i < n); });
}
function go(n) {
  if (n === cur || n >= scenes.length) return;
  cur = n; setActive(n); Snd.sfx.whoosh();
  setTimeout(() => enter[n] && enter[n](), 700);
}
setActive(0);

/* Audio unlock: first real user gesture (needed for autoplay policies, incl. iOS) */
['click', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, () => Snd.unlock(), { capture: true, passive: true }));
document.addEventListener('click', e => { if (e.target.closest('.btn,.link,.ctl')) Snd.sfx.click(); });

/* Sound controls */
function bindToggle(btn, label, set) {
  let on = true;
  btn.addEventListener('click', () => {
    on = !on; set(on);
    btn.textContent = `${label}: ${on ? 'On' : 'Off'}`;
    btn.setAttribute('aria-pressed', String(on));
  });
}
if (Snd.available) {
  bindToggle($('#musicBtn'), 'Music', Snd.setMusic);
  bindToggle($('#sfxBtn'), 'Sound', Snd.setSfx);
} else { $('.controls').hidden = true; }

/* Scene 1: envelope */
const env = $('#envelope'), openBtn = $('#openBtn');
let opened = false;
function openEnvelope() {
  if (opened) return; opened = true; openBtn.disabled = true;
  Snd.unlock(); env.classList.add('open');
  Snd.sfx.seal();
  setTimeout(Snd.sfx.paper, 550);
  setTimeout(Snd.sfx.paper, 1300);
  setTimeout(() => { const r = env.getBoundingClientRect(); FX.sparks(r.left + r.width / 2, r.top + r.height * .3, 34); Snd.sfx.sparkle(); }, 1500);
  setTimeout(() => go(1), 2900);
}
env.addEventListener('click', openEnvelope);
env.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEnvelope(); } });
openBtn.addEventListener('click', openEnvelope);

/* Scene 2: welcome */
function s2() { Snd.sfx.chime(); FX.sparks(innerWidth / 2, innerHeight * .4, 28); }
$('#moreBtn').addEventListener('click', () => go(2));

/* Scene 3: gift */
const gift = $('#gift'), giftBtn = $('#giftBtn');
function s3() {}
giftBtn.addEventListener('click', () => {
  giftBtn.disabled = true; gift.classList.add('open');
  Snd.sfx.ribbon();
  setTimeout(() => {
    Snd.sfx.reveal();
    const r = gift.getBoundingClientRect();
    FX.sparks(r.left + r.width / 2, r.top + r.height * .35, 50);
  }, 1000);
  setTimeout(() => go(3), 3300);
});

/* Scene 4: letter with typewriter */
const paper = $('#paper'), text = $('#letterText'), skipBtn = $('#skipBtn'), nextBtn = $('#letterNext');
text.setAttribute('aria-label', LETTER);
const chars = Array.from(LETTER).map(ch => {
  const s = document.createElement('span'); s.className = 'c'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
  text.appendChild(s); return s;
});
let idx = 0, typingTimer = null, finished = false;

function finishLetter() {
  if (finished) return; finished = true; clearTimeout(typingTimer);
  chars.forEach(s => { s.classList.add('on'); s.classList.remove('cur'); });
  skipBtn.classList.add('gone'); skipBtn.tabIndex = -1;
  nextBtn.classList.add('show');
  Snd.sfx.sparkle();
}
function typeNext() {
  if (finished) return;
  if (idx >= chars.length) return finishLetter();
  if (idx) chars[idx - 1].classList.remove('cur');
  const s = chars[idx++], ch = s.textContent;
  s.classList.add('on', 'cur');
  if (ch.trim() !== '' || idx % 2) Snd.sfx.type(ch === ' ');
  if (idx % 14 === 0) {
    const r = s.getBoundingClientRect();
    if (r.bottom > innerHeight - 140) scenes[3].scrollBy({ top: r.bottom - innerHeight + 220, behavior: 'smooth' });
  }
  const pause = /[.!?]/.test(ch) ? 320 : /[,]/.test(ch) ? 160 : 0;
  typingTimer = setTimeout(typeNext, rnd(30, 55) + pause);
}
function s4() {
  paper.classList.add('show'); Snd.sfx.paper();
  setTimeout(() => Snd.sfx.paper(), 500);
  if (reduce) return finishLetter();
  typingTimer = setTimeout(typeNext, 1800);
}
skipBtn.addEventListener('click', finishLetter);
nextBtn.addEventListener('click', () => go(4));

/* Scene 5: finale */
const cakeWrap = $('#cakeWrap'), stack = $('#stack'), blowBtn = $('#blowBtn');
function s5() {
  Snd.sfx.chime();
  if (reduce) return;
  sparkTimer = setInterval(() => {
    if (cur !== 4 || document.hidden) return;
    const r = cakeWrap.getBoundingClientRect();
    FX.sparks(r.left + r.width * rnd(.15, .85), r.top + r.height * rnd(.05, .6), 3);
  }, 650);
}
function celebrate() {
  stack.classList.add('done');
  Snd.sfx.finale();
  const r = cakeWrap.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .3;
  FX.confetti(x, y, 140); FX.sparks(x, y, 40);
  setTimeout(() => FX.confetti(innerWidth * .2, innerHeight * .45, 60), 350);
  setTimeout(() => FX.confetti(innerWidth * .8, innerHeight * .45, 60), 600);
  let k = 0;
  const iv = setInterval(() => { FX.drop(14); FX.hearts(3); if (++k > 9) clearInterval(iv); }, 700);
  setTimeout(() => setInterval(() => { if (cur === 4) FX.hearts(1); }, 2200), 7000);
  setTimeout(() => $('#psstBtn').classList.add('show'), 5000);
}
blowBtn.addEventListener('click', () => {
  blowBtn.disabled = true; clearInterval(sparkTimer);
  Snd.sfx.blow(); cakeWrap.classList.add('out');
  setTimeout(celebrate, 1100);
});
$('#againBtn').addEventListener('click', () => location.reload());

/* ---------------- Additions: secret message, seven reasons, make a wish ---------------- */
const NS = 'http://www.w3.org/2000/svg';
const SECRET = "You know what makes you special?\nIt's the little things.\n\nThe way you remember the smallest details, the way you care, and the way you make me feel that I matter.\n\nYou may not even realise how much those little gestures mean, but they never go unnoticed.\n\nThank you for being someone whose kindness is remembered long after the moment has passed.\n\nSome things deserve to be appreciated, and today, I wanted to make sure you know that you are one of them.\n\nP.S. Never underestimate the magic of your little gestures.";

/* Reusable typewriter (same behaviour as the letter) */
function Typer(el, str, scrollEl, skipBtn, nextBtn) {
  const cs = Array.from(str).map(ch => {
    const s = document.createElement('span'); s.className = 'c'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
    el.appendChild(s); return s;
  });
  el.setAttribute('aria-label', str);
  let i = 0, t = null, done = false;
  function finish() {
    if (done) return; done = true; clearTimeout(t);
    cs.forEach(s => { s.classList.add('on'); s.classList.remove('cur'); });
    skipBtn.classList.add('gone'); skipBtn.tabIndex = -1; nextBtn.classList.add('show');
    Snd.sfx.sparkle();
  }
  function next() {
    if (done) return;
    if (i >= cs.length) return finish();
    if (i) cs[i - 1].classList.remove('cur');
    const s = cs[i++], ch = s.textContent;
    s.classList.add('on', 'cur');
    if (ch.trim() !== '' || i % 2) Snd.sfx.type(ch === ' ');
    if (i % 14 === 0) {
      const r = s.getBoundingClientRect();
      if (r.bottom > innerHeight - 140) scrollEl.scrollBy({ top: r.bottom - innerHeight + 220, behavior: 'smooth' });
    }
    t = setTimeout(next, rnd(30, 55) + (/[.!?]/.test(ch) ? 320 : ch === ',' ? 160 : ch === '\n' ? 200 : 0));
  }
  return { start() { if (reduce) return finish(); t = setTimeout(next, 1800); }, finish };
}

/* Feature 1: the hidden golden star and secret message */
$('#psstBtn').addEventListener('click', () => go(5));
const secretPaper = $('#secretPaper');
const secretTyper = Typer($('#secretText'), SECRET, scenes[5], $('#secretSkip'), $('#secretNext'));
$('#secretSkip').addEventListener('click', secretTyper.finish);
$('#secretNext').addEventListener('click', () => go(6));
function s6() {
  secretPaper.classList.add('show'); Snd.sfx.paper(); setTimeout(Snd.sfx.paper, 500);
  FX.sparks(innerWidth / 2, innerHeight * .35, 24);
  secretTyper.start();
  if (reduce) return;
  const iv = setInterval(() => {
    if (cur !== 5) return clearInterval(iv);
    const r = secretPaper.getBoundingClientRect();
    FX.sparks(r.left + r.width * rnd(.05, .95), Math.max(40, r.top) + rnd(0, 120), 2);
  }, 900);
}

/* Feature 2: seven little reasons, discovered star by star */
const REASONS = [
  { t: 'Kindness', m: 'Your kindness is never loud. It simply shows up, quietly, exactly when it is needed.' },
  { t: 'Little details', m: 'You remember the small details most people miss, and somehow they are always the ones that matter most.' },
  { t: 'Thoughtfulness', m: 'Your thoughtfulness makes ordinary days feel looked after.' },
  { t: 'The way you care', m: 'You show care through what you do, not what you announce, and that is why it is so easy to believe.' },
  { t: 'Support', m: 'You are steady, patient support that is simply there, even before anyone asks.' },
  { t: 'Happiness', m: 'Your little gestures bring a happiness far bigger than you probably realise.' },
  { t: 'Feeling valued', m: 'Around you, I feel valued, and that is a gift I never take for granted.' }
];
const POS = [[50, 10], [16, 30], [84, 26], [36, 58], [67, 62], [15, 88], [85, 86]];
const sky7 = $('#sky7'), linesEl = $('#lines'), reasonBox = $('#reason'), hint7 = $('#hint7'), reasonsNext = $('#reasonsNext');
const foundSet = new Set(); let lastStar = null;
REASONS.forEach((r, i) => {
  const b = document.createElement('button');
  b.className = 'rs'; b.style.left = POS[i][0] + '%'; b.style.top = POS[i][1] + '%';
  b.style.setProperty('--dl', (i * .35) + 's'); b.setAttribute('aria-label', `Star ${i + 1} of 7`);
  sky7.appendChild(b);
  b.addEventListener('click', () => {
    Snd.sfx.star(i);
    $$('.rs.active').forEach(x => x.classList.remove('active'));
    b.classList.add('found', 'active');
    const rc = b.getBoundingClientRect(); FX.sparks(rc.left + rc.width / 2, rc.top + rc.height / 2, 16);
    if (lastStar !== null && lastStar !== i && !foundSet.has(i)) {
      const ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', POS[lastStar][0]); ln.setAttribute('y1', POS[lastStar][1]);
      ln.setAttribute('x2', POS[i][0]); ln.setAttribute('y2', POS[i][1]);
      linesEl.appendChild(ln);
    }
    foundSet.add(i); lastStar = i;
    reasonBox.innerHTML = '';
    const h = document.createElement('h3'), p = document.createElement('p');
    h.textContent = r.t; p.textContent = r.m; reasonBox.append(h, p);
    reasonBox.classList.remove('swapin'); void reasonBox.offsetWidth; reasonBox.classList.add('swapin');
    if (foundSet.size === REASONS.length) { hint7.classList.add('gone'); reasonsNext.classList.add('show'); Snd.sfx.sparkle(); }
  });
});
reasonsNext.addEventListener('click', () => go(7));
function s7() { Snd.sfx.chime(); }

/* Feature 3: make a wish under a night sky */
const nightSky = $('#nightSky'), wishWrap = $('#wishWrap'), wwrap = $('#wwrap'), wishStar = $('#wishStar');
for (let i = 0, n = innerWidth < 600 ? 36 : 60; i < n; i++) {
  const s = document.createElement('i'), z = rnd(1, 2.6);
  s.style.cssText = `left:${rnd(0, 100)}%;top:${rnd(0, 100)}%;width:${z}px;height:${z}px;animation-delay:-${rnd(0, 4).toFixed(1)}s;animation-duration:${rnd(2.5, 5).toFixed(1)}s`;
  nightSky.appendChild(s);
}
let wished = false;
wishStar.addEventListener('click', () => {
  if (wished) return; wished = true; wishStar.disabled = true;
  Snd.sfx.wish(); wwrap.classList.add('glow');
  const r0 = wwrap.getBoundingClientRect();
  FX.sparks(r0.left + r0.width / 2, r0.top + r0.height / 2, 30);
  setTimeout(() => {
    wwrap.style.setProperty('--dy', -(r0.top + r0.height / 2 - innerHeight * .1) + 'px');
    wwrap.classList.remove('glow'); wwrap.classList.add('fly');
    const trail = setInterval(() => {
      const r = wwrap.getBoundingClientRect();
      FX.sparks(r.left + r.width / 2, r.top + r.height / 2, 3);
    }, 50);
    setTimeout(() => clearInterval(trail), 3500);
  }, 1000);
  setTimeout(() => { wishWrap.classList.add('granted'); Snd.sfx.sparkle(); FX.sparks(innerWidth / 2, innerHeight * .12, 30); }, 4200);
});
$('#againBtn2').addEventListener('click', () => location.reload());
function s8() { Snd.sfx.chime(); }

})();
