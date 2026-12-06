/* Gummisnodd — hoppa mönstret i takt. Barn 4–7 år.
   En boll studsar ner mot gummisnodden; i samma ögonblick bollen slår i snodden
   ska barnet trycka på "In" eller "Ut", så att fötterna står där mönstret säger.
   Snodden höjs steg för steg (anklarna, benen, knäna) och mönstret växer, men
   inget kan förloras: en missad takt vickar bara och samma steg tas om.
   Den klassiska skolgårdsleken (hoppa gummiband / elastic / Chinese jump rope),
   gjord för pekskärm: svensk röst, ingen läsning, ingen förlust. */

'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let W = 0, H = 0, LAY = {};

const COL = {
  ink: '#3b3630', dim: '#6f6b64',
  cream: '#fff8ec',
  asf1: '#adafb2', asf2: '#8e9095', asf3: '#74767b',
  band: '#e0534d', bandL: '#f4908a', bandD: '#9c3029',
  sko: '#4f7fd8', skoL: '#8fb0ec', sula: '#f4efe4',
  star: '#ffcf4a', starEdge: '#d99a1f',
  play: '#7fc47c', hint: '#ffd34d',
  hud: 'rgba(255,248,236,0.93)'
};

const NAMN = { in: 'In!', ut: 'Ut!' };
const SKULLE = { in: 'Nu skulle vi hoppa in!', ut: 'Nu skulle vi hoppa ut!' };

/* Skolappar's snippet (index.html): each height is a round and a level, for a teacher's class mode */
const report = (name, value) => window.skolappar?.event(name, value);
let forstaRatt = 0;   // steps of this pattern jumped right on their first beat

const RUNDOR = 3;                       // tre höjder, sedan fest
const CFG = [
  { hojd: 0, T: 1.16, pattern: ['in', 'in', 'ut', 'in'],                   intro: 'Vi hoppar vid anklarna!' },
  { hojd: 1, T: 1.06, pattern: ['in', 'ut', 'in', 'ut', 'in'],             intro: 'Snodden höjs! Nu vid benen.' },
  { hojd: 2, T: 0.96, pattern: ['ut', 'in', 'ut', 'ut', 'in', 'ut'],       intro: 'Högst upp, nu vid knäna!' }
];
const FONSTER = 0.34;      // ± sekunder kring slaget som räknas som "i takt"
const HOPPT = 0.40;        // så länge hoppar fötterna
const VANTAT = 15;         // så länge utan tryck innan hjälpen tänds

const G = {
  mode: 'intro',           // intro | spel | fest
  spelar: false,
  runda: 0, stars: 0, steg: 0, miss: 0, hint: false,
  pattern: CFG[0].pattern, T: CFG[0].T,
  klocka: 0, nastaBeat: 0, slagit: false, tappar: [],
  bandFrac: 0, bandMal: 0,
  sko: { pos: 'ut', hop: 0, hopT: 0, vick: 0 }, bra: 'ut',
  vanta: 0, msg: '', msgT: 0, pop: [], confetti: [], blink: 0,
  t: 0, queue: [], knappar: [], knappTryck: {}
};

/* ---------- ljud ---------- */
let audioCtx = null;
function unlockAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function tone(f, dur, vol, type, slide, delay) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + (delay || 0);
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(50, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) {}
}
function say(text, nu) {
  if (window.__rost && window.__rost(text, !!nu)) return;
}
function slag() { tone(760, 0.05, 0.055, 'square', 520); tone(190, 0.07, 0.05, 'sine', 150); }
function pling() { tone(880, 0.14, 0.13, 'sine', 1240); tone(1320, 0.18, 0.09, 'sine', 1600, 0.07); }
function knuff() { tone(300, 0.14, 0.10, 'triangle', 190); }
function klick() { tone(560, 0.06, 0.09, 'square', 340); }
function studs() { tone(520, 0.06, 0.06, 'square', 380); }
function festLjud() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 0.10, 'sine', f * 1.01, i * 0.11)); }

/* ---------- layout ---------- */
function layout() {
  W = Math.max(300, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';

  const land = W > H;
  const topPad = Math.max(74, H * 0.135);
  const botPad = Math.max(10, H * 0.024);
  const pad = Math.max(8, Math.min(W, H) * 0.022);
  const chip = Math.max(32, Math.min(58, Math.min(W, H) * 0.058));

  LAY = { land: land, topPad: topPad, botPad: botPad, pad: pad, chip: chip };

  /* mönsterbrickorna (ritningen) */
  const n = G.pattern.length;
  const cgap = chip * 0.26;
  const rad = n * chip + (n - 1) * cgap;
  LAY.chips = { y: topPad + chip * 0.5 + 2, chip: chip, gap: cgap, x0: W / 2 - rad / 2 };

  /* knapparna nere: två stora, In och Ut */
  const gapK = Math.max(10, W * 0.03);
  let bw = Math.min((W - 2 * pad - gapK) / 2, Math.max(96, Math.min(H * 0.30, W * 0.46)));
  bw = Math.max(84, bw);
  const bh = bw;
  const by = H - botPad - bh;
  const x0 = W / 2 - (bw * 2 + gapK) / 2;
  LAY.knappar = [
    { move: 'in', x: x0, y: by, w: bw, h: bh },
    { move: 'ut', x: x0 + bw + gapK, y: by, w: bw, h: bh }
  ];
  G.knappar = LAY.knappar;

  /* spelplanen: snodden mellan två hållares anklar */
  const groundY = by - Math.max(8, H * 0.022);
  const lwB = Math.max(4, Math.min(11, Math.min(W, H) * 0.011));
  const gap2 = Math.max(20, Math.min(44, H * 0.042));
  const by2 = groundY - H * 0.10 - G.bandFrac * H * 0.05;
  const bx0 = W * 0.28, bx1 = W * 0.79;
  const ankel = Math.max(10, W * 0.022);

  LAY.band = {
    yF: by2 - gap2, yN: by2 + gap2, mid: by2,
    x0: bx0 + ankel, x1: bx1 - ankel,
    half: bx0, halfR: bx1, lw: lwB, gap: gap2,
    groundY: groundY,
    legW: Math.max(12, Math.min(W, H) * 0.028),
    legTop: Math.max(LAY.chips.y + chip * 1.15, by2 - H * 0.30),
    skoL: Math.max(30, Math.min(62, Math.min(W, H) * 0.070))
  };
  LAY.band.skoH = LAY.band.skoL * 0.55;
  LAY.band.midX = (LAY.band.x0 + LAY.band.x1) / 2;

  const hr = Math.max(21, Math.min(W, H) * 0.038);
  LAY.speaker = { r: hr, x: 88 + hr + 6, y: topPad * 0.42 };
  LAY.stars = { x: W - 16, y: topPad * 0.42, r: Math.max(8, Math.min(14, Math.min(W, H) * 0.019)) };

  const kW = Math.max(66, Math.min(W, H) * 0.155);
  LAY.kotten = { x: Math.max(kW * 0.52 + 4, W * 0.125), y: groundY, w: kW };

  const br = Math.max(34, Math.min(W, H) * 0.070);
  const fsI = Math.max(20, Math.min(W, H) * 0.050);   // startskärmens textstorlek (som i drawIntro)
  /* "Börja"-lappen under knappen ska få plats på skärmen */
  LAY.btn = { x: W / 2, y: Math.min(H - botPad - br - 14, H - 8 - br * 1.02 - fsI * 1.04), r: br };
}

/* ---------- spel ---------- */
function schedule(fn, delay) { G.queue.push({ t: delay, fn: fn }); }
function meddela(text, tid) { G.msg = text; G.msgT = tid == null ? 3 : tid; }

function startGame() {
  G.mode = 'spel';
  G.stars = 0;
  G.confetti = [];
  G.tappar = [];
  startRunda(0);
}

function startRunda(i) {
  G.runda = i;
  G.steg = 0;
  G.miss = 0;
  G.hint = false;
  G.pattern = CFG[i].pattern;
  forstaRatt = 0;
  report('round_start');
  report('level', i + 1);
  G.T = CFG[i].T;
  G.bandMal = CFG[i].hojd;
  G.sko.pos = 'ut'; G.sko.hop = 0; G.sko.hopT = 0; G.sko.vick = 0;
  G.bra = 'ut';
  G.tappar = [];
  G.spelar = true;
  G.slagit = false;
  G.klocka = 0;
  G.nastaBeat = G.T * 1.20;
  G.vanta = 0;
  G.mode = 'spel';
  layout();
  meddela(CFG[i].intro, 3.6);
  say(CFG[i].intro, true);
  schedule(() => { if (G.spelar) say(NAMN[G.pattern[G.steg]], true); }, 1.7);
}

function skoTill(pos) {
  G.sko.pos = pos;
  G.sko.hopT = HOPPT;
  G.sko.hop = 0;
  G.sko.vick = 0;
}

function utvardera() {
  const vill = G.pattern[G.steg];
  let bra = null, fel = null;
  const bt = G.nastaBeat;
  G.tappar.forEach((t) => {
    if (Math.abs(t.t - bt) <= FONSTER) {
      if (t.move === vill && !bra) bra = t;
      else if (!fel) fel = t;
    }
  });
  G.tappar = [];

  if (bra) {
    if (G.miss === 0) forstaRatt++;
    G.miss = 0;
    G.hint = false;
    G.bra = vill;
    pling();
    G.pop.push({ x: LAY.band.midX, y: LAY.band.mid, t: 0.5 });
    G.steg++;
    if (G.steg >= G.pattern.length) { klarMonster(); return; }
    say(NAMN[G.pattern[G.steg]], true);
  } else {
    G.miss++;
    knuff();
    if (G.miss >= 2 && !G.hint) report('hint');
    if (G.miss >= 2) G.hint = true;
    if (fel) {
      meddela(SKULLE[vill], 2.4);
      say(SKULLE[vill], true);
      G.sko.vick = 0.55;
      schedule(() => { if (G.spelar) skoTill(G.bra); }, 0.55);
    } else {
      meddela('Oj! Nu tar vi om.', 2.0);
      say('Oj! Nu tar vi om.', true);
      G.sko.vick = 0.55;
    }
  }
  G.nastaBeat = bt + G.T;
  G.slagit = false;
  G.vanta = 0;
}

function klarMonster() {
  G.spelar = false;
  report('round_done', Math.round(100 * forstaRatt / G.pattern.length));
  pling(); festLjud();
  konfetti(14);
  G.stars = Math.min(RUNDOR, G.stars + 1);
  meddela('Hela mönstret! Bra!', 3);
  say('Hela mönstret! Bra!');
  if (G.runda >= RUNDOR - 1) schedule(tillFest, 2.5);
  else schedule(() => startRunda(G.runda + 1), 2.7);
}

function tillFest() {
  G.mode = 'fest';
  G.spelar = false;
  G.queue = [];
  G.stars = RUNDOR;
  G.bandMal = 1;
  G.confetti = [];
  konfetti(28);
  festLjud();
  meddela('Bra jobbat! Nu får du hoppa hur du vill!', 4.5);
  say('Bra jobbat! Nu får du hoppa hur du vill!', true);
}

function konfetti(n) {
  const farg = [COL.band, COL.sko, COL.star, COL.play, '#e08ba8'];
  for (let i = 0; i < n; i++) {
    G.confetti.push({
      x: W * (0.10 + Math.random() * 0.80), y: -20 - Math.random() * H * 0.35,
      vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 90,
      r: 4 + Math.random() * 6, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6,
      col: farg[i % farg.length]
    });
  }
}

/* ---------- tryck ---------- */
function tap(move) {
  if (!NAMN[move]) return;
  if (G.mode === 'fest') {
    klick();
    skoTill(move);
    say(NAMN[move], true);
    return;
  }
  if (G.mode !== 'spel' || !G.spelar) return;
  klick();
  if (G.klocka < G.nastaBeat - FONSTER) {      // för tidigt: bollen är inte framme
    meddela('Vänta på bollen!', 2.0);
    say('Vänta på bollen!', true);
    G.sko.vick = 0.45;
    return;
  }
  G.tappar.push({ move: move, t: G.klocka });
  skoTill(move);
  G.vanta = 0;
}

/* ---------- update ---------- */
function update(dt) {
  G.t += dt;
  if (G.msgT > 0) G.msgT = Math.max(0, G.msgT - dt);
  for (let i = G.queue.length - 1; i >= 0; i--) {
    G.queue[i].t -= dt;
    if (G.queue[i].t <= 0) { const f = G.queue[i].fn; G.queue.splice(i, 1); try { f(); } catch (e) {} }
  }
  G.pop.forEach((p) => { p.t -= dt; });
  G.pop = G.pop.filter((p) => p.t > 0);
  if (G.blink > 0) G.blink = Math.max(0, G.blink - dt);
  G.confetti.forEach((c) => {
    c.vy += 60 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 20) { c.y = -20; c.x = W * (0.1 + Math.random() * 0.8); c.vy = 60 + Math.random() * 90; }
    /* Skolappars Kotten-knapp sitter i hörnet uppe till vänster: konfettin faller förbi det */
    if (c.y < 92 && c.x < 92) { c.x = 92; c.vx = Math.abs(c.vx); }
  });

  /* snodden glider upp till nästa höjd i stället för att hoppa dit */
  if (Math.abs(G.bandFrac - G.bandMal) > 0.002) {
    G.bandFrac += (G.bandMal - G.bandFrac) * Math.min(1, dt * 3.4);
    layout();
  } else if (G.bandFrac !== G.bandMal) {
    G.bandFrac = G.bandMal;
    layout();
  }

  /* fötternas hopp och vick */
  if (G.sko.hopT > 0) {
    G.sko.hopT = Math.max(0, G.sko.hopT - dt);
    const u = 1 - G.sko.hopT / HOPPT;
    G.sko.hop = Math.sin(Math.PI * u) * H * 0.055;
    if (G.sko.hopT === 0) G.sko.hop = 0;
  }
  if (G.sko.vick > 0) G.sko.vick = Math.max(0, G.sko.vick - dt);

  /* takten */
  if (G.mode === 'spel' && G.spelar) {
    G.klocka += dt;
    if (!G.slagit && G.klocka >= G.nastaBeat) { G.slagit = true; slag(); G.blink = 1; }
    if (G.slagit && G.klocka >= G.nastaBeat + FONSTER) utvardera();
    if (G.steg > 0 || G.klocka > 2) {
      G.vanta += dt;
      if (G.vanta > VANTAT && !G.hint) { G.hint = true; G.vanta = 0; }
    }
  }
}

/* ---------- ritning ---------- */
function rr(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function text(str, x, y, size, col, weight) {
  ctx.font = (weight || 800) + ' ' + Math.round(size) + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
  ctx.fillStyle = col || COL.cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function measure(str, size, weight) {
  ctx.font = (weight || 800) + ' ' + Math.round(size) + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
  return ctx.measureText(str).width;
}
function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr2 = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawAsfalt() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.asf1); g.addColorStop(1, COL.asf3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  /* kritad ruta på skolgården */
  const b = LAY.band;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = Math.max(3, Math.min(W, H) * 0.006);
  ctx.lineJoin = 'round';
  rr(b.half - b.legW * 1.6, b.yF - H * 0.30, (b.halfR + b.legW * 1.6) - (b.half - b.legW * 1.6), b.groundY - (b.yF - H * 0.30) + 6, 14);
  ctx.stroke();
  ctx.restore();

  /* kritstreck och småsten i asfalten */
  ctx.save();
  for (let i = 0; i < 30; i++) {
    const px = ((i * 271) % 983) / 983 * W;
    const py = ((i * 419 + 53) % 977) / 977 * H;
    ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.20)' : 'rgba(70,72,78,0.18)';
    ctx.beginPath();
    ctx.ellipse(px, py, 2 + (i % 3) * 1.1, 1.4 + (i % 2) * 0.8, i * 0.7, 0, 6.283);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const px = ((i * 613 + 91) % 977) / 977 * W;
    const py = ((i * 337 + 17) % 883) / 883 * (H * 0.85);
    ctx.beginPath();
    ctx.moveTo(px - 9, py);
    ctx.lineTo(px + 9, py - 5);
    ctx.moveTo(px + 2, py + 6);
    ctx.lineTo(px + 12, py + 1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHållare() {
  const b = LAY.band;
  const par = [
    { x: b.half, byxa: '#c9883c', sko: '#efe6d4', sock: '#fbf6ec' },
    { x: b.halfR, byxa: '#5f8ec4', sko: '#f3ece0', sock: '#fbf6ec' }
  ];
  par.forEach((p) => {
    const lw = b.legW;
    /* shortsen */
    ctx.fillStyle = p.byxa;
    rr(p.x - lw * 1.55, b.legTop - lw * 2.4, lw * 3.1, lw * 2.6, lw * 0.55);
    ctx.fill();
    [-1, 1].forEach((s) => {
      const lx = p.x + s * lw * 0.62 - lw * 0.5;
      /* benet */
      ctx.fillStyle = p.byxa;
      rr(lx, b.legTop, lw, b.groundY - b.legTop - lw * 0.5, lw * 0.45);
      ctx.fill();
      /* sockan */
      ctx.fillStyle = p.sock;
      rr(lx + lw * 0.04, b.groundY - lw * 1.5, lw * 0.92, lw * 1.1, lw * 0.35);
      ctx.fill();
      /* skon */
      ctx.fillStyle = p.sko;
      ctx.strokeStyle = 'rgba(50,48,44,0.35)';
      ctx.lineWidth = Math.max(1.4, lw * 0.12);
      ctx.beginPath();
      ctx.ellipse(lx + lw * 0.5 - s * lw * 0.12, b.groundY - lw * 0.32, lw * 0.72, lw * 0.42, 0, 0, 6.283);
      ctx.fill(); ctx.stroke();
    });
  });
}

function strand(x0, x1, y, col, lw) {
  const sag = Math.max(3, (x1 - x0) * 0.02);
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag, x1, y);
  ctx.stroke();
  ctx.restore();
}

function drawBandBak() {
  const b = LAY.band;
  strand(b.x0, b.x1, b.yF, COL.bandD, b.lw * 0.8);
}

function drawBandFram() {
  const b = LAY.band;
  strand(b.x0, b.x1, b.yN, COL.band, b.lw);
  strand(b.x0 + b.lw * 0.2, b.x1 - b.lw * 0.2, b.yN - b.lw * 0.26, COL.bandL, b.lw * 0.34);
  /* knuten */
  ctx.save();
  ctx.fillStyle = COL.bandD;
  ctx.beginPath();
  ctx.ellipse(b.x0, b.yN, b.lw * 1.05, b.lw * 0.95, 0, 0, 6.283);
  ctx.fill();
  ctx.fillStyle = COL.band;
  ctx.beginPath();
  ctx.ellipse(b.x0 - b.lw * 0.3, b.yN - b.lw * 0.2, b.lw * 0.6, b.lw * 0.5, 0, 0, 6.283);
  ctx.fill();
  ctx.restore();
}

/* var står fötterna? y = sulans y */
function skoSulaY(pos) {
  const b = LAY.band;
  if (pos === 'in') return b.mid + LAY.band.skoH * 0.5;
  return b.groundY;
}

function drawSkon(hop, vick) {
  const b = LAY.band;
  const sl = b.skoL, sh = b.skoH;
  const skak = vick > 0 ? Math.sin(vick * 46) * vick * 7 : 0;
  const y = skoSulaY(G.sko.pos) - hop;
  const x = b.midX + skak;
  /* skuggan stannar på marken */
  const uppe = Math.max(0, hop) / (H * 0.055 + 1);
  ctx.save();
  ctx.fillStyle = 'rgba(60,58,54,' + (0.30 * (1 - uppe * 0.7)) + ')';
  ctx.beginPath();
  ctx.ellipse(x, b.groundY + 2, sl * 0.62 * (1 - uppe * 0.25), sh * 0.34, 0, 0, 6.283);
  ctx.fill();
  ctx.restore();

  [-1, 1].forEach((s) => {
    const sxc = x + s * sl * 0.36;
    const syc = y - sh * 0.5;
    ctx.save();
    ctx.translate(sxc, syc);
    ctx.rotate(s * 0.05 + skak * 0.004);
    /* skon */
    ctx.fillStyle = COL.sko;
    rr(-sl * 0.42, -sh * 0.5, sl * 0.84, sh * 0.86, sh * 0.30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,70,0.40)';
    ctx.lineWidth = Math.max(1.6, sh * 0.09);
    ctx.stroke();
    /* sulan */
    ctx.fillStyle = COL.sula;
    rr(-sl * 0.44, sh * 0.16, sl * 0.88, sh * 0.34, sh * 0.16);
    ctx.fill();
    /* tå och snörning */
    ctx.fillStyle = COL.skoL;
    ctx.beginPath();
    ctx.ellipse(-sl * 0.22, -sh * 0.16, sl * 0.14, sh * 0.20, 0, 0, 6.283);
    ctx.fill();
    ctx.restore();
  });
}

function drawKotten() {
  const k = LAY.kotten;
  ctx.save();
  ctx.fillStyle = 'rgba(40,38,34,0.22)';
  ctx.beginPath();
  ctx.ellipse(k.x, k.y + 1, k.w * 0.30, k.w * 0.09, 0, 0, 6.283);
  ctx.fill();
  ctx.restore();
  const glatt = G.mode === 'fest' || (G.sko.hopT > 0);
  KOTTEN.drawAtFeet(ctx, k.x, k.y, k.w, { wave: glatt ? 1 : 0 });
}

/* bollen som slår i snodden: faller fritt och träffar på slaget */
function drawBoll(phase, synlig) {
  if (!synlig) return;
  const b = LAY.band;
  const r = Math.max(9, Math.min(20, Math.min(W, H) * 0.018));
  const u = Math.min(1, Math.max(0, phase));
  const tak = LAY.chips.y + LAY.chips.chip * 0.75 + r + 8;
  const fran = Math.max(tak, b.yF - r - H * 0.13);
  const y = fran + (b.yF - r - fran) * (1 - (1 - u) * (1 - u));
  const x = b.midX;
  ctx.save();
  ctx.fillStyle = 'rgba(40,38,34,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, b.yF + r * 0.2, r * 0.7, r * 0.28, 0, 0, 6.283);
  ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r * 1.1);
  g.addColorStop(0, '#fff7ec');
  g.addColorStop(0.55, '#ffd56b');
  g.addColorStop(1, '#d98b1c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,20,0.45)';
  ctx.lineWidth = Math.max(1.4, r * 0.14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.36, r * 0.24, r * 0.17, -0.6, 0, 6.283); ctx.fill();
  ctx.restore();

  /* ringen som tänds när bollen träffar */
  if (G.blink > 0) {
    const t = 1 - G.blink;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,211,77,' + (0.85 * G.blink) + ')';
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.beginPath();
    ctx.arc(x, b.yF, r * (0.5 + t * 1.8), 0, 6.283);
    ctx.stroke();
    ctx.restore();
  }
}

/* litet mönsterdiagram: snodden och fötterna i en ruta */
function drawDiagram(cx, cy, w, h, move, klar) {
  const lw = Math.max(2.2, h * 0.055);
  const yF = cy - h * 0.20, yN = cy + h * 0.20;
  const x0 = cx - w * 0.40, x1 = cx + w * 0.40;
  strand(x0, x1, yF, COL.bandD, lw);
  const sl = w * 0.30, sh = h * 0.20;
  const y = move === 'in' ? cy + sh * 0.4 : cy + h * 0.40;
  [-1, 1].forEach((s) => {
    ctx.fillStyle = COL.sko;
    rr(cx + s * sl * 0.52 - sl * 0.42, y - sh * 0.5, sl * 0.84, sh, sh * 0.3);
    ctx.fill();
    ctx.fillStyle = COL.sula;
    rr(cx + s * sl * 0.52 - sl * 0.44, y + sh * 0.22, sl * 0.88, sh * 0.34, sh * 0.12);
    ctx.fill();
  });
  strand(x0, x1, yN, COL.band, lw * 1.15);
  if (klar) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(cx - w / 2 - lw, cy - h / 2 - lw, w + lw * 2, h + lw * 2);
    ctx.restore();
  }
}

function drawChips() {
  const c = LAY.chips;
  for (let i = 0; i < G.pattern.length; i++) {
    const x = c.x0 + i * (c.chip + c.gap);
    const y = c.y;
    const nu = i === G.steg && G.spelar;
    const klar = i < G.steg || G.mode === 'fest';
    const pu = nu ? 1 + 0.035 * Math.sin(G.t * 6.2) : 1;
    ctx.save();
    ctx.translate(x + c.chip / 2, y);
    ctx.scale(pu, pu);
    ctx.fillStyle = klar ? 'rgba(255,248,236,0.36)' : 'rgba(255,248,236,0.80)';
    rr(-c.chip / 2, -c.chip / 2, c.chip, c.chip, c.chip * 0.22);
    ctx.fill();
    if (nu) {
      ctx.strokeStyle = COL.hint;
      ctx.lineWidth = Math.max(3, c.chip * 0.09);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(60,56,50,0.28)';
      ctx.lineWidth = Math.max(1.6, c.chip * 0.045);
      ctx.stroke();
    }
    drawDiagram(0, 0, c.chip * 0.72, c.chip * 0.72, G.pattern[i], klar);
    if (klar) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      starPath(c.chip * 0.30, -c.chip * 0.30, c.chip * 0.15);
      ctx.fillStyle = COL.star; ctx.fill();
      ctx.strokeStyle = COL.starEdge; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawKnappar() {
  G.knappar.forEach((k) => {
    const tryck = G.knappTryck[k.move] > 0 ? 1 : 0;
    const skala = tryck ? 0.94 : 1;
    const vil = G.spelar && G.pattern[G.steg] === k.move;
    ctx.save();
    ctx.translate(k.x + k.w / 2, k.y + k.h / 2);
    ctx.scale(skala, skala);
    ctx.translate(-(k.x + k.w / 2), -(k.y + k.h / 2));
    ctx.save();
    ctx.shadowColor = 'rgba(20,22,26,0.35)';
    ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    ctx.fillStyle = 'rgba(255,248,236,0.96)';
    rr(k.x, k.y, k.w, k.h, k.w * 0.20);
    ctx.fill();
    ctx.restore();
    drawDiagram(k.x + k.w / 2, k.y + k.h * 0.42, k.w * 0.62, k.h * 0.46, k.move, false);
    text(k.move === 'in' ? 'In' : 'Ut', k.x + k.w / 2, k.y + k.h * 0.84, k.h * 0.16, COL.ink, 800);
    if (vil && G.hint) {
      const pu = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(G.t * 5.5));
      ctx.strokeStyle = 'rgba(255,211,77,' + pu + ')';
      ctx.lineWidth = Math.max(4, k.w * 0.06);
      rr(k.x - 4, k.y - 4, k.w + 8, k.h + 8, k.w * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawHud() {
  const st = LAY.stars, r = st.r, gap = r * 2.4;
  for (let i = 0; i < RUNDOR; i++) {
    const x = st.x - r - (RUNDOR - 1 - i) * gap;
    starPath(x, st.y, r);
    if (i < G.stars) { ctx.fillStyle = COL.star; ctx.fill(); ctx.strokeStyle = COL.starEdge; }
    else { ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill(); ctx.strokeStyle = 'rgba(253,248,236,0.65)'; }
    ctx.lineWidth = Math.max(1.3, r * 0.18);
    ctx.stroke();
  }
  /* högtalaren */
  const sp = LAY.speaker;
  ctx.save();
  ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, 6.283);
  ctx.fillStyle = COL.hud; ctx.fill();
  ctx.strokeStyle = 'rgba(60,56,50,0.18)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COL.ink;
  const k = sp.r * 0.42;
  ctx.beginPath();
  ctx.moveTo(sp.x - k * 0.9, sp.y - k * 0.34);
  ctx.lineTo(sp.x - k * 0.42, sp.y - k * 0.34);
  ctx.lineTo(sp.x + k * 0.08, sp.y - k * 0.85);
  ctx.lineTo(sp.x + k * 0.08, sp.y + k * 0.85);
  ctx.lineTo(sp.x - k * 0.42, sp.y + k * 0.34);
  ctx.lineTo(sp.x - k * 0.9, sp.y + k * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(2, sp.r * 0.09); ctx.lineCap = 'round';
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(sp.x + k * 0.18, sp.y, k * (0.34 + i * 0.30), -0.85, 0.85);
    ctx.stroke();
  }
  ctx.restore();

  if (G.msg && G.msgT > 0) {
    const starsLeft = st.x - r - (RUNDOR - 1) * gap - r - 8;
    const left = sp.x + sp.r + 10, room = starsLeft - left;
    let size = Math.max(12, Math.min(Math.min(W, H) * 0.034, 23));
    while (size > 11 && measure(G.msg, size) + size * 1.3 > room) size -= 1;
    const w = measure(G.msg, size) + size * 1.3;
    if (room > 90) {
      const x = left + room / 2;
      ctx.fillStyle = COL.hud;
      rr(x - w / 2, st.y - size * 0.95, w, size * 1.9, size);
      ctx.fill();
      text(G.msg, x, st.y, size, COL.ink, 700);
    } else {
      const y2 = LAY.topPad + LAY.chips.chip * 1.35 + size * 1.2;
      ctx.fillStyle = COL.hud;
      rr(W / 2 - w / 2, y2 - size * 0.95, w, size * 1.9, size);
      ctx.fill();
      text(G.msg, W / 2, y2, size, COL.ink, 700);
    }
  }
}

function drawVidare(cx, cy, r, typ) {
  const pu = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.shadowColor = 'rgba(20,24,20,0.35)';
  ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r * pu, 0, 6.283);
  ctx.fillStyle = COL.play; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = COL.cream;
  if (typ === 'play') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.24, cy - r * 0.34);
    ctx.lineTo(cx + r * 0.40, cy);
    ctx.lineTo(cx - r * 0.24, cy + r * 0.34);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.46, -0.7, 4.3);
    ctx.strokeStyle = COL.cream; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round'; ctx.stroke();
    const ax = cx + Math.cos(-0.7) * r * 0.46, ay = cy + Math.sin(-0.7) * r * 0.46;
    ctx.beginPath();
    ctx.moveTo(ax - r * 0.16, ay - r * 0.22);
    ctx.lineTo(ax + r * 0.08, ay + r * 0.08);
    ctx.lineTo(ax - r * 0.30, ay + r * 0.14);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  return { x: cx, y: cy, r: r * 1.18 };
}

function drawEtikett(text_, cx, cy, fs) {
  const w = measure(text_, fs * 0.66) + fs * 1.3;
  ctx.fillStyle = 'rgba(255,248,236,0.93)';
  rr(cx - w / 2, cy - fs * 0.52, w, fs * 1.06, fs * 0.53);
  ctx.fill();
  text(text_, cx, cy, fs * 0.66, COL.ink, 700);
}

function drawScen(bollSynlig, phase) {
  drawAsfalt();
  drawBandBak();
  drawHållare();
  drawKotten();
  drawSkon(G.sko.hop, G.sko.vick);
  drawBandFram();
  drawBoll(phase, bollSynlig);
  G.pop.forEach((p) => {
    const t = 1 - p.t / 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,248,236,' + (0.6 * (1 - t)) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 16 + t * 40, 11 + t * 26, 0, 0, 6.283); ctx.stroke();
    ctx.restore();
  });
}

function drawIntro() {
  const b = LAY.band;
  drawScen(false, 0);
  const fs = Math.max(20, Math.min(W, H) * 0.050);
  let ty = Math.max(LAY.chips.y + LAY.chips.chip * 1.9, b.mid - H * 0.30);
  /* rubriken står mellan hållarnas ben; är den bredare än glappet (telefon, stående
     surfplatta) står den ovanför dem i stället, om det finns plats under högtalaren */
  const glapp = (b.halfR - b.half) - b.legW * 3.1 - 12;
  if (Math.max(measure('Gummisnodd', fs * 1.42), measure('Bollen slår, då hoppar fötterna', fs * 0.60, 600)) > glapp) {
    const over = b.legTop - b.legW * 2.4 - 10 - fs * 0.60 * 0.6 - fs * 1.10;
    if (over - fs * 1.42 * 0.55 > LAY.speaker.y + LAY.speaker.r + 6) ty = over;
  }
  ctx.save();
  ctx.shadowColor = 'rgba(30,34,40,0.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
  text('Gummisnodd', W / 2, ty, fs * 1.42, COL.cream, 800);
  text('Bollen slår, då hoppar fötterna', W / 2, ty + fs * 1.10, fs * 0.60, 'rgba(255,248,236,0.96)', 600);
  ctx.restore();
  G.startBtn = drawVidare(LAY.btn.x, LAY.btn.y, LAY.btn.r, 'play');
  drawEtikett('Börja', LAY.btn.x, LAY.btn.y + LAY.btn.r * 1.02 + fs * 0.5, fs);
  drawHud();
}

function drawSpel() {
  const b = LAY.band;
  let phase = 0, synlig = false;
  if (G.mode === 'spel' && G.spelar) {
    phase = (G.klocka - (G.nastaBeat - G.T)) / G.T;
    synlig = true;
  } else if (G.mode === 'fest') {
    phase = (G.t * 0.8) % 1;
    synlig = true;
  }
  drawScen(synlig, phase);
  if (G.mode === 'fest') {
    G.confetti.forEach((c) => {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.col;
      ctx.fillRect(-c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
      ctx.restore();
    });
  } else {
    drawChips();
  }
  drawKnappar();
  if (G.mode === 'fest') {
    const r = Math.max(32, Math.min(W, H) * 0.058);
    G.igenBtn = drawVidare(W / 2, LAY.chips.y + r * 0.15, r, 'again');
    drawEtikett('Spela igen', W / 2, LAY.chips.y + r * 1.42, Math.max(12, r * 0.52));
  } else {
    G.igenBtn = null;
  }
  drawHud();
}

function draw() {
  try {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (G.mode === 'intro') drawIntro();
    else drawSpel();
  } catch (e) {
    (window.__errs = window.__errs || []).push(String(e && e.message));
  }
}

/* ---------- inmatning ---------- */
function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function near(p, bb) { return bb && Math.hypot(p.x - bb.x, p.y - bb.y) < bb.r; }

function ned(p) {
  unlockAudio();
  if (G.mode === 'intro') {
    if (near(p, G.startBtn)) { G.startBtn = null; startGame(); return; }
  } else if (G.mode === 'fest' && near(p, G.igenBtn)) {
    G.igenBtn = null; startGame(); return;
  }
  if (near(p, { x: LAY.speaker.x, y: LAY.speaker.y, r: LAY.speaker.r * 1.3 })) {
    if (G.mode === 'intro') {
      const rad = 'Bollen slår i gummisnodden, då hoppar fötterna in eller ut.';
      meddela(rad, 4.5);
      say(rad, true);
      return;
    }
    const nam = NAMN[G.pattern[G.steg] || 'in'] || 'In!';
    meddela(nam, 2);
    say(nam, true);
    return;
  }
  for (const k of G.knappar) {
    if (p.x > k.x && p.x < k.x + k.w && p.y > k.y && p.y < k.y + k.h) {
      G.knappTryck[k.move] = 0.16;
      tap(k.move);
      return;
    }
  }
}

cv.addEventListener('pointerdown', (e) => { e.preventDefault(); ned(pos(e)); }, { passive: false });
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 250));

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const m in G.knappTryck) if (G.knappTryck[m] > 0) G.knappTryck[m] = Math.max(0, G.knappTryck[m] - dt);
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
layout();
requestAnimationFrame(frame);

/* ---------- testkrok ---------- */
window.__gn = {
  state: () => ({
    mode: G.mode, spelar: G.spelar, runda: G.runda, stars: G.stars,
    steg: G.steg, pattern: G.pattern.slice(), T: G.T,
    miss: G.miss, hint: G.hint, sko: G.sko.pos, bra: G.bra,
    klocka: Math.round(G.klocka * 1000) / 1000,
    nastaBeat: Math.round(G.nastaBeat * 1000) / 1000,
    tappar: G.tappar.length, msg: G.msg,
    bandFrac: Math.round(G.bandFrac * 100) / 100,
    errs: (window.__errs || []).slice(-3)
  }),
  layout: () => layout(),
  start: () => { startGame(); return G.mode; },
  runda: (i) => { startRunda(i); return G.runda; },
  fest: () => { tillFest(); return G.mode; },
  /* tryck på en knapp med riktig väg in */
  tryck: (x, y) => { ned({ x: x, y: y }); return G.steg; },
  /* lägg ett tryck i takt (offset i sekunder från slaget) */
  hoppa: (move, offset) => {
    if (G.mode === 'intro') return -1;
    if (G.mode === 'fest') { tap(move); return G.steg; }
    if (!G.spelar) return -1;
    G.tappar.push({ move: move, t: G.nastaBeat + (offset || 0) });
    skoTill(move);
    return G.steg;
  },
  /* tryck innan bollen är framme (för tidigt) */
  fortidigt: (move) => { tap(move); return G.msg; },
  tick: (n) => { for (let i = 0; i < (n || 1); i++) update(1 / 60); return Math.round(G.klocka * 100) / 100; },
  /* spela n steg med rätta tryck och stanna precis efter det n:te */
  spela: (n) => {
    let kvar = n || 1, v = 0;
    while (kvar > 0 && v++ < 200) {
      if (G.mode === 'intro') { startGame(); continue; }
      if (!G.spelar) { window.__gn.tick(20); continue; }
      const steg0 = G.steg, runda0 = G.runda;
      window.__gn.hoppa(G.pattern[G.steg], 0);
      let i = 0;
      while (i++ < 400 && G.spelar && G.runda === runda0 && G.steg === steg0) window.__gn.tick(4);
      if (G.runda !== runda0 || G.steg !== steg0) kvar--;
      window.__gn.tick(6);
    }
    return { runda: G.runda, steg: G.steg, klocka: Math.round(G.klocka * 100) / 100 };
  },
  /* spela hela leken: rätt svar varje slag */
  auto: (varv) => {
    let v = 0;
    while (v++ < (varv || 400)) {
      if (G.mode === 'intro') { startGame(); continue; }
      if (G.mode === 'fest') { tap('in'); window.__gn.tick(30); continue; }
      if (!G.spelar) { window.__gn.tick(30); continue; }
      const steg0 = G.steg, runda0 = G.runda;
      window.__gn.hoppa(G.pattern[G.steg], 0);
      let i = 0;
      while (i++ < 400 && G.spelar && G.runda === runda0 && G.steg === steg0) window.__gn.tick(4);
    }
    return G.mode;
  },
  rects: () => ({
    W: W, H: H, land: LAY.land,
    chips: { x0: Math.round(LAY.chips.x0), y: Math.round(LAY.chips.y), chip: Math.round(LAY.chips.chip) },
    band: {
      x0: Math.round(LAY.band.x0), x1: Math.round(LAY.band.x1),
      yF: Math.round(LAY.band.yF), yN: Math.round(LAY.band.yN), mid: Math.round(LAY.band.mid),
      groundY: Math.round(LAY.band.groundY), midX: Math.round(LAY.band.midX),
      skoL: Math.round(LAY.band.skoL), half: Math.round(LAY.band.half), halfR: Math.round(LAY.band.halfR)
    },
    kotten: { x: Math.round(LAY.kotten.x), y: Math.round(LAY.kotten.y), w: Math.round(LAY.kotten.w) },
    knappar: G.knappar.map((k) => ({ move: k.move, x: Math.round(k.x), y: Math.round(k.y), w: Math.round(k.w), h: Math.round(k.h) })),
    speaker: { x: Math.round(LAY.speaker.x), y: Math.round(LAY.speaker.y), r: Math.round(LAY.speaker.r) },
    stars: { x: Math.round(LAY.stars.x), y: Math.round(LAY.stars.y), r: Math.round(LAY.stars.r) }
  }),
  kostnad: () => ({ sko: skoSulaY(G.sko.pos), skoH: LAY.band.skoH })
};
