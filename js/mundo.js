// O desenho: rua de terra em São Luís, petecas, crianças, câmera. Só lê "fotos", nunca as regras.
import * as THREE from './lib/three.module.min.js';
import { TIPOS, CAPITAES, RASTROS } from './cofre.js';
import { PELES, CORES_CABELO, ROUPAS } from './save.js';
import { TRI, LINHA_Z, BURACOS, BURACO, R, R_CAP, sorteio, METRO } from './regras.js';
const { MathUtils: MU } = THREE, V3 = THREE.Vector3;
export const CORES_J = ['#e5392d', '#2f7be0', '#22a05a', '#f0a81c'];
const tela2 = (l, a, faz) => { const c = document.createElement('canvas'); c.width = l; c.height = a; faz(c.getContext('2d'), l, a); return c; };
const textura = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };

// ---------- texturas ----------
function chaoTextura(rnd, relevo) {
  return tela2(1024, 1024, (x, L) => {
    x.fillStyle = relevo ? '#808080' : '#b9683a'; x.fillRect(0, 0, L, L);
    const mancha = (n, r0, r1, cor, a) => { for (let i = 0; i < n; i++) { const px = rnd() * L, py = rnd() * L, r = r0 + rnd() * (r1 - r0); for (const ox of [-L, 0, L]) for (const oy of [-L, 0, L]) { if (px + ox + r < 0 || px + ox - r > L || py + oy + r < 0 || py + oy - r > L) continue; const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, cor + a); g.addColorStop(1, cor + '00'); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r); } } };
    if (!relevo) { mancha(46, 60, 200, '#d58a52', '55'); mancha(40, 50, 170, '#8c4522', '44'); mancha(26, 30, 90, '#e6ab72', '44'); }
    else { mancha(90, 14, 60, '#a8a8a8', '66'); mancha(90, 14, 60, '#585858', '66'); }
    const graos = relevo ? ['#cccccc', '#444444', '#999999'] : ['#e8b27c', '#7a3a1c', '#c9804c', '#5f2c14', '#f2cfa2'];
    for (let i = 0; i < 26000; i++) { x.fillStyle = graos[Math.floor(rnd() * graos.length)]; x.globalAlpha = .18 + rnd() * .4; const s = rnd() < .97 ? .6 + rnd() * 1.6 : 2 + rnd() * 3; x.fillRect(rnd() * L, rnd() * L, s, s * (.6 + rnd() * .6)); }
    x.globalAlpha = 1;
  });
}
const AZULEJOS = [
  (x, s) => { x.fillStyle = '#f6f4ec'; x.fillRect(0, 0, s, s); x.strokeStyle = '#2458a8'; x.lineWidth = s * .07; x.strokeRect(0, 0, s, s); x.beginPath(); x.arc(s / 2, s / 2, s * .3, 0, 7); x.stroke(); x.fillStyle = '#2458a8'; for (const [a, b] of [[0, 0], [s, 0], [0, s], [s, s]]) { x.beginPath(); x.arc(a, b, s * .24, 0, 7); x.fill(); } x.beginPath(); x.moveTo(s / 2, s * .3); x.lineTo(s * .7, s / 2); x.lineTo(s / 2, s * .7); x.lineTo(s * .3, s / 2); x.fill(); },
  (x, s) => { x.fillStyle = '#f3e7c4'; x.fillRect(0, 0, s, s); x.fillStyle = '#d99a1f'; for (const [a, b] of [[0, 0], [s, 0], [0, s], [s, s]]) { x.beginPath(); x.moveTo(a, b); x.arc(a, b, s * .46, 0, 7); x.fill(); } x.fillStyle = '#2b5fae'; x.beginPath(); x.arc(s / 2, s / 2, s * .17, 0, 7); x.fill(); },
  (x, s) => { x.fillStyle = '#e9f1ea'; x.fillRect(0, 0, s, s); x.strokeStyle = '#2d8a72'; x.lineWidth = s * .09; x.beginPath(); x.moveTo(0, s / 2); x.lineTo(s / 2, 0); x.lineTo(s, s / 2); x.lineTo(s / 2, s); x.closePath(); x.stroke(); x.fillStyle = '#c8503a'; x.fillRect(s * .4, s * .4, s * .2, s * .2); },
];
const LISAS = ['#e8b84a', '#d9705a', '#6fa8c9', '#e7dcc4', '#8fb98a', '#c98aa6'];
function fachada(rnd, vaos, andares, n) {
  const px = 150, L = vaos * px, A = andares * 270 + 40, azul = n % 5 < 3 ? AZULEJOS[n % 3] : null, porta = ['#1d5a4a', '#7a2e22', '#28497e', '#5a3a1e'][n % 4];
  const faz = noite => tela2(L, A, x => {
    if (noite) { x.fillStyle = '#000'; x.fillRect(0, 0, L, A); }
    else {
      if (azul) { const s = 25, p = x.createPattern(tela2(s, s, y => azul(y, s)), 'repeat'); x.fillStyle = p; } else x.fillStyle = LISAS[n % LISAS.length];
      x.fillRect(0, 0, L, A);
      x.fillStyle = '#ece4d2'; x.fillRect(0, 0, L, 26); x.fillRect(0, 0, 16, A); x.fillRect(L - 16, 0, 16, A); x.fillStyle = '#9b8c78'; x.fillRect(0, A - 34, L, 34);
      for (let i = 1; i < andares; i++) x.fillRect(0, 26 + i * 262, L, 12);
      const g = x.createLinearGradient(0, 0, 0, A); g.addColorStop(0, '#00000022'); g.addColorStop(.2, '#0000'); g.addColorStop(1, '#3a180833'); x.fillStyle = g; x.fillRect(0, 0, L, A);
      for (let i = 0; i < 24; i++) { x.fillStyle = `rgba(70,45,25,${rnd() * .1})`; x.fillRect(rnd() * L, rnd() * A * .3, 3 + rnd() * 9, 60 + rnd() * 160); }
    }
    for (let a = 0; a < andares; a++) for (let v = 0; v < vaos; v++) {
      const terreo = a === andares - 1, w = 74, h = terreo ? 196 : 172, cx = (v + .5) * px, topo = 60 + a * 262, acesa = noite && acesas[a * vaos + v];
      const arco = f => { x.beginPath(); x.moveTo(cx - w / 2 - f, topo + h + f * .2); x.lineTo(cx - w / 2 - f, topo + 24); x.quadraticCurveTo(cx, topo - 28 - f * 1.4, cx + w / 2 + f, topo + 24); x.lineTo(cx + w / 2 + f, topo + h + f * .2); x.closePath(); x.fill(); };
      if (noite) { if (acesa) { x.fillStyle = '#ffb545'; arco(-4); x.fillStyle = '#000'; x.fillRect(cx - 3, topo, 6, h); } continue; }
      x.fillStyle = '#efe7d6'; arco(11); x.fillStyle = porta; arco(0); x.fillStyle = '#00000038'; x.fillRect(cx - 1.5, topo, 3, h);
      x.fillStyle = '#ffffff26'; for (const s of [-1, 1]) { x.fillRect(cx + s * 19 - 12, topo + 34, 24, h * .32); x.fillRect(cx + s * 19 - 12, topo + 48 + h * .34, 24, h * .28); }
      if (!terreo) { x.fillStyle = '#1b1b1e'; x.fillRect(cx - 58, topo + h - 62, 116, 5); x.fillRect(cx - 58, topo + h - 4, 116, 8); for (let k = -56; k <= 56; k += 9) x.fillRect(cx + k, topo + h - 60, 3, 58); }
    }
  });
  const acesas = Array.from({ length: vaos * andares }, () => rnd() < .55);
  return { dia: textura(faz(false)), luz: textura(faz(true)), larg: vaos * 6.4, alt: andares * 11.4 };
}
const riscada = (t, l = 256, a = 128) => textura(tela2(l, a, x => { // leitosa e faixas
  x.fillStyle = t.c; x.fillRect(0, 0, l, a);
  if (t.f === 'faixa') { x.fillStyle = t.m; x.fillRect(0, a * .36, l, a * .16); x.fillStyle = t.n; x.fillRect(0, a * .52, l, a * .16); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? t.m : t.n; x.beginPath(); x.arc((i + .5) * l / 16, a * (i % 2 ? .2 : .82), 5, 0, 7); x.fill(); } return; }
  x.strokeStyle = t.m; x.lineCap = 'round';
  for (let k = 0; k < 3; k++) { x.lineWidth = [22, 11, 5][k]; x.globalAlpha = [.95, .8, .7][k]; for (const o of [-l, 0, l]) { x.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, y = a * (.5 + Math.sin(u * 6.2832 + k * 1.9) * (.2 + k * .07) + Math.sin(u * 12.566 + k) * .06); i ? x.lineTo(o + u * l, y) : x.moveTo(o + u * l, y); } x.stroke(); } } x.globalAlpha = 1;
}));
const ESFERA = new THREE.SphereGeometry(1, 32, 22);
const MIOLO = (() => { // folhas torcidas dentro do vidro
  const p = [], id = []; for (let f = 0; f < 3; f++) { const b = p.length / 3; for (let i = 0; i <= 14; i++) { const u = i / 14, y = (u - .5) * 1.5, r = Math.sqrt(Math.max(0, .62 - y * y)) * .8, a = f * 2.094 + u * 2.6; p.push(0, y, 0, Math.cos(a) * r, y, Math.sin(a) * r); if (i) { const k = b + i * 2; id.push(k - 2, k - 1, k, k - 1, k + 1, k); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
})();
const cacheMat = new Map();
function pecas(t, chave) {
  if (cacheMat.has(chave)) return cacheMat.get(chave);
  let r;
  if (t.f === 'gato') r = [new THREE.MeshPhysicalMaterial({ color: t.c, transparent: true, opacity: .52, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.5 }), new THREE.MeshStandardMaterial({ color: t.m, side: THREE.DoubleSide, roughness: .5, emissive: t.m, emissiveIntensity: .18 })];
  else if (t.f === 'aco') r = [new THREE.MeshStandardMaterial({ color: t.c, metalness: 1, roughness: .16, envMapIntensity: 1.5 })];
  else r = [new THREE.MeshPhysicalMaterial({ map: riscada(t), roughness: .18, clearcoat: 1, clearcoatRoughness: .05 })];
  cacheMat.set(chave, r); return r;
}
export function fazBola(def, r = 1) {
  const cap = def.startsWith('cap:'), id = cap ? def.slice(4) : def, t = (cap ? CAPITAES[id] : TIPOS[id]) || TIPOS.verde, [fora, dentro] = pecas(t, def), g = new THREE.Group();
  if (dentro) { const m = new THREE.Mesh(MIOLO, dentro); g.add(m); }
  const e = new THREE.Mesh(ESFERA, fora); e.castShadow = true; g.add(e); g.scale.setScalar(r); return g;
}

// ---------- criança ----------
const CAPS = new Map(), caps = (r, h) => { const k = r + '|' + h; if (!CAPS.has(k)) CAPS.set(k, new THREE.CapsuleGeometry(r, h, 8, 18)); return CAPS.get(k); };
export function fazMenino(v) {
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: .82 }), pele = M(PELES[v.pele] || PELES[2]), roupa = M(ROUPAS[v.roupa] || ROUPAS[0]), short = M(['#25406b', '#3a3a40', '#7a5a34', '#2d5a48'][v.roupa % 4]), cab = M(CORES_CABELO[v.cor] || CORES_CABELO[0]), preto = M('#17110f'), branco = M('#ffffff'), sola = M(['#2467c9', '#d8432f', '#e9c02c'][v.roupa % 3]);
  const raiz = new THREE.Group(), O = (geo, mat, x = 0, y = 0, z = 0, pai = raiz, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; pai.add(m); return m; }, G = (pai, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); pai.add(g); return g; };
  const quadril = G(raiz, 0, 2.65, 0), tronco = G(quadril, 0, 0, 0), E1 = ESFERA;
  O(caps(.52, .25), short, 0, .02, 0, quadril, 1.06, .8, .85);
  O(caps(.56, .75), roupa, 0, .98, 0, tronco, 1, 1, .78);
  O(caps(.19, .2), pele, 0, 1.78, 0, tronco);
  const cabeca = G(tronco, 0, 2.62, 0); O(E1, pele, 0, 0, 0, cabeca, .8, .84, .78);
  for (const s of [-1, 1]) { O(E1, pele, s * .79, -.05, 0, cabeca, .14, .2, .12); O(E1, branco, s * .29, .06, .665, cabeca, .15, .18, .09); O(E1, preto, s * .28, .05, .735, cabeca, .08, .1, .05); O(caps(.032, .2), cab, s * .29, .33, .70, cabeca).rotation.z = 1.57 + s * .15; }
  O(E1, pele, 0, -.13, .77, cabeca, .11, .1, .1);
  const boca = O(E1, M('#5c1a18'), 0, -.36, .665, cabeca, .2, .06, .08), lingua = O(caps(.1, .2), M('#ef6f7f'), 0, -.52, .78, cabeca); lingua.visible = false;
  const semi = new THREE.SphereGeometry(1, 24, 14, 0, 6.2832, 0, 1.45), fio = v.cabelo;
  if (fio === 3) { const b = M(ROUPAS[(v.roupa + 1) % ROUPAS.length]); O(semi, b, 0, .1, -.02, cabeca, .86, .84, .85); O(new THREE.CylinderGeometry(.56, .56, .07, 20), b, 0, .16, -.62, cabeca, 1, 1, .9); }
  else if (fio === 1) O(E1, cab, 0, .42, -.18, cabeca, 1.06, .85, .92);
  else { const c = O(semi, cab, 0, .06, -.06, cabeca, .87, .88, .87); c.rotation.x = -.22; }
  if (fio === 2) O(caps(.22, .8), cab, 0, -.05, -.98, cabeca).rotation.x = .35;
  if (fio === 4) for (let i = 0; i < 13; i++) { const a = i * 2.4, h = .25 + (i % 4) * .2; O(E1, cab, Math.cos(a) * .66 * (1.1 - h * .5), h + .1, Math.sin(a) * .62 * (1.1 - h * .5) - .15, cabeca, .29, .27, .29); }
  if (fio === 5) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) O(E1, i === 3 ? roupa : cab, s * (.82 + i * .03), -.1 - i * .27, -.2, cabeca, .16, .17, .16);
  const membro = (pai, x, y, r, l1, l2, m1, m2, ponta) => { const a = G(pai, x, y, 0); O(caps(r, l1 - r), m1, 0, -l1 / 2, 0, a); const b = G(a, 0, -l1, 0); O(caps(r * .88, l2 - r), m2, 0, -l2 / 2, 0, b); ponta(b, l2); return { a, b }; };
  const bracos = [1, -1].map(s => { const m = membro(tronco, s * .7, 1.5, .19, .92, .88, pele, pele, (b, l) => O(E1, pele, 0, -l - .08, 0, b, .22, .25, .2)); O(caps(.27, .22), roupa, 0, -.16, 0, m.a); return m; }); // [esquerdo (+x), direito (-x)]
  const pernas = [1, -1].map(s => { const m = membro(quadril, s * .32, -.05, .23, 1.25, 1.2, pele, pele, (b, l) => { O(E1, pele, 0, -l - .02, .14, b, .22, .15, .38); O(new THREE.CylinderGeometry(.3, .3, .07, 14), sola, 0, -l - .15, .14, b, .85, 1, 1.35); }); O(caps(.31, .42), short, 0, -.36, 0, m.a); return m; });
  const estado = {};
  const ALVOS = { // quadrilY, troncoX, troncoZ, ombros[x,z], cotovelos, coxas[x,z], joelhos, cabeça[x,y]
    pe: t => ({ y: 2.65 + Math.sin(t * 2) * .02, tx: 0, tz: 0, o: [[.05, .12], [.05, -.12]], c: [-.2, -.2], p: [[0, .05], [0, -.05]], j: [0, 0], h: [.12, Math.sin(t * .7) * .25] }),
    agacha: () => ({ y: 1.0, tx: .62, tz: 0, o: [[-1.25, .1], [-1.32, .25]], c: [-.2, -.35], p: [[-1.95, .3], [-1.45, -.3]], j: [2.35, 2.5], h: [-.45, 0] }),
    atira: () => ({ y: 1.1, tx: .5, tz: 0, o: [[-1.1, .1], [-1.75, .2]], c: [-.2, -.05], p: [[-1.95, .3], [-1.45, -.3]], j: [2.35, 2.5], h: [-.5, 0] }),
    festa: t => ({ y: 2.65 + Math.abs(Math.sin(t * 8)) * .55, tx: -.08, tz: Math.sin(t * 8) * .06, o: [[0, 2.75 + Math.sin(t * 16) * .15], [0, -2.75 - Math.sin(t * 16) * .15]], c: [-.2, -.2], p: [[-.25, .1], [-.1, -.1]], j: [.5, .3], h: [-.25, 0] }),
    triste: t => ({ y: 2.6, tx: .28, tz: 0, o: [[-.1, .05], [-.1, -.05]], c: [-.1, -.1], p: [[0, .05], [0, -.05]], j: [0, 0], h: [.5, Math.sin(t * 3) * .3] }),
    raiva: t => ({ y: 2.62, tx: .2, tz: 0, o: [[.1, .5], [.1, -.5]], c: [-1.5 + Math.sin(t * 22) * .1, -1.5 - Math.sin(t * 22) * .1], p: [[0, .15], [0, -.15]], j: [0, 0], h: [.05, Math.sin(t * 20) * .06] }),
    zoa: t => { const w = Math.sin(t * 9), k = Math.sin(t * 14.4) * .3; return { y: 2.65 + Math.abs(w) * .3, tx: .12, tz: Math.sin(t * 4.5) * .16, o: [[-.35, 1.75], [-.35, -1.75]], c: [0, 0], cz: [1.95 + k, -1.95 + k], p: [[-.1 - w * .35, .12], [-.1 + w * .35, -.12]], j: [.2 + Math.max(0, w) * .6, .2 + Math.max(0, -w) * .6], h: [-.05, w * .12] }; },
    anda: t => { const w = Math.sin(t * 9); return { y: 2.62 + Math.abs(w) * .08, tx: .1, tz: 0, o: [[w * .6, .1], [-w * .6, -.1]], c: [-.5, -.5], p: [[-w * .6, .04], [w * .6, -.04]], j: [Math.max(0, w) * .9, Math.max(0, -w) * .9], h: [0, 0] }; },
  };
  raiz.userData.pose = (nome, t, k = 1) => {
    const a = (ALVOS[nome] || ALVOS.pe)(t), L = (o, p, v2) => { o[p] += (v2 - o[p]) * k; };
    L(quadril.position, 'y', a.y); L(tronco.rotation, 'x', a.tx); L(tronco.rotation, 'z', a.tz); L(cabeca.rotation, 'x', a.h[0]); L(cabeca.rotation, 'y', a.h[1]);
    for (let i = 0; i < 2; i++) { L(bracos[i].a.rotation, 'x', a.o[i][0]); L(bracos[i].a.rotation, 'z', a.o[i][1]); L(bracos[i].b.rotation, 'x', a.c[i]); L(bracos[i].b.rotation, 'z', a.cz ? a.cz[i] : 0); L(pernas[i].a.rotation, 'x', a.p[i][0]); L(pernas[i].a.rotation, 'z', a.p[i][1]); L(pernas[i].b.rotation, 'x', a.j[i]); }
    lingua.visible = nome === 'zoa'; if (lingua.visible) lingua.rotation.z = Math.sin(t * 18) * .5; const alegre = nome === 'festa' || nome === 'zoa'; boca.scale.set(alegre ? .26 : .2, alegre ? .13 : nome === 'triste' || nome === 'raiva' ? .04 : .06, .08);
  };
  raiz.userData.pose('pe', 0); raiz.userData.estado = estado; return raiz;
}

const CEU = { claro: { alto: '#4f9fd8', meio: '#f8d7a0', baixo: '#f29a55', nevoa: '#eebf8c', sol: '#ffdcaa', solF: 3.1, amb: ['#ffe9cf', '#a35a34', 1.25], dir: [-26, 27, -14], exp: 1 }, escuro: { alto: '#0b1238', meio: '#26306b', baixo: '#3d3a78', nevoa: '#232a5c', sol: '#a9c0ff', solF: 1.25, amb: ['#6f86e6', '#33283f', .8], dir: [20, 34, -12], exp: 1.05 } };

export class Mundo {
  constructor(canvas, pequeno) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.pequeno = pequeno;
    this.cena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .15, 260); this.foco = new V3(0, .3, 5); this.t = 0;
    this.hemi = new THREE.HemisphereLight(); this.sol = new THREE.DirectionalLight(); this.sol.castShadow = true; this.sol.shadow.mapSize.setScalar(pequeno ? 1024 : 2048);
    const s = this.sol.shadow.camera; s.left = s.bottom = -16; s.right = s.top = 16; s.near = 1; s.far = 90; this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .03; this.sol.shadow.radius = 3;
    this.cena.add(this.hemi, this.sol, this.sol.target); this.acesas = []; this.lampadas = [];
    this.buracosU = { value: [new V3(0, 0, -1), new V3(0, 0, -1), new V3(0, 0, -1)] };
    this.modo = new THREE.Group(); this.vivos = new THREE.Group(); this.cena.add(this.modo, this.vivos);
  }
  async constroi() { // uma parte de cada vez, para a tela de carregamento andar
    const rnd = this.rnd = sorteio(77), C = this.cena;
    this.ceu = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;void main(){float h=p.y;vec3 k=mix(c,b,smoothstep(-.02,.14,h));k=mix(k,a,smoothstep(.12,.62,h));gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' })); C.add(this.ceu);
    const pe = []; for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, h = .12 + rnd() * .85, q = Math.sqrt(1 - h * h); pe.push(Math.cos(a) * q * 190, h * 190, Math.sin(a) * q * 190); }
    this.estrelas = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pe, 3)), new THREE.PointsMaterial({ color: '#fff', size: 2, sizeAttenuation: false, fog: false })); C.add(this.estrelas);
    const nuvem = textura(tela2(256, 96, x => { for (let i = 0; i < 26; i++) { const px = 40 + rnd() * 176, py = 40 + rnd() * 26, r = 12 + rnd() * 24, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, '#ffffff88'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); } })); this.nuvens = [];
    for (let i = 0; i < 8; i++) { const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: nuvem, transparent: true, opacity: .8, fog: false, depthWrite: false })), a = i * .8 + rnd() * .5; n.position.set(Math.cos(a) * 170, 42 + rnd() * 50, Math.sin(a) * 170); n.scale.set(70 + rnd() * 40, 24, 1); C.add(n); this.nuvens.push(n); }
    // chão, com furos de verdade
    const cor = textura(chaoTextura(rnd, false), [7, 7]), rel = textura(chaoTextura(rnd, true), [7, 7]); rel.colorSpace = THREE.NoColorSpace;
    this.matChao = new THREE.MeshStandardMaterial({ map: cor, bumpMap: rel, bumpScale: 1.6, roughness: .97 });
    this.matChao.onBeforeCompile = s => { s.uniforms.furos = this.buracosU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;uniform vec3 furos[3];').replace('#include <map_fragment>', '#include <map_fragment>\nfor(int i=0;i<3;i++){float d=distance(vMundo.xz,furos[i].xy);if(furos[i].z>0.&&d<furos[i].z)discard;diffuseColor.rgb*=1.-.28*(1.-smoothstep(furos[i].z,furos[i].z*1.7,d))*step(0.,furos[i].z);}'); };
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), this.matChao); chao.rotation.x = -Math.PI / 2; chao.position.z = 13; chao.receiveShadow = true; C.add(chao);
    // pedrinhas e matinho nos cantos
    const pg = new THREE.DodecahedronGeometry(.14, 0), pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: '#a98a72', roughness: 1 }), 260), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < 260; i++) { const lado = rnd() < .5 ? -1 : 1, x = rnd() < .75 ? lado * (15 + rnd() * 20) : (rnd() - .5) * 60, z = Math.abs(x) < 15 ? 32 + rnd() * 14 : -18 + rnd() * 64; M.compose(new V3(x, .03, z), Q.setFromEuler(E.set(rnd() * 6, rnd() * 6, 0)), new V3(.6 + rnd() * 1.6, .4 + rnd() * .7, .6 + rnd())); pm.setMatrixAt(i, M); } pm.castShadow = pm.receiveShadow = true; C.add(pm);
    const fg = new THREE.ConeGeometry(.07, 1, 4); fg.translate(0, .5, 0); const mato = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ color: '#5f8f3a', roughness: 1 }), 900);
    for (let i = 0; i < 900; i++) { const t = Math.floor(i / 15), s = sorteio(t * 31 + 5), l = s() < .5 ? -1 : 1, cx = l * (31 + s() * 4.5), cz = -18 + s() * 66; M.compose(new V3(cx + (rnd() - .5) * 1.4, 0, cz + (rnd() - .5) * 1.4), Q.setFromEuler(E.set((rnd() - .5) * .9, rnd() * 6, (rnd() - .5) * .9)), new V3(1, .5 + rnd() * 1.1, 1)); mato.setMatrixAt(i, M); } C.add(mato);
    await this.respira?.();
    // casario
    const telha = new THREE.MeshStandardMaterial({ color: '#b4532f', roughness: .9 }), beira = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: .9 }), lado = new THREE.MeshStandardMaterial({ color: '#d8c7a6', roughness: .95 }); let n = 0;
    const casa = (x, z, giro, f) => {
      const g = new THREE.Group(), fr = new THREE.MeshStandardMaterial({ map: f.dia, emissive: '#ffffff', emissiveMap: f.luz, emissiveIntensity: 0, roughness: .75 }); this.acesas.push(fr);
      const b = new THREE.Mesh(new THREE.BoxGeometry(f.larg, f.alt, 14), [lado, lado, lado, lado, fr, lado]); b.position.y = f.alt / 2; b.receiveShadow = true; g.add(b);
      const be = new THREE.Mesh(new THREE.BoxGeometry(f.larg + .6, .7, 15.2), beira); be.position.y = f.alt + .2; g.add(be);
      const tg = new THREE.CylinderGeometry(.01, 8.6, 4.6, 4, 1); tg.rotateY(Math.PI / 4); const te = new THREE.Mesh(tg, telha); te.scale.set((f.larg + 1.6) / 12.16, 1, 1.32); te.position.y = f.alt + 2.8; g.add(te);
      g.position.set(x, 0, z); g.rotation.y = giro; C.add(g);
    };
    for (const l of [-1, 1]) { let z = -24; while (z < 62) { const f = fachada(rnd, 2 + Math.floor(rnd() * 3), rnd() < .62 ? 2 : 1, n++); casa(l * 45, z + f.larg / 2, -l * Math.PI / 2, f); z += f.larg + .3; if (n % 3 === 0) await this.respira?.(); } }
    { let x = -40; while (x < 38) { const f = fachada(rnd, 3 + Math.floor(rnd() * 2), 2, n++); casa(x + f.larg / 2, 62, Math.PI, f); x += f.larg + .3; } x = -40; while (x < 38) { const f = fachada(rnd, 3, rnd() < .5 ? 2 : 1, n++); casa(x + f.larg / 2, -34, 0, f); x += f.larg + .3; } }
    // calçada de cantaria
    const pedra = new THREE.MeshStandardMaterial({ color: '#b3a48f', roughness: .95 }); for (const l of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(3.6, .5, 92), pedra); c.position.set(l * 36.4, .25, 16); c.receiveShadow = true; C.add(c); } for (const z of [-25.4, 53.2]) { const c = new THREE.Mesh(new THREE.BoxGeometry(76, .5, 3.2), pedra); c.position.set(0, .25, z); C.add(c); }
    // lampiões
    const ferro = new THREE.MeshStandardMaterial({ color: '#1d2a2a', roughness: .6 }); this.vidro = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffc766', emissiveIntensity: 0 });
    for (const [x, z] of [[-33, 2], [33, 2], [-33, 30], [33, 30], [-14, 50], [14, 50]]) { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 15, 8), ferro); p.position.y = 7.5; const l = new THREE.Mesh(new THREE.CylinderGeometry(.75, .45, 1.6, 6), this.vidro); l.position.y = 15.8; const t = new THREE.Mesh(new THREE.ConeGeometry(1, .8, 6), ferro); t.position.y = 17; p.castShadow = true; g.add(p, l, t); g.position.set(x, 0, z); C.add(g); }
    for (const [x, z] of [[-13, 13], [13, 1]]) { const l = new THREE.PointLight('#ffb35a', 0, 60, 1.3); l.position.set(x, 15, z); C.add(l); this.lampadas.push(l); }
    // bandeirinhas de São João
    const cb = ['#e5392d', '#f6c92c', '#2f7be0', '#22a05a', '#f6f1e4', '#ee6aa0'], bp = [], bc = [], fios = [], col = new THREE.Color();
    for (const [x0, z0, x1, z1, y] of [[-38, 24, 38, 30, 19], [-38, 38, 38, 33, 21], [-38, 44, 38, 50, 20], [-38, -16, 38, -11, 20]]) for (let i = 0; i < 46; i++) { const p = u => new V3(MU.lerp(x0, x1, u), y - Math.sin(u * Math.PI) * 4.5, MU.lerp(z0, z1, u)), a = p(i / 46), b = p((i + .72) / 46), h = 1.35; fios.push(...a, ...p((i + 1) / 46)); const m = a.clone().lerp(b, .5); m.y -= h * .55; const a2 = a.clone(); a2.y -= h; const b2 = b.clone(); b2.y -= h; for (const v of [a, a2, m, a, m, b, b, m, b2]) { bp.push(v.x, v.y, v.z); col.set(cb[i % 6]); bc.push(col.r, col.g, col.b); } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bg.computeVertexNormals(); this.bandeiras = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 })); C.add(this.bandeiras);
    C.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fios, 3)), new THREE.LineBasicMaterial({ color: '#5a4a3a' })));
    // palmeiras
    const tr = new THREE.MeshStandardMaterial({ color: '#8a6a48', roughness: 1 }), fo = new THREE.MeshStandardMaterial({ color: '#4c8a3c', roughness: .8, side: THREE.DoubleSide });
    const folha = new THREE.PlaneGeometry(1.5, 9, 2, 6); folha.translate(0, 4.5, 0); { const p = folha.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 9, x = p.getX(i); p.setX(i, x * Math.sin(Math.min(1, y * 1.15 + .12) * 2.9)); p.setZ(i, -y * y * 5 + Math.abs(x) * -.5); } folha.computeVertexNormals(); }
    for (const [x, z, h] of [[-31, 47, 21], [30, 45, 24], [-32, -19, 19], [32, -18, 22]]) { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(.42, .7, h, 8), tr); t.position.y = h / 2; t.castShadow = true; g.add(t); for (let i = 0; i < 13; i++) { const f = new THREE.Mesh(folha, fo); f.rotation.order = 'YXZ'; f.rotation.y = i * .4833 * (1 + (i % 2) * .02); f.rotation.x = -(.55 + (i % 3) * .33); f.position.y = h; g.add(f); } g.position.set(x, 0, z); C.add(g); }
    // poeira
    this.N = 420; this.pp = new Float32Array(this.N * 3); this.pc = new Float32Array(this.N * 3); this.ps = new Float32Array(this.N); this.pd = Array.from({ length: this.N }, () => ({ t: 0, d: 1, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 1, g: 0 })); this.pi = 0;
    const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('cor', new THREE.BufferAttribute(this.pc, 3)); g.setAttribute('tam', new THREE.BufferAttribute(this.ps, 1));
    this.poeiraM = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, luz: { value: 1 } }, vertexShader: 'attribute vec3 cor;attribute float tam;varying vec3 c;varying float a;uniform float h;void main(){c=cor;a=tam;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(90.,h*tam/-m.z);}', fragmentShader: 'varying vec3 c;varying float a;uniform float luz;void main(){float d=length(gl_PointCoord-.5);if(d>.5||a<=0.)discard;gl_FragColor=vec4(c*luz,.75*(1.-smoothstep(.2,.5,d)));\n#include <colorspace_fragment>\n}' })); this.poeiraM.frustumCulled = false; C.add(this.poeiraM);
    // seta da mira
    this.seta = new THREE.Group(); this.setas = []; const sh = new THREE.Shape(); sh.moveTo(0, .32); sh.lineTo(.26, 0); sh.lineTo(.12, 0); sh.lineTo(0, .15); sh.lineTo(-.12, 0); sh.lineTo(-.26, 0); const sg = new THREE.ShapeGeometry(sh); sg.rotateX(Math.PI / 2);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); m.position.set(0, .03, .55 + i * .42); this.seta.add(m); this.setas.push(m); } C.add(this.seta);
    // círculos do Cai
    const anel = (cor, a) => { const m = new THREE.Mesh(new THREE.RingGeometry(1, 1.02, 96), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: a, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = .04; m.visible = false; C.add(m); return m; };
    this.anel = anel('#ff2a1f', .95); this.anel2 = anel('#ffffff', .75);
    this.muro = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t;void main(){float f=.5+.5*sin(u.x*150.+t*3.);gl_FragColor=vec4(1.,.13,.08,(1.-u.y)*(1.-u.y)*(.34+.14*f));\n#include <colorspace_fragment>\n}' })); this.muro.visible = false; C.add(this.muro);
    this.foraM = new THREE.Mesh(new THREE.RingGeometry(1, 40, 96), new THREE.MeshBasicMaterial({ color: '#ff1a10', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); this.foraM.rotation.x = -Math.PI / 2; this.foraM.position.y = .025; this.foraM.visible = false; C.add(this.foraM);
    this.pmrem = new THREE.PMREMGenerator(this.r);
  }
  tema(escuro) {
    const c = CEU[escuro ? 'escuro' : 'claro'], u = this.ceu.material.uniforms; u.a.value.set(c.alto); u.b.value.set(c.meio); u.c.value.set(c.baixo); this.cena.fog = new THREE.Fog(c.nevoa, 45, 190);
    this.sol.color.set(c.sol); this.sol.intensity = c.solF; this.dirSol = new V3(...c.dir); this.hemi.color.set(c.amb[0]); this.hemi.groundColor.set(c.amb[1]); this.hemi.intensity = c.amb[2]; this.r.toneMappingExposure = c.exp;
    this.estrelas.visible = escuro; for (const n of this.nuvens) n.material.opacity = escuro ? .12 : .8; for (const m of this.acesas) m.emissiveIntensity = escuro ? 1.1 : 0; for (const l of this.lampadas) l.intensity = escuro ? 70 : 0; this.vidro.emissiveIntensity = escuro ? 2.4 : 0; this.poeiraM.material.uniforms.luz.value = escuro ? .6 : 1;
    const e = new THREE.Scene(), ce = new THREE.Mesh(this.ceu.geometry, this.ceu.material); e.add(ce); const l = (x, y, z, s, cor, f) => { const m = new THREE.Mesh(ESFERA, new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(f) })); m.position.set(x, y, z); m.scale.setScalar(s); e.add(m); };
    l(-60, 62, -32, 16, '#fff2d8', escuro ? 5 : 16); l(50, 40, 40, 9, escuro ? '#ffc070' : '#ffffff', escuro ? 6 : 5); const ch = new THREE.Mesh(new THREE.CircleGeometry(190, 24), new THREE.MeshBasicMaterial({ color: escuro ? '#2a1c26' : '#a8603a' })); ch.rotation.x = -Math.PI / 2; ch.position.y = -4; e.add(ch);
    const velho = this.env; this.env = this.pmrem.fromScene(e, 0, 1, 300); this.cena.environment = this.env.texture; this.cena.environmentIntensity = escuro ? .4 : .5; velho?.dispose();
  }
  tamanho(l, a, d) { this.r.setPixelRatio(d); this.r.setSize(l, a, false); this.cam.aspect = l / a; this.cam.fov = l < a ? 60 : 45; this.cam.updateProjectionMatrix(); this.poeiraM.material.uniforms.h.value = a * d; }

  // cena: { modo, js: [{ nome, visual, cor, rastro }], bolas: [definições] }
  monta(cena) {
    this.def = cena; this.limpaVivos(); for (const o of [...this.modo.children]) { this.modo.remove(o); o.geometry?.dispose(); }
    const risco = (a, b, larg = .1) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .16), dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), nx = -dz / d, nz = dx / d, rr = sorteio(Math.round((a.x + 9) * 97 + b.z * 13)); for (const [cor, desl, w, y, o] of [['#4a1f0c', 0, larg, .012, .85], ['#eebd8a', larg * .9, larg * .5, .016, .7]]) { const p = [], id = []; for (let i = 0; i <= n; i++) { const u = i / n, j = (rr() - .5) * .05 + desl, w2 = w * (.75 + rr() * .5); for (const s of [-1, 1]) p.push(a.x + dx * u + nx * (j + s * w2 / 2), y, a.z + dz * u + nz * (j + s * w2 / 2)); if (i) { const k = i * 2; id.push(k - 2, k - 1, k, k - 1, k + 1, k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: cor, transparent: true, opacity: o, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; this.modo.add(m); } };
    this.buracosU.value.forEach((v, i) => cena.modo === 'borroca' ? v.set(BURACOS[i].x, BURACOS[i].z, BURACO.r) : v.set(0, 0, -1));
    if (cena.modo === 'triangulo') for (let i = 0; i < 3; i++) risco(TRI[i], TRI[(i + 1) % 3], .17);
    if (cena.modo !== 'borroca') risco({ x: -6.5, z: LINHA_Z }, { x: 6.5, z: LINHA_Z }, .17);
    if (cena.modo === 'borroca') for (const h of BURACOS) {
      const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(new THREE.Vector2(Math.max(.001, u * BURACO.r), -BURACO.fundo * 1.25 * (1 - u * u))); } for (const [q, y] of [[1.08, .035], [1.2, .045], [1.4, .02], [1.6, -.01]]) pts.push(new THREE.Vector2(q * BURACO.r, y));
      const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), this.matBuraco ||= new THREE.MeshStandardMaterial({ map: this.matChao.map, color: '#c08a68', roughness: 1, side: THREE.DoubleSide })); m.position.set(h.x, 0, h.z); m.receiveShadow = true; this.modo.add(m);
    }
    this.bolas = cena.bolas.map((d, i) => this.fazLugar(d, i < cena.js.length ? cena.js[i].cor : null, cena.modo === 'triangulo' && i < cena.js.length ? R_CAP : R));
    this.meninos = cena.js.map(j => { const m = fazMenino(j.visual); this.vivos.add(m); const b = this.balao(j.cor); m.add(b); m.scale.setScalar(.74); m.userData.balao = b; return m; });
    this.salto = true;
  }
  fazLugar(def, cor, r) {
    const g = new THREE.Group(), b = fazBola(def, r); b.position.y = r; g.add(b); g.userData = { b, r };
    if (cor) { const a = new THREE.Mesh(new THREE.RingGeometry(r * 1.5, r * 2, 32), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .85, depthWrite: false, toneMapped: false })); a.rotation.x = -Math.PI / 2; a.position.y = .035; g.add(a); g.userData.anel = a; }
    this.vivos.add(g); return g;
  }
  balao(cor) { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura(c), transparent: true, depthTest: false, fog: false, toneMapped: false })); s.scale.set(6.6, 2.2, 1); s.position.y = 7.9; s.visible = false; s.renderOrder = 9; s.userData = { c, cor, txt: '' }; return s; }
  escreve(s, txt) {
    s.visible = !!txt; if (!txt || s.userData.txt === txt) return; s.userData.txt = txt; const x = s.userData.c.getContext('2d'); x.clearRect(0, 0, 384, 128); x.fillStyle = '#fffdf4'; x.strokeStyle = s.userData.cor; x.lineWidth = 9; x.beginPath(); x.roundRect(8, 8, 368, 86, 30); x.fill(); x.stroke(); x.beginPath(); x.moveTo(172, 90); x.lineTo(190, 122); x.lineTo(214, 90); x.fill(); x.stroke(); x.fillRect(176, 84, 36, 10); x.fillStyle = '#2a1510'; x.textAlign = 'center'; x.textBaseline = 'middle'; let t = 46; do x.font = `800 ${t}px "Baloo 2", "Trebuchet MS", sans-serif`; while (x.measureText(txt).width > 335 && --t > 18); x.fillText(txt, 192, 54); s.material.map.needsUpdate = true;
  }
  limpaVivos() { for (const o of [...this.vivos.children]) { this.vivos.remove(o); o.traverse(q => { if (q.isSprite) { q.material.map.dispose(); q.material.dispose(); } }); } this.bolas = []; this.meninos = []; }
  solta(x, y, z, n, cores, f = 2, tam = .16, g = 5, dura = .7) { const c = new THREE.Color(); for (let i = 0; i < n; i++) { const p = this.pd[this.pi], a = Math.random() * 6.283, r = Math.random() * f; Object.assign(p, { x, y, z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: f * (.35 + Math.random() * .7), t: dura * (.6 + Math.random() * .6), g, s: tam * (.6 + Math.random() * .8) }); p.d = p.t; c.set(cores[Math.floor(Math.random() * cores.length)]); this.pc.set([c.r, c.g, c.b], this.pi * 3); this.pi = (this.pi + 1) % this.N; } }
  efeito(nome, d) {
    const terra = ['#dd9a62', '#c47a46', '#eec193'];
    if (nome === 'tiro') this.solta(d.x, .1, d.z, 12, terra, 1.6, .2, 3, .6);
    if (nome === 'bate') { this.solta(d.x, .2, d.z, Math.min(16, 4 + d.v), ['#fff8d8', '#ffe07a'], 1.4 + d.v * .16, .08, 6, .4); this.solta(d.x, .06, d.z, 8, terra, 1.4, .2, 2, .6); this.treme = Math.min(.12, d.v * .008); }
    if (nome === 'buraco') this.solta(d.x, .1, d.z, 26, [...terra, '#ffd23f'], 2.6, .15, 6, .8);
    if (nome === 'elimina' || nome === 'poder') this.solta(d.x, .3, d.z, 60, ['#ff3f6e', '#ffd23f', '#2fb8ff', '#46d07a', '#fff'], 4.2, .15, 6, 1.2);
    if (nome === 'tirou') this.solta(d.x, .2, d.z, 24, ['#ffd23f', '#fff3c0', '#46d07a'], 3, .13, 6, .9);
  }
  limpaPoeira() { for (const p of this.pd) p.t = 0; }

  // a, b: duas fotos; k: mistura. Cada foto se desenha sozinha
  desenhaFoto(a, b, k, salto, dt) {
    const m = (p, q) => p + (q - p) * k; if (salto) this.limpaPoeira();
    const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
    a.b.forEach((p, i) => { const o = this.bolas[i], n = b.b[i] || p; if (!o) return; o.visible = !!p[7]; if (!p[7]) return;
      const x = m(p[0], n[0]), z = m(p[1], n[1]), pulo = Math.hypot(n[0] - p[0], n[1] - p[1]) > 2.5; o.position.set(pulo ? p[0] : x, 0, pulo ? p[1] : z); o.userData.b.position.y = o.userData.r + m(p[2], n[2]); q0.set(p[3], p[4], p[5], p[6]); q1.set(n[3], n[4], n[5], n[6]); o.userData.b.quaternion.copy(q0).slerp(q1, k);
      const v = pulo ? 0 : Math.hypot(n[0] - p[0], n[1] - p[1]) * 30, at = o.userData.anel; if (at) { at.visible = p[2] > -.05; at.scale.setScalar(i === a.v ? 1.12 + Math.sin(a.t * 5) * .14 : 1); at.material.opacity = i === a.v ? .95 : .6; }
      if (dt && v > 1.2) { const ra = i < this.def.js.length ? RASTROS[this.def.js[i].rastro] : null; if (Math.random() < Math.min(.9, v * .07)) this.solta(x, .05, z, 1, ['#dd9a62', '#c47a46'], .5, .2, .6, .7); if (ra && Math.random() < .85) this.solta(x, .15, z, ra.length > 2 ? 2 : 1, ra, .7, .17, 1, .9); } });
    a.m.forEach((p, i) => { const o = this.meninos[i], n = b.m[i] || p; if (!o) return; const longe = Math.hypot(n[0] - p[0], n[1] - p[1]) > 4; o.position.set(longe ? p[0] : m(p[0], n[0]), 0, longe ? p[1] : m(p[1], n[1])); o.rotation.y = p[2] + Math.atan2(Math.sin(n[2] - p[2]), Math.cos(n[2] - p[2])) * k; o.userData.pose(p[3], m(p[4], n[4]), salto ? 1 : Math.min(1, dt * 14)); this.escreve(o.userData.balao, p[5]); if (p[5] && p[3] === 'zoa' && !this.calmo) o.userData.balao.material.rotation = Math.sin(p[4] * 22) * .035; });
    const c = a.c, d = b.c || c; for (const o of [this.anel, this.anel2, this.muro, this.foraM]) o.visible = !!c;
    if (c) { const r = m(c[2], d[2]), x = m(c[0], d[0]), z = m(c[1], d[1]); for (const o of [this.anel, this.foraM]) { o.position.x = x; o.position.z = z; o.scale.set(r, r, 1); } this.muro.position.set(x, 1.1, z); this.muro.scale.set(r, 2.2, r); this.muro.material.uniforms.t.value = a.t; const r2 = c[5]; this.anel2.position.x = c[3]; this.anel2.position.z = c[4]; this.anel2.scale.set(r2, r2, 1); }
    const mi = a.mira; this.seta.visible = !!mi; if (mi) { this.seta.position.set(mi[0], 0, mi[1]); this.seta.rotation.y = mi[2]; const f = mi[3], n = 4 + f * 10, cor = f > .75 ? '#ff4a2a' : f > .4 ? '#ffd23f' : '#ffffff'; this.setas.forEach((s, i) => { s.visible = i < n; s.material.opacity = (1 - i / (n + 2)) * .95; s.material.color.set(cor); const e = 1 + f * .5; s.scale.set(e, 1, e); }); }
  }
  camera(alvo, giro, aj, dt, salto) { // aj: { d (metros), r, a (graus) }
    const kf = salto ? 1 : Math.min(1, dt * 5.5); this.foco.lerp(alvo, kf); const d = aj.d / METRO, g = giro + aj.r * Math.PI / 180, a = aj.a * Math.PI / 180;
    const p = this.cam.position; p.set(this.foco.x - Math.sin(g) * Math.cos(a) * d, this.foco.y + Math.sin(a) * d, this.foco.z - Math.cos(g) * Math.cos(a) * d);
    p.x = Math.max(-36, Math.min(36, p.x)); p.z = Math.max(-25, Math.min(52, p.z)); p.y = Math.max(.6, p.y);
    if (this.treme > .001 && !this.calmo) { p.x += (Math.random() - .5) * this.treme; p.y += (Math.random() - .5) * this.treme; this.treme *= .86; }
    const frente = Math.max(0, 1 - aj.a / 65) * Math.min(5, d * .7); this.cam.lookAt(this.foco.x + Math.sin(g) * frente, this.foco.y, this.foco.z + Math.cos(g) * frente);
  }
  render(dt) {
    for (const m of this.meninos) { const p = m.position, c = this.cam.position; m.visible = Math.hypot(p.x - c.x, p.z - c.z, 2.4 - Math.min(5, c.y)) > 3.4; } // ninguém na frente da câmera
    this.t += dt; const f = this.foco; this.sol.target.position.set(f.x, 0, f.z); this.sol.position.set(f.x, 0, f.z).add(this.dirSol);
    this.ceu.position.copy(this.cam.position); this.bandeiras.position.y = Math.sin(this.t * 1.4) * .12; let i = 0;
    for (const p of this.pd) { if (p.t > 0) { p.t -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.02, p.y + p.vy * dt); p.z += p.vz * dt; } this.pp[i * 3] = p.x; this.pp[i * 3 + 1] = p.y; this.pp[i * 3 + 2] = p.z; this.ps[i] = p.t > 0 ? p.s * Math.min(1, p.t / p.d * 1.6) : 0; i++; }
    for (const k in this.pg.attributes) this.pg.attributes[k].needsUpdate = true; this.r.render(this.cena, this.cam);
  }
  paraTela(x, y, z, l, a) { const v = new V3(x, y, z).project(this.cam); return v.z > 1 ? null : { x: (v.x + 1) / 2 * l, y: (1 - v.y) / 2 * a }; }
  noChao(nx, ny) { const v = new V3(nx, ny, .5).unproject(this.cam).sub(this.cam.position).normalize(); if (v.y > -.004) return null; const t = -this.cam.position.y / v.y; return { x: this.cam.position.x + v.x * t, z: this.cam.position.z + v.z * t }; }
  // retratos para a loja e as vagas
  retrato(obj, tam, olha, dist, alto) {
    const r = this.r, alvo = new THREE.WebGLRenderTarget(tam, tam, { samples: 4 }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, .1, 60), l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(-3, 5, 6); s.add(obj, new THREE.HemisphereLight('#fff', '#b98a66', 1.6), l); s.environment = this.env.texture; c.position.set(dist * .22, olha + alto, dist); c.lookAt(0, olha, 0);
    const fundo = new THREE.Color(); r.getClearColor(fundo); const al = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(alvo); r.clear(); r.render(s, c); const px = new Uint8Array(tam * tam * 4); r.readRenderTargetPixels(alvo, 0, 0, tam, tam, px); r.setRenderTarget(null); r.setClearColor(fundo, al); alvo.dispose();
    return tela2(tam, tam, x => { const im = x.createImageData(tam, tam); for (let y = 0; y < tam; y++) im.data.set(px.subarray((tam - 1 - y) * tam * 4, (tam - y) * tam * 4), y * tam * 4); for (let i = 0; i < im.data.length; i += 4) for (let q = 0; q < 3; q++) { const v = im.data[i + q] / 255; im.data[i + q] = 255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055); } x.putImageData(im, 0, 0); }).toDataURL();
  }
}
export { THREE };
