// Regras, física e bots da peteca. Sem tela, sem som: roda igual no navegador e no Node.
// 1 unidade = 20 cm. Direção: ang 0 aponta para +z; dir = (sen, cos).

export const METRO = 0.2; // metros por unidade
export const R = 0.17, R_CAP = 0.21;
const ATRITO = 5.2, ARRASTO = 0.32, G = 49, MUNDO = 34; // terra batida, um pouco fofa
export const V_MIN = 2.2, V_MAX = 21;
export const BURACO = { r: 0.55, fundo: 0.27 };
export const LINHA_Z = 0;
export const TRI = (() => { const c = 9.5, s = 3.7, h = s * Math.sqrt(3) / 2; return [{ x: -s / 2, z: c - h / 3 }, { x: s / 2, z: c - h / 3 }, { x: 0, z: c + 2 * h / 3 }]; })();
export const FRENTE_Z = TRI[0].z - .9; // na frente do triângulo, do lado da linha: é daqui que se joga pela ordem
export const TRI_C = { x: 0, z: 9.5 };
export const BURACOS = [{ x: 0, z: 14 }, { x: 0, z: 7 }, { x: 0, z: 0 }]; // 0 = saída
export const CAMINHO = [1, 2, 1, 0]; // meio, outra ponta, meio, saída
export const NOME_BURACO = ['a saída', 'o do meio', 'a outra ponta'];
export const CAI0 = { x: 0, z: 13, r: 22 };

export const LONGE = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function sorteio(s = 1) { return () => { s = s + 0x6D2B79F5 | 0; let a = Math.imul(s ^ s >>> 15, 1 | s); a = a + Math.imul(a ^ a >>> 7, 61 | a) ^ a; return ((a ^ a >>> 14) >>> 0) / 4294967296; }; }
const normal = rnd => Math.sqrt(-2 * Math.log(1 - rnd() * .9999)) * Math.cos(6.2832 * rnd());

export const vel = f => V_MIN + (V_MAX - V_MIN) * Math.max(0, Math.min(1, f)) ** 1.25;
export const forcaDe = v => Math.max(0, Math.min(1, (v - V_MIN) / (V_MAX - V_MIN))) ** .8;
// até onde vai rolando sozinha: solução exata de dv/dt = -(A + Dv)
export const alcance = v => v <= 0 ? 0 : v / ARRASTO - ATRITO / ARRASTO ** 2 * Math.log(1 + ARRASTO * v / ATRITO);
export function velPara(d) { let a = 0, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; alcance(m) < d ? a = m : b = m; } return a; }
// velocidade de saída para chegar a d ainda com vel v
export const velChegando = (d, v) => velPara(d + alcance(v));

// distância com sinal até o triângulo: negativa dentro
export function distTri(p) {
  let dentro = true, min = Infinity;
  for (let i = 0; i < 3; i++) {
    const a = TRI[i], b = TRI[(i + 1) % 3], ex = b.x - a.x, ez = b.z - a.z, px = p.x - a.x, pz = p.z - a.z;
    if (ex * pz - ez * px < 0) dentro = false;
    const t = Math.max(0, Math.min(1, (px * ex + pz * ez) / (ex * ex + ez * ez)));
    min = Math.min(min, Math.hypot(px - ex * t, pz - ez * t));
  }
  return dentro ? -min : min;
}

export const NIVEIS = {
  facil: { nome: 'Fácil', ang: 5.2, forca: .17, pensa: 1.5, ousa: .55, pesa: 1, cuida: 1, medo: 0 },
  medio: { nome: 'Médio', ang: 2.9, forca: .10, pensa: 1.2, ousa: .75, pesa: 5, cuida: 2, medo: 3 },
  dificil: { nome: 'Difícil', ang: 1.0, forca: .035, pensa: .95, ousa: .95, pesa: 24, cuida: 4, medo: 7 },
};

/* jogadores: [{ nome, bot, nivel, bolsa: ['verde', ...] (petecas comuns), jogadeira: 'verde' }]
   opcoes: { ganhaAcertada: true } */
export class Partida {
  constructor(modo, jogadores, opcoes = {}, semente = 1) {
    this.modo = modo; this.op = { ganhaAcertada: true, ...opcoes }; this.rnd = sorteio(semente);
    this.js = jogadores.map((j, id) => ({ ...j, id, bolsa: [...j.bolsa], ganhas: 0, elim: 0, vivo: true, jogou: false, vida: 0, etapa: 0, poder: false, fora: false, raiva: 0, zoa: 0, perdeu: 0, apostou: 0,
      jeito: .85 + this.rnd() * .3 }));
    // cada pessoa tem a sua bola principal: bolas[id]. As petecas do triângulo vêm depois
    this.bolas = this.js.map(j => this.nova(j.id, modo === 'triangulo' ? R_CAP : R, modo === 'triangulo' ? 1.8 : 1));
    this.eventos = []; this.t = 0; this.rolando = false; this.espera = 0; this.depois = null;
    this.rodada = 1; this.jogadas = 0; this.fila = []; this.vez = null; this.fase = ''; this.ang = 0; this.colocacao = [];
    this.circulo = null; this.proximo = null;
    if (modo === 'triangulo') { this.fase = 'aposta'; this.vez = Math.floor(this.rnd() * this.js.length); this.pensa = 1.2; this.ev('aposta', { j: this.vez }); }
    else if (modo === 'borroca') this.comecaOrdem(this.js.map(j => j.id));
    else {
      const o = this.js.map(j => j.id); for (let i = o.length - 1; i > 0; i--) { const k = Math.floor(this.rnd() * (i + 1)); [o[i], o[k]] = [o[k], o[i]]; }
      this.ordem = o; this.circulo = { ...CAI0 }; this.sorteiaCirculo(); this.fase = 'jogo';
      o.forEach((id, i) => { const b = this.bolas[id]; b.x = (i - (o.length - 1) / 2) * 3; b.z = LINHA_Z - .5; b.mostra = true; });
      this.ev('ordem', { ordem: [...o], sorteio: true }); this.comecaVez(o[0]);
    }
  }
  nova(dono, r, m) { return { dono, r, m, x: 0, z: 0, y: 0, vx: 0, vz: 0, solida: false, mostra: false, tipo: null }; }
  ev(t, d = {}) { this.eventos.push({ t, ...d }); }
  get j() { return this.js[this.vez]; }
  get bola() { return this.bolas[this.vez]; }
  get vivos() { return this.js.filter(j => j.vivo); }
  get esperaTiro() { return !this.rolando && !this.depois && (this.fase === 'ordem' || this.fase === 'jogo'); }

  // ---------- aposta do triângulo ----------
  escolhe(n) {
    if (this.fase !== 'aposta' || this.depois) return;
    n = Math.max(1, Math.min(5, Math.floor(n) || 1));
    const menor = this.js.reduce((a, b) => b.bolsa.length < a.bolsa.length ? b : a);
    const vale = Math.min(n, menor.bolsa.length);
    this.aposta = vale;
    const tipos = [];
    for (const j of this.js) { j.apostou = vale; for (let i = 0; i < vale; i++) tipos.push(j.bolsa.splice(Math.floor(this.rnd() * j.bolsa.length), 1)[0]); }
    const total = tipos.length, lugares = this.arruma(total);
    tipos.forEach((tipo, i) => { const b = this.nova(-1, R, 1); Object.assign(b, lugares[i], { tipo, solida: true, mostra: true }); this.bolas.push(b); });
    this.ev('apostou', { j: this.vez, n, vale, quem: vale < n ? menor.id : null });
    this.depoisDe(2, () => this.comecaOrdem(this.js.map(j => j.id)));
  }
  arruma(total) { // espalha dentro do triângulo, sem encostar
    let folga = .62;
    for (;;) {
      const l = [];
      for (let k = 0; k < 900 && l.length < total; k++) {
        const p = { x: (this.rnd() - .5) * 3.6, z: TRI_C.z - 1.2 + this.rnd() * 3.3 };
        if (distTri(p) < -(R + .1) && l.every(q => LONGE(p, q) > folga)) l.push(p);
      }
      if (l.length === total) return l;
      folga *= .92;
    }
  }

  // ---------- quem começa: mais perto da linha ou do buraco ----------
  comecaOrdem(ids) {
    this.fase = 'ordem'; this.grupos = [ids]; this.res = []; this.ordem = []; this.desempate = false; this.grupoVez();
  }
  grupoVez() {
    while (this.grupos.length && this.grupos[0].length === 1) this.ordem.push(this.grupos.shift()[0]);
    if (!this.grupos.length) return this.fechaOrdem();
    this.res = []; this.fila = [...this.grupos[0]]; this.proximoOrdem();
  }
  proximoOrdem() {
    if (!this.fila.length) return this.julgaOrdem();
    const id = this.fila.shift(), b = this.bolas[id];
    this.vez = id; Object.assign(b, { x: 0, vx: 0, vz: 0, y: 0, z: this.modo === 'triangulo' ? FRENTE_Z : BURACOS[2].z + BURACO.r + .4, solida: false, mostra: true });
    this.ang = this.modo === 'triangulo' ? Math.PI : 0;
    this.pensa = null; this.ev('vezOrdem', { j: id, desempate: this.desempate });
  }
  julgaOrdem() {
    const g = this.grupos.shift(), passo = this.modo === 'triangulo' ? .03 : .05;
    // chave: menor é melhor. Antes da linha tem prioridade; dentro do buraco é o primeiro
    const chave = r => this.modo === 'triangulo' ? (r.passou ? 1000 : 0) + r.d : r.dentro ? -1 : r.d;
    const l = this.res.sort((a, b) => chave(a) - chave(b)), novos = [];
    for (const r of l) { const u = novos.at(-1); u && Math.abs(chave(u[0]) - chave(r)) < passo ? u.push(r) : novos.push([r]); }
    this.grupos.unshift(...novos.map(n => n.map(r => r.id)));
    this.desempate = novos.some(n => n.length > 1);
    if (this.desempate) this.ev('empate', { js: novos.find(n => n.length > 1).map(r => r.id) });
    void g; this.depoisDe(this.desempate ? 1.8 : .6, () => this.grupoVez());
  }
  fechaOrdem() {
    this.ev('ordem', { ordem: [...this.ordem] });
    this.depoisDe(2.2, () => {
      this.fase = 'jogo'; this.rodada = 1;
      for (const id of this.ordem) { const b = this.bolas[id]; b.mostra = false; b.solida = false; }
      if (this.modo === 'borroca') { this.js[this.ordem[0]].vida = 1; this.ev('vida', { j: this.ordem[0], inicio: true }); }
      this.comecaVez(this.ordem[0]);
    });
  }

  // ---------- vez ----------
  comecaVez(id) {
    this.vez = id; const j = this.js[id], b = this.bolas[id];
    if (!j.jogou || b.volta) { // ainda não entrou no jogo, ou voltou para a linha
      if (this.modo === 'triangulo') this.poe(b, 0, LINHA_Z - .5);
      else if (this.modo === 'borroca') { b.x = BURACOS[0].x; b.z = BURACOS[0].z; }
      b.volta = false;
    } else if (this.modo === 'borroca' && !j.poder) { // empurraram para dentro do alvo: não vale, sai para a beira
      const h = BURACOS[CAMINHO[j.etapa]];
      if (LONGE(b, h) < BURACO.r) this.poe(b, h.x + 1.5, h.z);
    }
    b.mostra = true; b.solida = j.jogou || this.modo === 'triangulo'; b.y = this.altura(b);
    this.ang = this.miraInicial(); this.pensa = null;
    if (this.modo === 'cai') j.chance = LONGE(b, this.circulo) > this.circulo.r;
    this.ev('vez', { j: id, chance: !!j.chance });
  }
  poe(b, x, z) { // põe em um lugar livre, de lado se já houver bola
    for (let i = 0; i < 40; i++) { const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .5; if (this.bolas.every(o => o === b || !o.solida || Math.hypot(o.x - x - s, o.z - z) > o.r + b.r + .06)) { x += s; break; } }
    Object.assign(b, { x, z, vx: 0, vz: 0 });
  }
  alvoNatural() {
    const b = this.bola, j = this.j;
    if (this.fase === 'ordem') return this.modo === 'triangulo' ? { x: b.x, z: LINHA_Z } : BURACOS[0];
    if (this.modo === 'triangulo') { const l = this.bolas.filter(o => o.dono < 0 && o.solida); return l.length ? l.reduce((a, o) => LONGE(o, b) < LONGE(a, b) ? o : a) : TRI_C; }
    if (this.modo === 'borroca' && !j.poder) return BURACOS[CAMINHO[j.etapa]];
    if (this.modo === 'cai' && j.chance) return this.circulo;
    const l = this.rivais(); return l.length ? l.reduce((a, o) => LONGE(o, b) < LONGE(a, b) ? o : a) : this.modo === 'cai' ? this.circulo : BURACOS[1];
  }
  rivais() { return this.js.filter(o => o.vivo && o.jogou && o.id !== this.vez).map(o => this.bolas[o.id]); }
  miraInicial() { const a = this.alvoNatural(), b = this.bola; return Math.atan2(a.x - b.x, a.z - b.z); }

  atira(ang, forca) {
    if (!this.esperaTiro) return false;
    const b = this.bola, j = this.j;
    // o chão de terra nunca é igual: um desviozinho em toda jogada
    ang += normal(this.rnd) * .0055; const v = vel(forca) * (1 + normal(this.rnd) * .012);
    const dx = Math.sin(ang), dz = Math.cos(ang);
    if (this.modo === 'borroca' && this.fase === 'jogo') { // de dentro do buraco, sai pela beira
      const h = BURACOS.find(h => LONGE(h, b) < BURACO.r);
      if (h) { b.x = h.x + dx * (BURACO.r + b.r + .04); b.z = h.z + dz * (BURACO.r + b.r + .04); }
    }
    b.vx = dx * v; b.vz = dz * v; b.solida = this.fase === 'jogo'; b.mostra = true;
    this.toques = new Set(); this.rolando = true; this.trolou = 0; this.antesFora = j.chance; this.jogadas++;
    this.ev('atirou', { j: this.vez, v, x: b.x, z: b.z });
    if (this.fase === 'jogo') j.jogou = true;
    return true;
  }

  // ---------- física ----------
  altura(b) { if (this.modo !== 'borroca') return 0; for (const h of BURACOS) { const d = LONGE(h, b); if (d < BURACO.r) return -BURACO.fundo * (1 - (d / BURACO.r) ** 2); } return 0; }
  fisica(dt) {
    const l = this.bolas; let anda = false;
    for (const b of l) {
      if (!b.vx && !b.vz) continue;
      const v = Math.hypot(b.vx, b.vz); let ax = 0, az = 0, h = null;
      if (this.modo === 'borroca') { h = BURACOS.find(h => LONGE(h, b) < BURACO.r); if (h) { const k = 2 * BURACO.fundo * G / BURACO.r ** 2 * .7; ax = (h.x - b.x) * k; az = (h.z - b.z) * k; } }
      const freia = (ATRITO * (h ? 1.9 : 1) + ARRASTO * v) * dt, nv = Math.max(0, v - freia);
      b.vx = b.vx / v * nv + ax * dt; b.vz = b.vz / v * nv + az * dt;
      b.x += b.vx * dt; b.z += b.vz * dt;
      if (h && Math.hypot(b.vx, b.vz) < .8 && LONGE(h, b) < .2) { b.vx = b.vz = 0; }
      if (!h && nv < .03) b.vx = b.vz = 0;
      if (Math.abs(b.x) > MUNDO) { b.x = Math.sign(b.x) * MUNDO; b.vx *= -.5; this.ev('parede', { x: b.x, z: b.z }); }
      if (b.z > MUNDO + 13 || b.z < 13 - MUNDO) { b.z = Math.max(13 - MUNDO, Math.min(MUNDO + 13, b.z)); b.vz *= -.5; this.ev('parede', { x: b.x, z: b.z }); }
      if (b.vx || b.vz) anda = true;
    }
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k]; if (!a.solida || !b.solida) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6, soma = a.r + b.r; if (d >= soma) continue;
      const nx = dx / d, nz = dz / d, sobra = soma - d, mt = a.m + b.m;
      a.x -= nx * sobra * b.m / mt; a.z -= nz * sobra * b.m / mt; b.x += nx * sobra * a.m / mt; b.z += nz * sobra * a.m / mt;
      const vr = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (i === this.vez || k === this.vez) this.toques.add(i === this.vez ? k : i);
      if (vr <= 0) continue;
      const imp = 1.9 * vr / (1 / a.m + 1 / b.m);
      a.vx -= imp / a.m * nx; a.vz -= imp / a.m * nz; b.vx += imp / b.m * nx; b.vz += imp / b.m * nz; anda = true;
      if (vr > .25) this.ev('bateu', { x: a.x + nx * a.r, z: a.z + nz * a.r, v: vr, a: i, b: k });
    }
    for (const b of l) b.y = this.altura(b);
    return anda;
  }

  depoisDe(s, f) { this.espera = s; this.depois = f; }
  passo(dt) { // chamar com passos curtos (1/120)
    this.t += dt;
    for (const j of this.js) if (j.raiva > 0) j.raiva = Math.max(0, j.raiva - dt);
    if (this.fase === 'fim') return;
    if (this.rolando) {
      this.trolou += dt;
      if (!this.fisica(dt) || this.trolou > 14) { for (const b of this.bolas) b.vx = b.vz = 0; this.rolando = false; this.julga(); }
    } else if (this.depois) { if ((this.espera -= dt) <= 0) { const f = this.depois; this.depois = null; f(); } }
    else if (this.j?.bot) this.botPensa(dt);
  }

  // ---------- o que aconteceu na jogada ----------
  julga() {
    const j = this.j, b = this.bola;
    if (this.fase === 'ordem') {
      if (this.modo === 'triangulo') { const d = Math.abs(b.z - LINHA_Z); this.res.push({ id: j.id, d, passou: b.z < LINHA_Z }); this.ev('mediu', { j: j.id, d, passou: b.z < LINHA_Z }); }
      else { const d = LONGE(b, BURACOS[0]), dentro = d < BURACO.r; this.res.push({ id: j.id, d, dentro }); this.ev('mediu', { j: j.id, d, dentro }); }
      return this.depoisDe(1.5, () => this.proximoOrdem());
    }
    this['julga_' + this.modo](j, b);
  }
  julga_triangulo(j, b) {
    let n = 0;
    for (const o of this.bolas) if (o.dono < 0 && o.solida && distTri(o) > o.r) { o.solida = false; o.saiu = j.id; n++; j.bolsa.push(o.tipo); }
    j.ganhas += n;
    for (const o of this.js) if (o.id !== j.id && this.bolas[o.id].solida && distTri(this.bolas[o.id]) < 0) { const c = this.bolas[o.id]; c.volta = true; c.solida = false; c.mostra = false; this.ev('empurrado', { j: o.id }); }
    const preso = distTri(b) < 0, resta = this.bolas.filter(o => o.dono < 0 && o.solida).length;
    if (n) this.ev('tirou', { j: j.id, n, resta });
    if (preso) { // o capitão parou dentro: sai do jogo na hora, mas fica com o que já tirou
      j.vivo = false; b.solida = false; this.colocacao.unshift(j.id); this.ev('preso', { j: j.id });
      if (this.vivos.length === 1) { // sobrou um: leva o que ficou no triângulo
        const u = this.vivos[0]; let m = 0; for (const o of this.bolas) if (o.dono < 0 && o.solida) { o.solida = false; u.bolsa.push(o.tipo); u.ganhas++; m++; }
        return this.depoisDe(1.9, () => { if (m) this.ev('levouResto', { j: u.id, n: m }); this.acaba(); });
      }
    }
    if (!resta) return this.depoisDe(1.4, () => this.acaba());
    if (!n && !preso) this.ev('errou', { j: j.id });
    this.depoisDe(n || preso ? 1.7 : 1, () => {
      for (const o of this.bolas) if (o.dono < 0 && !o.solida) o.mostra = false;
      if (preso) b.mostra = false;
      n && !preso ? this.comecaVez(j.id) : this.passa();
    });
  }
  acertados() { return [...this.toques].filter(i => i < this.js.length && this.js[i].vivo && this.js[i].jogou); }
  elimina(quem, por) { // por: quem tirou, ou null se foi o círculo
    const q = this.js[quem], p = por == null ? null : this.js[por]; q.vivo = false; this.colocacao.unshift(quem);
    let tipo = null;
    if (p) {
      p.elim++; p.ganhas++;
      tipo = q.jogadeira;
      if (!this.op.ganhaAcertada) { const outras = q.bolsa.filter((_, i) => i !== q.bolsa.indexOf(q.jogadeira)); if (outras.length) tipo = outras[Math.floor(this.rnd() * outras.length)]; }
      const i = q.bolsa.indexOf(tipo); if (i >= 0) q.bolsa.splice(i, 1); p.bolsa.push(tipo); q.perdeu++;
    }
    this.ev('eliminou', { j: por, quem, tipo });
  }
  some(ids) { for (const i of ids) { this.bolas[i].solida = false; this.bolas[i].mostra = false; } }
  julga_borroca(j, b) {
    const hit = this.acertados();
    if (j.poder) {
      for (const i of hit) this.elimina(i, j.id);
      if (this.vivos.length === 1) return this.depoisDe(1.6, () => this.acaba());
      if (!hit.length) this.ev('errou', { j: j.id });
      return this.depoisDe(hit.length ? 1.7 : 1, () => { this.some(hit); hit.length ? this.comecaVez(j.id) : this.passa(); });
    }
    const alvo = BURACOS[CAMINHO[j.etapa]], caiu = LONGE(b, alvo) < BURACO.r; let deNovo = caiu;
    const tinha = j.vida;
    if (hit.length) { j.vida = 1; this.ev('vida', { j: j.id, quem: hit[0] }); }
    if (caiu) {
      j.etapa++; b.x = alvo.x; b.z = alvo.z; b.y = -BURACO.fundo;
      if (j.etapa >= CAMINHO.length) { j.poder = true; j.vida = 0; this.ev('poder', { j: j.id }); }
      else this.ev('buraco', { j: j.id, etapa: j.etapa });
    } else if (j.vida) { deNovo = true; if (!(tinha && hit.length)) j.vida = 0; this.ev('usouVida', { j: j.id }); }
    else this.ev('errou', { j: j.id });
    this.depoisDe(deNovo ? 1.3 : 1, () => deNovo ? this.comecaVez(j.id) : this.passa());
  }
  julga_cai(j, b) {
    const hit = this.acertados(), fora = LONGE(b, this.circulo) > this.circulo.r;
    for (const i of hit) this.elimina(i, j.id);
    if (this.vivos.length === 1) return this.depoisDe(1.6, () => this.acaba());
    if (!hit.length) {
      if (fora && this.antesFora) { this.elimina(j.id, null); hit.push(j.id); }
      else this.ev(fora ? 'foraDoCirculo' : 'errou', { j: j.id });
    }
    if (this.vivos.length === 1) return this.depoisDe(1.6, () => this.acaba());
    this.depoisDe(hit.length ? 1.7 : 1, () => { this.some(hit); hit.length && j.vivo ? this.comecaVez(j.id) : this.passa(); });
  }
  passa() {
    const n = this.ordem.length; let i = this.ordem.indexOf(this.vez), virou = false;
    do { i++; if (i >= n) { i = 0; virou = true; } } while (!this.js[this.ordem[i]].vivo);
    if (virou) {
      this.rodada++;
      if (this.modo === 'cai') { this.circulo = this.proximo; this.sorteiaCirculo(); this.ev('fechou', { r: this.circulo.r }); return this.depoisDe(1.7, () => this.comecaVez(this.ordem[i])); }
    }
    this.comecaVez(this.ordem[i]);
  }
  sorteiaCirculo() {
    const c = this.circulo, r = Math.max(1.3, c.r * .76), a = this.rnd() * 6.2832, d = (c.r - r) * Math.sqrt(this.rnd()) * .8;
    this.proximo = { x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d, r };
  }
  acaba() {
    this.fase = 'fim';
    if (this.modo === 'triangulo') { const l = this.vivos.sort((a, b) => b.ganhas - a.ganhas); this.colocacao = [...l.map(j => j.id), ...this.colocacao]; this.vencedores = l.filter(j => j.ganhas === l[0].ganhas).map(j => j.id); }
    else { this.vencedores = [this.vivos[0].id]; this.colocacao.unshift(this.vivos[0].id); }
    this.ev('fim', { vencedores: this.vencedores });
  }

  // ---------- bots: só escolhem direção e força, como a pessoa ----------
  botPensa(dt) {
    const j = this.j, n = NIVEIS[j.nivel] || NIVEIS.medio;
    if (this.fase === 'aposta') { if ((this.pensa -= dt) <= 0) this.escolhe(1 + Math.floor(this.rnd() * 3)); return; }
    if (this.pensa == null) {
      const m = this.botMira(n), erro = (j.raiva > 0 ? 1.6 : 1) * j.jeito;
      this.pensa = this.demora = n.pensa * (.8 + this.rnd() * .6);
      this.plano = { de: this.ang + (this.rnd() - .5) * .5, ang: m.ang, v: m.v, busca: m.busca, ea: normal(this.rnd) * n.ang * Math.PI / 180 * erro, ev: normal(this.rnd) * n.forca * erro, raiva: j.raiva > 0 };
    }
    if (j.raiva > 0 && !this.plano.raiva) { this.plano.raiva = true; this.plano.ea *= 1.6; this.plano.ev *= 1.6; }
    if (this.plano.busca && !this.plano.busca(this.plano)) this.plano.busca = null;
    this.pensa -= dt;
    const k = Math.min(1, (1 - this.pensa / this.demora) * 1.5), s = k * k * (3 - 2 * k), p = this.plano, fim = p.ang + p.ea;
    this.ang = p.de + Math.atan2(Math.sin(fim - p.de), Math.cos(fim - p.de)) * s;
    this.carga = Math.max(0, 1 - this.pensa / (this.demora * .35)) * forcaDe(p.v);
    if (this.pensa <= 0) { this.carga = 0; this.atira(fim, forcaDe(p.v * (1 + p.ev))); }
  }
  livre(de, ate, r = R) { // nada no meio do caminho?
    const dx = ate.x - de.x, dz = ate.z - de.z, d = Math.hypot(dx, dz) || 1;
    return !this.bolas.some(o => { if (!o.solida || o === de || o === ate) return false; const t = ((o.x - de.x) * dx + (o.z - de.z) * dz) / d; return t > 0 && t < d && Math.abs((o.x - de.x) * dz - (o.z - de.z) * dx) / d < o.r + r; });
  }
  // imagina a jogada: quantas petecas saem e se o capitão para dentro. Os bots pensam nisso, como a pessoa pensa
  imagina(ang, v) {
    const real = [this.bolas, this.eventos, this.toques], b0 = this.vez; this.bolas = real[0].map(b => ({ ...b })); this.eventos = []; this.toques = new Set();
    const b = this.bolas[b0]; b.vx = Math.sin(ang) * v; b.vz = Math.cos(ang) * v; b.solida = true; let k = 0; while (this.fisica(1 / 60) && k++ < 500);
    const r = { n: this.bolas.filter(o => o.dono < 0 && o.solida && distTri(o) > o.r).length, folga: distTri(b) }; [this.bolas, this.eventos, this.toques] = real; return r;
  }
  botMira(n) {
    const b = this.bola, j = this.j, para = p => Math.atan2(p.x - b.x, p.z - b.z);
    if (this.fase === 'ordem') {
      if (this.modo === 'triangulo') return { ang: Math.PI, v: velPara(b.z - LINHA_Z - .35) };
      return { ang: 0, v: velPara(LONGE(b, BURACOS[0]) + .15) };
    }
    if (this.modo === 'triangulo') {
      let m = null, nota = -Infinity;
      for (const o of this.bolas) if (o.dono < 0 && o.solida) {
        const a = para(o), d = LONGE(o, b); let sai = 0; while (sai < 5 && distTri({ x: o.x + Math.sin(a) * sai, z: o.z + Math.cos(a) * sai }) <= R) sai += .15;
        const s = -sai * 1.1 - d * .15 - (this.livre(b, o, R_CAP) ? 0 : 3) + this.rnd() * (1.5 - n.ousa); if (s > nota) { nota = s; m = { o, a, d, sai }; }
      }
      const plano = { ang: m.a, v: Math.min(V_MAX, velChegando(m.d, velPara(m.sai + 1.2) / 1.05) + 1.5) }; let nm = -Infinity, i = 0;
      plano.busca = alvo => { // uma ideia por passo, para não engasgar o celular
        const l = this.bolas.filter(o => o.dono < 0 && o.solida), o = l[Math.floor(this.rnd() * l.length)], p = i ? { ang: para(o) + (this.rnd() - .5) * .3 / Math.max(1, LONGE(o, b)), v: 9 + this.rnd() * (V_MAX - 9) } : { ang: plano.ang0, v: plano.v0 }; let s = 0;
        for (let k = 0; k < n.cuida; k++) { const e = k ? n.ang * Math.PI / 180 : 0, r = this.imagina(p.ang + normal(this.rnd) * e, p.v * (1 + (k ? normal(this.rnd) * n.forca : 0))); s += (Math.min(r.n, 4) * 1.6 + (r.folga < 0 ? -n.medo : r.n ? 1 : 0)) / n.cuida; }
        if (s > nm) { nm = s; alvo.ang = p.ang; alvo.v = p.v; } return ++i < n.pesa;
      };
      plano.ang0 = plano.ang; plano.v0 = plano.v; return plano;
    }
    if (this.modo === 'borroca' && !j.poder) {
      const h = BURACOS[CAMINHO[j.etapa]], d = LONGE(b, h), dentro = BURACOS.some(q => LONGE(q, b) < BURACO.r) ? BURACO.r + R : 0;
      const perto = this.rivais().filter(o => LONGE(o, b) < 3.2 && LONGE(o, b) < d).sort((x, y) => LONGE(x, b) - LONGE(y, b))[0];
      if (perto && !j.vida && !this.mirouPerto && this.rnd() < n.ousa * .5) { this.mirouPerto = true; return { ang: para(perto), v: velChegando(LONGE(perto, b), 2) }; }
      this.mirouPerto = false;
      return { ang: para(h), v: velPara(Math.max(.3, d - dentro) + .55) };
    }
    const c = this.circulo, l = this.rivais().sort((x, y) => LONGE(x, b) - LONGE(y, b)), alvo = l.find(o => this.livre(b, o)) || l[0];
    if (this.modo === 'cai') {
      const p = this.proximo;
      // lugar dentro do próximo círculo, o mais longe possível dos outros (quem é bom escolhe melhor)
      const esconde = () => { let m = null, nm = -1; for (let i = 0; i < 2 + n.ousa * 8; i++) { const a = this.rnd() * 6.28, f = Math.sqrt(this.rnd()) * .85, q = { x: p.x + Math.sin(a) * p.r * f, z: p.z + Math.cos(a) * p.r * f }; const nq = Math.min(30, ...l.map(o => LONGE(o, q))) - Math.max(0, LONGE(q, b) - 19) * 3 + this.rnd(); if (nq > nm || !m) { nm = nq; m = q; } } return m; };
      if (!j.jogou && (!l.length || LONGE(alvo, b) > 6 + n.ousa * 3)) { const q = esconde(); return { ang: para(q), v: velPara(LONGE(q, b)) }; }
      const da = alvo ? LONGE(alvo, b) : 99, alvoOk = alvo && (!j.chance || LONGE(alvo, c) < c.r + 1);
      const seguro = LONGE(b, p) < p.r;
      if (!alvoOk || (da > 5 + n.ousa * 6 && (!seguro || this.rnd() < .5)) || (j.chance && da > 9)) { const q = esconde(); return { ang: para(q), v: velPara(LONGE(q, b)) }; }
    }
    if (!alvo) { // ninguém entrou no jogo ainda: se esconde longe, de lado
      const q = { x: (this.rnd() < .5 ? -1 : 1) * (9 + this.rnd() * 4), z: 10 + this.rnd() * 6 }; return { ang: para(q), v: velPara(LONGE(q, b)) };
    }
    const d = LONGE(alvo, b);
    // longe demais para acertar: quem é bom chega perto sem se entregar ou bate forte e passa direto
    return { ang: para(alvo), v: velChegando(d, d < 7 ? 5.5 : 4) };
  }

  // zoar: quem está de fora irrita o bot que está mirando
  zoar(id, liga, dt = 0) {
    const j = this.js[id]; if (!liga || (id === this.vez && (this.rolando || this.carga))) { j.zoa = 0; return; }
    if (!j.zoa) this.ev('zoou', { j: id });
    j.zoa += dt; j.provoca = (j.provoca ?? 0) - dt;
    if (j.provoca <= 0) {
      j.provoca = 1; let n = 0;
      for (const o of [...this.js].sort(a => a.id === this.vez ? -1 : 1)) if (o.bot && o.vivo && o.id !== id && n < 2) { if (!(o.raiva > 0)) this.ev('raiva', { j: o.id }); o.raiva = 2.4; n++; }
    }
  }
}
