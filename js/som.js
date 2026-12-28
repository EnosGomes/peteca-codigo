// Som feito na hora com Web Audio: nenhum arquivo.
const CHAVE_SOM = 'peteca-sons';
export const sons = { efeitos: 80, musica: 50, comEfeitos: true, comMusica: true, qual: 'sortear' };
try {
  const g = JSON.parse(localStorage.getItem(CHAVE_SOM)) || {};
  for (const k of ['efeitos', 'musica']) if (g[k] >= 0 && g[k] <= 100) sons[k] = g[k];
  for (const k of ['comEfeitos', 'comMusica']) if (typeof g[k] === 'boolean') sons[k] = g[k];
  if (['sortear', 'radiola', 'toada'].includes(g.qual)) sons.qual = g.qual;
} catch {}
const CHAVE_DE = { efeitos: 'comEfeitos', musica: 'comMusica' }, canal = {};
let ac = null, saida = null, ruido = null;
const volume = q => sons[CHAVE_DE[q]] ? (sons[q] / 100) ** 1.5 : 0;
export const audio = () => ac && { ctx: ac, saida };
export function ligaSom() {
  if (ac) { if (!document.hidden) ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    saida = ac.createDynamicsCompressor(); saida.connect(ac.destination);
    for (const q in CHAVE_DE) { canal[q] = ac.createGain(); canal[q].gain.value = volume(q); canal[q].connect(saida); }
    ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
    setInterval(toca, 60);
  } catch { ac = null; }
}
export function mudaSom(m) {
  Object.assign(sons, m); try { localStorage.setItem(CHAVE_SOM, JSON.stringify(sons)); } catch {}
  if (ac) for (const q in CHAVE_DE) canal[q].gain.setTargetAtTime(volume(q), ac.currentTime, .03);
}
export function nota(f0, f1, dur, vol = .2, tipo = 'sine', pan = 0, em = 0, onde = 'efeitos') {
  if (!ac) return;
  const t = ac.currentTime + em, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.012, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  p.pan.value = Math.max(-1, Math.min(1, pan)); o.connect(g).connect(p).connect(canal[onde]); o.start(t); o.stop(t + dur + .02);
}
export function chia(dur, vol, freq, tipo = 'bandpass', pan = 0, em = 0, onde = 'efeitos', q = 1) {
  if (!ac) return;
  const t = ac.currentTime + em, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = ruido; s.loop = true; f.type = tipo; f.frequency.value = freq; f.Q.value = q; p.pan.value = Math.max(-1, Math.min(1, pan));
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(p).connect(canal[onde]); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const PAN = d => (d?.pan ?? 0);
// nome do efeito -> som. Também é o que o replay toca de novo
export const FX = {
  tiro: d => { chia(.09, .25, 1500, 'bandpass', PAN(d)); nota(520, 240, .07, .14, 'triangle', PAN(d)); chia(.5, .05 + (d.v || 5) * .004, 380, 'lowpass', PAN(d), .04); },
  bate: d => { const v = Math.min(1, (d.v || 4) / 14); nota(2900 + v * 700, 2500, .06, .1 + v * .24, 'sine', PAN(d)); nota(4700, 4300, .035, .06 + v * .12, 'sine', PAN(d)); chia(.02, .15 * v + .03, 5200, 'highpass', PAN(d)); },
  parede: d => { nota(170, 90, .12, .25, 'triangle', PAN(d)); chia(.06, .1, 900, 'bandpass', PAN(d)); },
  buraco: d => { nota(210, 95, .18, .35, 'sine', PAN(d)); chia(.16, .14, 500, 'lowpass', PAN(d)); nota(620, 620, .1, .1, 'triangle', 0, .2); nota(830, 830, .18, .12, 'triangle', 0, .3); },
  tirou: d => { for (let i = 0; i < Math.min(5, d.n || 1); i++) { const f = 660 * 1.19 ** i; nota(f, f, .13, .14, 'triangle', 0, i * .08); nota(f * 2, f * 2, .1, .04, 'square', 0, i * .08); } },
  vida: () => { nota(523, 523, .1, .14, 'triangle'); nota(784, 784, .22, .16, 'triangle', 0, .1); },
  poder: () => { [392, 523, 659, 784, 1047].forEach((f, i) => { nota(f, f, .2, .14, 'sawtooth', 0, i * .07); }); chia(.6, .08, 3000, 'highpass', 0, .3); },
  elimina: d => { nota(880, 110, .4, .2, 'sawtooth', PAN(d)); nota(330, 60, .5, .28, 'triangle', PAN(d), .05); },
};
export const erro = () => { nota(260, 190, .16, .12, 'triangle'); nota(200, 130, .22, .12, 'triangle', 0, .14); };
export const clique = () => nota(620, 700, .05, .08, 'triangle');
export const anda = () => nota(420, 440, .035, .05, 'triangle');
export const caixa = () => { [988, 1319].forEach((f, i) => nota(f, f, .2, .13, 'square', 0, i * .09)); };
export const vitoria = () => { [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { nota(f, f, .19, .16, 'triangle', 0, i * .13); nota(f / 2, f / 2, .19, .1, 'square', 0, i * .13); }); };
export const derrota = () => { [440, 392, 349, 262].forEach((f, i) => nota(f, f * .98, .28, .15, 'triangle', 0, i * .2)); };
export const fecha = () => { nota(140, 90, .7, .3, 'sawtooth'); nota(700, 700, .12, .1, 'square', 0, .1); nota(700, 700, .12, .1, 'square', 0, .4); };
export function cantaZoa(pan = 0, tom = 1) {
  for (const [f, em, d] of [[392, 0, .2], [392, .24, .2], [330, .48, .22], [440, .74, .24], [392, 1.02, .2], [330, 1.26, .36]]) { nota(f * tom * 1.5, f * tom * 1.46, d, .1, 'triangle', pan, em); nota(f * tom * 3, f * tom * 2.95, d * .8, .022, 'square', pan, em); }
}

// ---------- música original: um reggae de radiola e uma toada de matraca ----------
const M = { qual: null, passo: 0, em: 0, rapida: false, para: true };
export function musica(liga, rapida = false) {
  M.rapida = rapida;
  if (liga && M.para) { M.qual = sons.qual === 'sortear' ? (Math.random() < .5 ? 'radiola' : 'toada') : sons.qual; M.passo = 0; M.em = 0; }
  M.para = !liga;
}
export const trocaMusica = q => { mudaSom({ qual: q }); if (!M.para) { M.para = true; musica(true, M.rapida); } };
const hz = n => 440 * 2 ** ((n - 69) / 12), m = (n, d, v, tp, em, pan = 0) => nota(hz(n), hz(n), d, v, tp, pan, em, 'musica');
const ACORDES = { radiola: [[57, 60, 64], [57, 60, 64], [62, 65, 69], [55, 59, 62]], toada: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]] };
const BAIXO = { radiola: [0, , , 0, , , 7, , 3, , , 0, , -5, , ,], toada: [0, , , , 7, , , , 0, , , 7, , , 0, ,] };
const MELO = {
  radiola: [, , 76, , 74, , 72, , , , 69, , , , , , , , 72, , 74, , 76, , 72, , , , , , , , , , 77, , 76, , 74, , , , 72, , 69, , , , 71, , , , 74, , , , 67, , , , , , , ,],
  toada: [67, , , 72, , , 76, , 74, , 72, , , , , , 69, , , 72, , , 77, , 76, , 74, , , , , , 74, , , 71, , , 74, , 77, , 76, , 74, , , , 72, , , , 76, , , , 72, , , , , , , ,],
};
function toca() {
  if (!ac || M.para || ac.state !== 'running') return;
  const agora = ac.currentTime; if (M.em < agora) M.em = agora + .05;
  while (M.em < agora + .2) {
    const q = M.qual, p = M.passo % 16, comp = Math.floor(M.passo / 16), ac4 = ACORDES[q][comp % 4], t = M.em - agora, dur = 60 / (q === 'radiola' ? 76 : 104) / 4 / (M.rapida ? 1.18 : 1);
    const bx = BAIXO[q][p]; if (bx !== undefined) { m(ac4[0] - 24 + bx, .28, .34, 'triangle', t); m(ac4[0] - 12 + bx, .16, .05, 'sine', t); }
    if (q === 'radiola') {
      if (p % 8 === 4) for (const n of ac4) { m(n + 12, .09, .055, 'square', t, -.25); m(n + 12, .07, .035, 'sawtooth', t, .25); }
      if (p % 8 === 6) for (const n of ac4) m(n, .07, .035, 'triangle', t, .3);
      if (p === 8) { nota(120, 45, .16, .5, 'sine', 0, t, 'musica'); chia(.09, .12, 1900, 'bandpass', 0, t, 'musica'); }
      if (p % 2 === 0) chia(.03, p % 4 ? .035 : .055, 8000, 'highpass', .2, t, 'musica');
    } else {
      if ([0, 3, 6, 8, 11, 14].includes(p)) chia(.035, .16, 2300, 'bandpass', -.3, t, 'musica', 6); // matracas
      if ([2, 4, 7, 10, 12, 15].includes(p)) chia(.03, .1, 3000, 'bandpass', .3, t, 'musica', 6);
      if (p === 0 || p === 6 || p === 8) nota(p ? 105 : 85, 50, .22, .42, 'sine', 0, t, 'musica'); // pandeirão
      if (p === 0 || p === 8) for (const n of ac4) m(n, .3, .03, 'triangle', t, .2);
    }
    const me = MELO[q][M.passo % 64]; if (me && comp % 8 < 6) m(me, dur * 2.6, .075, q === 'radiola' ? 'triangle' : 'sine', t, .1);
    M.em += dur; M.passo++;
  }
}
