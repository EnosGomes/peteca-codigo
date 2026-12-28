// Junta tudo: laço do jogo, telas, avisos e salvamento.
import { Partida, NIVEIS, METRO, BURACOS, BURACO, CAMINHO, NOME_BURACO, TRI_C, sorteio } from './regras.js';
import { Mundo, CORES_J, fazBola, fazMenino, THREE } from './mundo.js';
import * as Som from './som.js';
import * as Cofre from './cofre.js';
import * as Save from './save.js';
import * as Rep from './replay.js';
import * as Ctl from './controles.js';
const $ = i => document.getElementById(i), $$ = s => [...document.querySelectorAll(s)], { C } = Ctl;
const novo = (tag, texto = '', cls = '') => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (cls) e.className = cls; return e; };
const botao = (texto, faz, cls = '') => { const b = novo('button', texto, cls); b.type = 'button'; b.onclick = faz; return b; };
const le = (k, senao) => { try { return localStorage.getItem('peteca-' + k) ?? senao; } catch { return senao; } }, poe = (k, v) => { try { localStorage.setItem('peteca-' + k, v); } catch {} };
const leJ = k => { try { return JSON.parse(le(k, 'null')); } catch { return null; } };
const pl = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`, movel = Ctl.ehMovel(), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = ms => new Promise(ok => setTimeout(ok, ms)), respira = () => new Promise(ok => { const t = setTimeout(ok, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); ok(); }, 0)); });

// ---------- carregamento ----------
const DICAS = ['Capitão que para dentro do triângulo sai do jogo. Bata para atravessar!', 'Na ordem, parar antes da linha vale mais do que passar.', 'Segure Shift para mirar bem devagar.', 'Na Borroca, chegar devagar ajuda a peteca a cair no buraco.', 'Zoe um bot na hora da mira: com raiva, ele erra mais.', 'No Cai, o círculo branco mostra onde o vermelho vai fechar.', 'Com o poder da Borroca, um acerto tira o outro do jogo.', 'Acertar de lado joga a peteca para o outro lado.'];
if (movel) DICAS.splice(2, 1);
let cheio = 0;
function carga(p, dica) { cheio = Math.max(cheio, p); $('cgBarra').style.transform = `scaleX(${cheio})`; $('cgAnda').style.transform = `translateX(${cheio * 100}%)`; if (dica) $('cgDica').textContent = dica; }
async function carregando(texto, etapas, minimo) {
  const t0 = performance.now(); cheio = 0; carga(0, DICAS[Math.floor(Math.random() * DICAS.length)]); $('cgTexto').textContent = texto; $('cgErro').hidden = true; $('carregando').hidden = false;
  try { for (const [i, faz] of etapas.entries()) { await respira(); await faz(); carga((i + 1) / (etapas.length + 1)); } await espera(Math.max(0, minimo - (performance.now() - t0))); carga(1); await espera(320); $('carregando').hidden = true; return true; }
  catch (e) { console.error(e); $('cgTexto').textContent = 'O jogo não abriu. Confira a internet e tente de novo.'; $('cgErro').hidden = false; return false; }
}

// ---------- estado ----------
const mundo = new Mundo($('tela'), movel); mundo.calmo = calmo;
let P = null, demo = null, pausado = false, meninos = [], quadro = null, giroCam = 0, girando = null, carga0 = null, forca = 0, relogio = 0, pedeReplay = null, tiroDe = null, semSalto = false, derrotas = 0, inicioP = 0, batidas = 0, ultimaPessoa = 0, cam3 = null;
const op = { replay: le('replay') !== 'nao', zoaBots: le('zoaBots') !== 'nao', ajuda: !movel && le('ajuda') !== 'nao' };
const BOLSOS = [5, 10, 15, 20], conf = { modo: 'triangulo', nivel: 'medio', premio: true, bolso: 10, lugares: ['eu', 'bot', 'bot', 'vazio'] };
{ const g = leJ('ajustes'); if (g) { if (['triangulo', 'borroca', 'cai'].includes(g.modo)) conf.modo = g.modo; if (NIVEIS[g.nivel]) conf.nivel = g.nivel; if (typeof g.premio === 'boolean') conf.premio = g.premio; if (BOLSOS.includes(g.bolso)) conf.bolso = g.bolso; if (Array.isArray(g.lugares) && g.lugares.length === 4) conf.lugares = ['eu', ...g.lugares.slice(1).map(l => ['bot', 'visita', 'vazio', 'vaga1', 'vaga2', 'vaga3'].includes(l) ? l : 'bot')]; } }
const guardaConf = () => poe('ajustes', JSON.stringify(conf));
let S = null; // personagem aberto
const aviso = t => { const m = { salvo: 'Salvo', naoSalva: 'Este navegador não está salvando. Copie o código do personagem antes de fechar.', outraAba: 'Este personagem está aberto em outra aba.' }[t] || t; $('salvo').textContent = m; $('salvo').classList.add('sim'); clearTimeout(aviso.t); aviso.t = setTimeout(() => $('salvo').classList.remove('sim'), t === 'salvo' ? 1000 : 4500); };
function usaVaga(v) { S?.fecha(); S = Save.abreSave(v, aviso); if (S) { poe('vaga', v); if (S.estado === 'recuperada') aviso('Recuperamos o personagem de um momento antes.'); } return S; }
const ligada = () => !!P && !demo;

// ---------- foto: tudo que o desenho precisa ----------
const giros = []; // rotação de cada bola
const eixo = new THREE.Vector3(), qg = new THREE.Quaternion();
function rola(p) { p.bolas.forEach((b, i) => { const g = giros[i] ||= { q: new THREE.Quaternion().random(), x: b.x, z: b.z }, dx = b.x - g.x, dz = b.z - g.z, d = Math.hypot(dx, dz); if (d > 1e-5 && d < 1.5) g.q.premultiply(qg.setFromAxisAngle(eixo.set(dz / d, 0, -dx / d), d / b.r)); g.x = b.x; g.z = b.z; }); }
function foto() {
  const p = P, c = p.circulo, j = p.js[p.vez], mostraMira = p.esperaTiro && !pausado;
  return { t: relogio, v: p.vez ?? -1, b: p.bolas.map((b, i) => { const q = giros[i]?.q || qg.identity(); return [b.x, b.z, b.y, q.x, q.y, q.z, q.w, b.mostra ? 1 : 0]; }),
    c: c && [cAnim.x, cAnim.z, cAnim.r, p.proximo.x, p.proximo.z, p.proximo.r], m: meninos.map(m => [m.x, m.z, m.ang, m.pose, m.t, m.fala]),
    mira: mostraMira && (j.bot ? p.carga > 0 : true) ? [p.bola.x, p.bola.z, p.ang, j.bot ? p.carga : forca] : 0 };
}
const cAnim = { x: 0, z: 0, r: 1 };
const cenaDe = p => ({ modo: p.modo, js: p.js.map(j => ({ nome: j.nome, visual: j.visual, cor: j.cor, rastro: j.rastro })), bolas: p.bolas.map((b, i) => i < p.js.length ? (p.modo === 'triangulo' ? 'cap:' + j_cap(p.js[i]) : p.js[i].jogadeira) : b.tipo) });
const j_cap = j => j.capitao;
function monta(p) { mundo.monta(cenaDe(p)); giros.length = 0; rola(p); if (p.circulo) Object.assign(cAnim, p.circulo); }

// ---------- as crianças ----------
const FRASES = ['Lero lero lero!', 'E não me pegaaa!', 'Nhe nhe nhe nhe!', 'Lerooo lero!', 'Olha a mão tremeeendo!', 'Vai errar, vai errar!', 'Cadê a peteeeca?', 'Errou, errou!'];
const banco = (p, i) => { if (p.modo === 'cai') { const c = cAnim, r = Math.max(6, Math.min(c.r + 2.4, 21)), a = [1.2, -1.2, 2.1, -2.1][i]; return { x: Math.max(-27, Math.min(27, c.x + Math.sin(a) * r)), z: c.z + Math.cos(a) * r }; } return [{ x: -7.8, z: 4 }, { x: 7.8, z: 5.6 }, { x: -7.8, z: 10.4 }, { x: 7.8, z: 12.4 }][i]; };
function iniciaMeninos(p) { meninos = p.js.map((j, i) => ({ ...banco(p, i), ang: 0, pose: 'pe', t: i * 1.7, fala: '', reage: null })); }
function vidaMeninos(p, dt) {
  const foco = p.bola || TRI_C;
  p.js.forEach((j, i) => {
    const m = meninos[i], joga = i === p.vez && p.fase !== 'aposta' && p.fase !== 'fim' && j.vivo && !p.depois; m.t += dt; let alvo = banco(p, i), pose = 'pe', olha;
    if (joga) { const b = p.rolando && tiroDe ? tiroDe : p.bola, a = p.rolando && tiroDe ? tiroDe.ang : p.ang; alvo = { x: b.x + Math.cos(a) * 1.75 - Math.sin(a) * .35, z: b.z - Math.sin(a) * 1.75 - Math.cos(a) * .35 }; olha = a; pose = p.rolando && p.trolou < .3 ? 'atira' : 'agacha'; }
    else { for (const b of p.bolas) if (b.mostra && Math.hypot(b.x - alvo.x, b.z - alvo.z) < 2.2) alvo = { x: alvo.x + (alvo.x < b.x ? -3 : 3), z: alvo.z }; olha = Math.atan2(foco.x - m.x, foco.z - m.z); }
    if (j.zoa > 0 && !demo) olha = giroCam + Math.PI; // a careta é para quem está vendo
    const dx = alvo.x - m.x, dz = alvo.z - m.z, d = Math.hypot(dx, dz), v = joga ? 13 + d * 4 : 7;
    if (d > .12) { const q = Math.min(1, v * dt / d); m.x += dx * q; m.z += dz * q; if (d > .6) { pose = 'anda'; olha = Math.atan2(dx, dz); } }
    m.ang += Math.atan2(Math.sin(olha - m.ang), Math.cos(olha - m.ang)) * Math.min(1, dt * 11);
    if (m.reage) { if ((m.reage.t -= dt) <= 0) m.reage = null; else if (pose === 'pe' || pose === 'agacha') pose = m.reage.p; }
    m.fala = m.reage?.f || '';
    if (j.raiva > 0) { if (pose === 'pe') pose = 'raiva'; m.fala = 'Grrr!'; }
    if (j.zoa > 0) { pose = 'zoa'; m.fala = FRASES[(i * 3 + Math.floor(j.zoa / 1.7)) % FRASES.length]; }
    m.pose = pose;
  });
}
const reage = (i, p, t = 1.6, f = '') => { if (meninos[i]) meninos[i].reage = { p, t, f }; };

// ---------- avisos ----------
let avT = 0; const filaAv = [];
function anuncia(txt, sub = '', j = null, dura = 1.7) { if (demo) return; filaAv.length = 0; const a = $('aviso'); a.replaceChildren(txt); if (sub) a.append(novo('small', sub)); a.style.setProperty('--ja', j == null ? '#2458a8' : ['#c93226', '#2467c9', '#187a43', '#96610a'][j]); a.classList.remove('nada'); avT = dura; }
const nome = i => P.js[i].nome, soEu = () => P.js.filter(j => !j.bot).length === 1, pan = x => Math.max(-1, Math.min(1, (x - mundo.foco.x) * -Math.cos(giroCam) / 12));
const sujeito = (i, eu, outro) => !P.js[i].bot && soEu() ? eu : `${nome(i)} ${outro}`;
function fx(n, d = {}) { if (demo) { if (n !== 'poder' && d.x != null) mundo.efeito(n, d); return; } d.pan = d.x != null ? +pan(d.x).toFixed(2) : 0; Som.FX[n]?.(d); if (d.x != null) mundo.efeito(n, d); Rep.marca(n, d); }
function lance(titulo, auto) { if (!demo) pedeReplay = { t: .95, titulo, auto }; }

function acontece(e) {
  const p = P, b = e.j != null ? p.bolas[e.j] : null, eu = e.j != null && !p.js[e.j].bot;
  switch (e.t) {
    case 'aposta': if (!demo && !p.js[e.j].bot) abreAposta(e.j); else anuncia(`${nome(e.j)} foi sorteado`, 'Está escolhendo quantas petecas valem', e.j, 9); break;
    case 'apostou': esconde('aposta'); monta(p); anuncia(`Vale ${pl(e.vale, 'peteca')} de cada`, e.quem != null ? `${nome(e.quem)} só tem ${e.vale}, então é ele quem dita` : '', e.j, 2); if (!demo) Som.caixa(); pintaPlacar(); break;
    case 'vezOrdem': pegaVez(e.j); anuncia(e.desempate ? `Desempate: ${sujeito(e.j, 'sua vez', '')}` : sujeito(e.j, 'Sua vez na ordem', 'joga pela ordem'), p.modo === 'triangulo' ? 'Pare perto da linha, de preferência antes dela' : 'Chegue o mais perto do buraco lá do fundo', e.j, 2.6); break;
    case 'mediu': { const m = (e.d * METRO * 100).toFixed(0); anuncia(e.dentro ? 'Caiu no buraco!' : `${m} cm`, e.dentro ? 'Começa jogando' : p.modo === 'triangulo' ? (e.passou ? 'Passou da linha' : 'Antes da linha') : 'do buraco', e.j, 1.6); if (e.dentro) { fx('buraco', { x: b.x, z: b.z }); reage(e.j, 'festa'); } break; }
    case 'empate': anuncia('Empate!', e.js.map(nome).join(' e ') + ' jogam de novo', null, 1.8); break;
    case 'ordem': anuncia(e.sorteio ? 'Ordem sorteada' : 'Ordem definida', e.ordem.map((i, k) => `${k + 1}º ${nome(i)}`).join('   '), null, 2.4); pintaPlacar(); break;
    case 'vez': { pegaVez(e.j); const j = p.js[e.j]; let s = '';
      if (p.modo === 'borroca') s = j.poder ? 'Com poder: acerte alguém para tirar do jogo' : `Mire n${NOME_BURACO[CAMINHO[j.etapa]]}`.replace('na a ', 'na ').replace('no o ', 'no ').replace('na saída', 'na saída');
      if (p.modo === 'cai') s = e.chance ? 'Fora do círculo! Volte nesta jogada' : j.jogou ? '' : 'Jogue para onde quiser';
      if (p.modo === 'triangulo' && p.jogadas <= p.js.length + 1) s = 'Tire as petecas do triângulo';
      if (p.modo === 'cai' && p.ordem[0] === e.j && !p.jogadas) s = 'Ordem sorteada. Jogue para onde quiser';
      anuncia(sujeito(e.j, 'Sua vez', 'joga'), s, e.j, e.chance ? 3 : 1.6); if (eu && !demo) { Som.nota(660, 660, .1, .1, 'triangle'); Som.nota(880, 880, .14, .1, 'triangle', 0, .09); Ctl.treme(); } pintaPlacar(); break; }
    case 'atirou': tiroDe = { x: e.x, z: e.z, ang: p.ang }; batidas = 0; Rep.novaJogada(); fx('tiro', { x: e.x, z: e.z, v: e.v }); $('aviso').classList.add('nada'); break;
    case 'bateu': if (!batidas++ && !demo) Rep.bateu(); if (batidas < 14) fx('bate', { x: e.x, z: e.z, v: e.v }); if (eu || e.a === p.vez && !p.js[p.vez].bot) Ctl.treme(60, Math.min(1, e.v / 15)); break;
    case 'parede': fx('parede', { x: e.x, z: e.z }); break;
    case 'tirou': fx('tirou', { x: b.x, z: b.z, n: e.n }); anuncia(`${sujeito(e.j, 'Você tirou', 'tirou')} ${pl(e.n, 'peteca')}!`, e.resta ? `Faltam ${e.resta}` : 'Era a última', e.j); reage(e.j, 'festa', 1.7); lance(`${nome(e.j)} tirou ${pl(e.n, 'peteca')}`, e.n > 1 || !e.resta); talvezZoa(e.j); pintaPlacar(); break;
    case 'preso': anuncia(`${sujeito(e.j, 'Você saiu', 'saiu')} do jogo!`, 'O capitão caiu no triângulo', e.j, 1.9); fx('elimina', { x: b.x, z: b.z }); reage(e.j, 'triste', 3.5); lance(`${nome(e.j)} caiu no triângulo`, true); pintaPlacar(); break;
    case 'levouResto': anuncia(`${sujeito(e.j, 'Você ficou', 'ficou')} por último!`, `Leva ${e.n === 1 ? 'a peteca que sobrou' : `as ${e.n} petecas que sobraram`}`, e.j, 2); if (!demo) Som.FX.tirou({ n: e.n }); pintaPlacar(); break;
    case 'empurrado': reage(e.j, 'raiva', 1.4, 'Ei!'); break;
    case 'errou': if (!demo && eu) Som.erro(); anuncia('Errou!', '', e.j, .9); reage(e.j, 'triste', 1); break;
    case 'buraco': fx('buraco', { x: b.x, z: b.z }); anuncia('No buraco!', `Joga de novo. Falta${4 - e.etapa > 1 ? 'm' : ''} ${4 - e.etapa}`, e.j, 1.4); reage(e.j, 'festa', 1.2); pintaPlacar(); break;
    case 'vida': if (!demo) { Som.FX.vida(); Rep.marca('vida'); } anuncia(e.inicio ? `${sujeito(e.j, 'Você começa', 'começa')} com uma vida` : 'Ganhou uma vida!', e.inicio ? 'Se errar o buraco, joga de novo' : `Acertou ${nome(e.quem)}`, e.j, 1.6); if (e.quem != null) reage(e.quem, 'raiva', 1.2, 'Ai!'); pintaPlacar(); break;
    case 'usouVida': anuncia('Errou, mas usou a vida', 'Joga de novo', e.j, 1.4); pintaPlacar(); break;
    case 'poder': fx('buraco', { x: b.x, z: b.z }); fx('poder', { x: b.x, z: b.z }); anuncia('Fechou o caminho!', `Agora ${sujeito(e.j, 'você pode', 'pode')} tirar os outros do jogo`, e.j, 2); reage(e.j, 'festa', 2); lance(`${nome(e.j)} fechou o caminho`, false); pintaPlacar(); break;
    case 'eliminou': { const q = p.bolas[e.quem]; fx('elimina', { x: q.x, z: q.z }); reage(e.quem, 'triste', 3.5);
      if (e.j == null) anuncia(`${sujeito(e.quem, 'Você saiu', 'saiu')} do jogo`, 'Ficou fora do círculo, mas guarda a peteca', e.quem, 2);
      else { anuncia(`${sujeito(e.j, 'Você tirou', 'tirou')} ${!p.js[e.quem].bot && soEu() ? 'você' : nome(e.quem)}!`, `Ganhou uma ${Cofre.TIPOS[e.tipo].nome}`, e.j, 2); reage(e.j, 'festa', 2); lance(`${nome(e.j)} tirou ${nome(e.quem)}`, true); talvezZoa(e.j); }
      pintaPlacar(); break; }
    case 'foraDoCirculo': anuncia('Fora do círculo', 'Terá uma jogada para voltar', e.j, 1.2); break;
    case 'fechou': if (!demo) Som.fecha(); anuncia('O círculo fechou!', 'O branco mostra o próximo', 0, 1.7); break;
    case 'zoou': break;
    case 'raiva': if (!demo) Som.nota(150, 95, .3, .12, 'sawtooth', 0); break;
    case 'fim': for (const v of e.vencedores) reage(v, 'festa', 99); if (demo) setTimeout(() => { if (demo && P === p) comecaDemo(); }, 2500); else acabou = 1.3; break;
  }
}
let acabou = 0;
function pegaVez(i) { girando = P.ang; if (!demo) { C.espera = true; carga0 = null; forca = 0; if (!P.js[i].bot) ultimaPessoa = i; C.dedo.solto = false; pintaAjuda(); pintaPlacar(); } }
function talvezZoa(i) { const j = P.js[i]; if (j.bot && op.zoaBots && !demo && Math.random() < .3) j.zoaBot = 1.3 + Math.random() * .7; }

// ---------- placar, rótulos e ajuda ----------
const SACO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-2 4c5 2 7 6 7 9 0 4-3 6-9 6s-9-2-9-6c0-3 2-7 7-9z" fill="#b9683a" stroke="#5c2c12" stroke-width="1.6"/><path d="M8.5 7.5h7" stroke="#ffd452" stroke-width="2"/></svg>', CORACAO = '<svg viewBox="0 0 24 24" fill="#e5392d"><path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z"/></svg>', RAIO = '<svg viewBox="0 0 24 24" fill="#f0a81c" stroke="#7a4a00"><path d="M13 2 5 14h6l-2 8 10-13h-7z"/></svg>';
function pintaPlacar() {
  if (demo || !P) return; const T = { triangulo: 'Triângulo', borroca: 'Borroca', cai: 'Cai' }[P.modo], ordem = P.ordem?.length === P.js.length ? P.ordem : P.js.map(j => j.id);
  $('placar').replaceChildren(novo('h2', T), novo('small', 'Petecas no bolso'), ...ordem.map(i => { const j = P.js[i], d = novo('div', '', (i === P.vez && j.vivo ? 'vez ' : '') + (j.vivo ? '' : 'saiu')), s = novo('span'); d.style.setProperty('--j', j.cor);
    if (P.modo === 'borroca') { if (j.vivo) { if (j.poder) s.innerHTML = RAIO; else { for (let k = 0; k < 4; k++) s.append(novo('i', '', k < j.etapa ? 'f' : '')); if (j.vida) s.insertAdjacentHTML('beforeend', CORACAO); } } } else if (j.ganhas) s.append(novo('b', `+${j.ganhas}`, 'mais'));
    const q = novo('span', '', 'bolso'); q.innerHTML = SACO; q.append(String(j.bolsa.length)); q.setAttribute('aria-label', `${pl(j.bolsa.length, 'peteca')} no bolso`); d.append(novo('em', j.nome), s, q); return d; }));
}
const rot = Array.from({ length: 5 }, () => { const b = novo('b'); $('rotulos').append(b); return b; });
function pintaRotulos(l, a) {
  let k = 0; const poeR = (x, y, z, txt, cor) => { const q = mundo.paraTela(x, y, z, l, a), e = rot[k++]; if (!e) return; if (!q || q.x < 0 || q.x > l || q.y < 40 || q.y > a) { e.hidden = true; return; } e.hidden = false; if (e.textContent !== txt) e.textContent = txt; e.style.setProperty('--j', cor); e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-130%)`; };
  if (P.modo === 'borroca' && P.esperaTiro && P.fase === 'jogo' && !P.j.poder) { const h = BURACOS[CAMINHO[P.j.etapa]]; poeR(h.x, .25, h.z, 'Buraco ' + ['do meio', 'do fundo', 'do meio', 'de saída'][P.j.etapa], '#7a3a1c'); }
  if (P.modo === 'borroca' && P.fase === 'ordem' && P.esperaTiro) poeR(BURACOS[0].x, .25, BURACOS[0].z, 'Chegue aqui', '#7a3a1c');
  for (const j of P.js) { const b = P.bolas[j.id]; if (b.mostra && j.id !== P.vez && b.y > -.05) poeR(b.x, b.r * 2.4, b.z, j.nome, ['#c93226', '#2467c9', '#187a43', '#96610a'][j.id]); }
  while (k < rot.length) rot[k++].hidden = true;
}
function dispDe(j) { return j.disp === 'todos' ? C.ultimo : j.disp; }
function pintaAjuda() {
  const cx = $('ajuda'), j = P && !demo ? P.js[ultimaPessoa] : null, toque = C.ultimo === 'toque'; $('toque').hidden = !(toque && j); if (!j || movel || !op.ajuda || pausado || Rep.rep || P.fase === 'fim') { cx.hidden = true; return; }
  const d = dispDe(j), nomes = Ctl.legenda(d); cx.hidden = !nomes; if (!nomes) return; const minha = P.vez === j.id && P.fase !== 'aposta';
  const cartao = novo('div'), ul = novo('ul'); cartao.style.setProperty('--j', j.cor); for (const [a, v] of Ctl.ACOES) if (nomes[a] && (minha || ['zoa', 'cam', 'pausa'].includes(a))) { const li = novo('li'); li.append(novo('kbd', nomes[a]), ' ' + v); ul.append(li); }
  cartao.append(novo('b', `${j.nome} · ${Ctl.nomeDisp(d)}`), ul); cx.replaceChildren(cartao);
}
C.mudou = () => pintaAjuda();
const pintaBotoes = () => { for (const b of $$('.ajudar')) { b.hidden = movel; b.textContent = op.ajuda ? 'Desligar ajuda na tela' : 'Ligar ajuda na tela'; } $('oReplay').textContent = `Replay automático: ${op.replay ? 'ligado' : 'desligado'}`; $('oZoa').textContent = `Zoação dos bots: ${op.zoaBots ? 'ligada' : 'desligada'}`; };
for (const b of $$('.ajudar')) b.onclick = () => { op.ajuda = !op.ajuda; poe('ajuda', op.ajuda ? 'sim' : 'nao'); pintaBotoes(); pintaAjuda(); };
$('oReplay').onclick = () => { op.replay = !op.replay; poe('replay', op.replay ? 'sim' : 'nao'); pintaBotoes(); }; $('oZoa').onclick = () => { op.zoaBots = !op.zoaBots; poe('zoaBots', op.zoaBots ? 'sim' : 'nao'); pintaBotoes(); };

// ---------- mira da pessoa ----------
function controlaVez(dt) {
  const j = P.j, minha = j && !j.bot && P.esperaTiro, quem = minha ? j : P.js[ultimaPessoa], e = Ctl.entrada(quem?.disp || 'todos');
  // zoar: quem está de fora provoca quem mira. Na própria vez também dá, sem carregar
  for (const q of P.js) { if (q.bot) { if (q.zoaBot > 0) { q.zoaBot -= dt; P.zoar(q.id, true, dt); } else if (q.zoa) P.zoar(q.id, false); } else P.zoar(q.id, q === quem && e.zoa && !carga0 && !(e.joga), dt); }
  giroCam += e.camGira; if (e.camGira) girando = null; if (e.camBotao) { giroCam -= e.camBotao * 1.5 * dt; girando = null; if (minha) P.ang -= e.camBotao * 1.5 * dt; }
  if (!minha) { forca = 0; carga0 = null; $('forca').hidden = true; return; }
  const D = C.dedo;
  if (C.ultimo === 'toque' && (quem.disp === 'todos' || quem.disp === 'toque')) {
    if (D.id !== null || D.solto) {
      const dx = D.x - D.x0, dy = D.y - D.y0, d = Math.hypot(dx, dy), f = Math.max(0, Math.min(1, (d - 14) / (Math.min(innerWidth, innerHeight) * .4)));
      if (d > 14) P.ang = giroCam + ajCam().r * Math.PI / 180 + Math.atan2(dx, dy); forca = f; girando = null;
      if (D.solto) { D.solto = false; forca = 0; if (f > .03) { P.atira(P.ang, f); $('forca').hidden = true; return; } }
    } else forca = 0;
  } else {
    if (e.mouse) { const q = mundo.noChao(C.mouse.x, C.mouse.y); if (q && Math.hypot(q.x - P.bola.x, q.z - P.bola.z) > .5) P.ang = Math.atan2(q.x - P.bola.x, q.z - P.bola.z); const b = Math.abs(C.mouse.x) - .84; if (b > 0) { giroCam -= Math.sign(C.mouse.x) * b * 9 * dt; girando = null; } }
    else if (e.gira) { segura = Math.min(1, segura + dt * 2.2); P.ang -= e.gira * dt * (e.fina ? .16 : .3 + segura * 1.3); girando = P.ang; } else segura = 0;
    if (e.cancela && carga0 !== null) { carga0 = null; forca = 0; C.espera = true; }
    else if (e.joga) { carga0 = (carga0 ?? 0) + dt; const u = carga0 / 1.45 % 2; forca = u < 1 ? u : 2 - u; }
    else if (carga0 !== null) { const f = forca; carga0 = null; forca = 0; if (f > .015) P.atira(P.ang, f); }
  }
  $('forca').hidden = !(forca > 0); $('forca').style.setProperty('--f', forca.toFixed(3));
}
let segura = 0;

// ---------- câmera ----------
const PADRAO_C = { perto: { d: .8, r: 0, a: 15 }, padrao: { d: 1.3, r: 0, a: 25 }, longe: { d: 2.2, r: 0, a: 30 }, aerea: { d: 4, r: 0, a: 64 } }, LIMITE = { d: [.5, 6], r: [-60, 60], a: [3, 85] }, NOME_C = { perto: 'Perto', padrao: 'Padrão', longe: 'Longe', aerea: 'Aérea' };
const pc = (() => { const g = leJ('camera'); return { zoom: Object.hasOwn(PADRAO_C, g?.zoom || '') ? g.zoom : 'padrao', ajustes: g?.ajustes && typeof g.ajustes === 'object' ? g.ajustes : {} }; })();
function ajCam() { const v = pc.ajustes[pc.zoom] = pc.ajustes[pc.zoom] && typeof pc.ajustes[pc.zoom] === 'object' ? pc.ajustes[pc.zoom] : { ...PADRAO_C[pc.zoom] }; for (const q in LIMITE) { const [a, b] = LIMITE[q]; if (!Number.isFinite(v[q]) || v[q] < a || v[q] > b) v[q] = PADRAO_C[pc.zoom][q]; } return v; }
const guardaCam = () => poe('camera', JSON.stringify(pc)), alvoC = new THREE.Vector3();
function outroZoom() { const l = Object.keys(PADRAO_C); pc.zoom = l[(l.indexOf(pc.zoom) + 1) % 4]; guardaCam(); aviso('Câmera: ' + NOME_C[pc.zoom]); }
let saltoCam = true;
function poeCamera(dt) {
  const r = Rep.rep;
  if (r) { // de lado, baixa, mostrando quem jogou e o alvo
    const f = r.l.fotos[Math.max(0, Math.min(r.l.fotos.length - 1, Math.round(r.l.bate)))], at = r.l.fotos[Math.floor(r.k)], v = Math.max(0, at.v), b0 = f.b[f.v] || f.b[0], b = at.b[v] || b0, ant = r.l.fotos[Math.max(0, Math.round(r.l.bate) - 5)].b[f.v] || b0;
    const a = Math.atan2(b0[0] - ant[0], b0[1] - ant[1]), u = .35; alvoC.set(b0[0] + (b[0] - b0[0]) * u, .25, b0[1] + (b[1] - b0[1]) * u); mundo.camera(alvoC, a + 1 + r.giro, { d: 1.15, r: 0, a: 14 }, dt, r.dura < .03 || r.modo === 'reprodutor' && !r.toca); return;
  }
  if (demo) { const a = relogio * .05, meio = P.modo === 'cai' ? P.circulo : P.modo === 'borroca' ? BURACOS[1] : { x: 0, z: 8 }; const des = innerWidth > 700 ? 2.6 : 0, g = .5 + Math.sin(a) * .5; alvoC.set(meio.x + Math.cos(g) * des, .8 - (innerWidth > 700 ? 0 : 2), meio.z - Math.sin(g) * des); mundo.camera(alvoC, g, { d: 3.1, r: 0, a: 27 }, dt, saltoCam); saltoCam = false; return; }
  const aj = ajCam(); if (P.fase === 'aposta' || !P.bola) { alvoC.set(0, .3, 9); mundo.camera(alvoC, Math.sin(relogio * .2) * .35, { d: 2.4, r: 0, a: 28 }, dt, saltoCam); saltoCam = false; return; }
  const b = P.bola; alvoC.set(b.x, .3, b.z); if (P.rolando && P.modo === 'triangulo' && P.fase === 'jogo') alvoC.set(b.x * .55, .3, b.z * .55 + TRI_C.z * .45);
  if (girando !== null) giroCam += Math.atan2(Math.sin(girando - giroCam), Math.cos(girando - giroCam)) * Math.min(1, dt * 5);
  const longe = Math.hypot(alvoC.x - mundo.foco.x, alvoC.z - mundo.foco.z) > 26; mundo.camera(alvoC, giroCam, aj, dt, saltoCam || longe); if (saltoCam && girando !== null) giroCam = girando; saltoCam = false;
}

// ---------- replay ----------
Rep.ligaReplay({ foto, poe: (a, b, k, salto) => { quadro = { a, b, k, salto: salto || quadro?.salto }; }, efeito: (n, d, v) => { if (Som.FX[n]) Som.FX[n](d); if (d.x != null) mundo.efeito(n, d); }, cenaAtual: () => cenaDe(P), mostraSelo: m => { $('selo').hidden = m !== 'auto'; $('hud').hidden = !!m || !ligada(); if (!m) { saltoCam = true; quadro = null; C.espera = true; mundo.limpaPoeira(); } } });

// ---------- laço ----------
let antes = performance.now(); const DT = 1 / 120; let resto = 0;
function passoRegras(dt) {
  if (acabou > 0) { if ((acabou -= dt) <= 0) mostraFim(); }
  if (pedeReplay && (pedeReplay.t -= dt) <= 0) { const r = pedeReplay; pedeReplay = null; if (Rep.guardaLance(r.titulo) && r.auto && op.replay && P.fase !== 'aposta') { Rep.comecaReplay(() => pintaAjuda()); $('ajuda').hidden = true; return; } }
  if (!demo) controlaVez(dt); resto += dt; while (resto >= DT) { resto -= DT; P.passo(DT); rola(P); if (P.eventos.length) for (const e of P.eventos.splice(0)) acontece(e); }
  if (P.circulo) { const k = Math.min(1, dt * 2.6); for (const q of ['x', 'z', 'r']) cAnim[q] += (P.circulo[q] - cAnim[q]) * k; }
  vidaMeninos(P, dt); if (!demo) Rep.grava(dt);
}
let cantou = -9;
export function quadroJogo(dt) {
  relogio += dt; lePads(dt); if (!$('criar').hidden) return giraAvatar(dt); if (!P) return;
  const parado = pausado && !demo;
  if (Rep.rep) Rep.passaReplay(dt); else if (!parado) passoRegras(dt);
  if (!P) return; if (!Rep.rep) { const f = foto(); quadro = { a: f, b: f, k: 0, salto: quadro?.salto && false }; }
  if (quadro) mundo.desenhaFoto(quadro.a, quadro.b, quadro.k, quadro.salto, parado ? 0 : dt); if (Rep.rep) quadro.salto = false;
  if (avT > 0 && !parado && (avT -= dt) <= 0) $('aviso').classList.add('nada');
  poeCamera(dt); mundo.render(parado ? 0 : dt); Rep.rep?.video?.quadro(); pintaReprodutor(dt); if (ligada() && !Rep.rep) pintaRotulos(innerWidth, innerHeight);
  if (!parado && !demo && !Rep.rep && relogio - cantou > 1.75) { const z = P.js.find(j => j.zoa > 0); if (z) { cantou = relogio; Som.cantaZoa(pan(meninos[z.id].x), 1 + z.id * .09); } }
  Som.musica(document.querySelector('#som:not([hidden])') ? true : !pausado && !Rep.rep, ligada() && (P.modo === 'triangulo' ? P.fase === 'jogo' && P.bolas.filter(b => b.dono < 0 && b.solida).length < 3 : P.vivos.length < 3 && P.js.length > 2));
}
let laco = true;
function gira(t) { const dt = Math.min(.05, (t - antes) / 1000); antes = t; if (laco) try { quadroJogo(dt); mede(t); } catch (e) { console.error(e); if (++falhas > 30) laco = false; } requestAnimationFrame(gira); }
let falhas = 0, ms = 0, nq = 0, dpr = Math.min(devicePixelRatio || 1, movel ? 1.75 : 2), tq = 0;
function mede(t) { if (tq) { ms += t - tq; if (++nq === 90) { const m = ms / 90; if (m > 27 && dpr > .75) { dpr = Math.max(.75, dpr * .8); tamanho(); } ms = nq = 0; } } tq = t; }
const tamanho = () => mundo.tamanho(innerWidth, innerHeight, dpr); addEventListener('resize', tamanho);

// ---------- partidas ----------
const NOMES = ['Zeca', 'Dudu', 'Ribamar', 'Nonato', 'Bia', 'Catirina', 'Chico', 'Keké', 'Lili', 'Tonho', 'Socorro', 'Rosinha'], CAPS_ = ['sangue', 'ceu', 'mato', 'sol', 'caroco', 'siri', 'lua'];
function fazBot(i, usados, nivel) { const r = Math.random, n = NOMES.filter(n => !usados.includes(n)), nome = n[Math.floor(r() * n.length)]; usados.push(nome); const bolsa = Array.from({ length: conf.bolso }, () => Cofre.COMUNS[Math.floor(r() * 6)]); if (r() < .4) bolsa[0] = Object.keys(Cofre.SACOS)[Math.floor(r() * 6)]; const menina = ['Bia', 'Catirina', 'Lili', 'Socorro', 'Rosinha'].includes(nome); return { nome, bot: true, nivel, bolsa, jogadeira: bolsa[0], capitao: null, rastro: 'nenhum', visual: { pele: Math.floor(r() * 5), cabelo: menina ? [2, 4, 5, 1][Math.floor(r() * 4)] : [0, 1, 3, 4][Math.floor(r() * 4)], cor: Math.floor(r() * 3), roupa: (i * 2 + Math.floor(r() * 2)) % 8 } }; }
const deSave = (d, s) => ({ nome: d.nome, bot: false, bolsa: Save.paraLista(d.petecas), jogadeira: d.jogadeira, capitao: d.capitao, rastro: d.rastro, visual: d.visual, disp: 'todos', save: s });
function distribui(js) { const usados = js.filter(j => j.capitao).map(j => j.capitao); js.forEach((j, i) => { j.cor = CORES_J[i]; if (!j.capitao) { j.capitao = CAPS_.find(c => !usados.includes(c)); usados.push(j.capitao); } }); return js; }
function comecaDemo() {
  const usados = [], modo = ['triangulo', 'borroca', 'cai'][Math.floor(Math.random() * 3)]; soltaPessoas(); P = new Partida(modo, distribui([0, 1, 2, 3].map(i => fazBot(i, usados, 'dificil'))), {}, Date.now() % 1e9); demo = true; $('hud').hidden = true; pausado = false; acabou = 0; monta(P); iniciaMeninos(P); saltoCam = true;
}
function soltaPessoas() { if (P && !demo) for (const j of P.js) if (j.outro) j.save.fecha(); }
async function comecaPartida() {
  Som.ligaSom(); const usados = [S.d.nome], js = [], ganhou5 = []; $('ajustes').hidden = true; pilha.length = 0; for (const e of $$('.tela, .painel, #menu')) e.hidden = true; soltaPessoas(); P = null;
  conf.lugares.forEach((l, i) => { if (l === 'vazio') return; let j;
    if (l === 'eu') j = deSave(S.d, S); else if (l === 'visita') { const n = Save.NOVO(); j = { ...deSave({ ...n, nome: 'Visita ' + (i + 1), visual: { pele: (i * 2) % 6, cabelo: i, cor: 0, roupa: i + 2 }, capitao: ['sangue', 'ceu', 'mato'][i - 1] }), save: null }; }
    else if (l.startsWith('vaga')) { const s = Save.abreSave(+l[4]); if (!s) return; j = deSave(s.d, s); j.outro = true; } else j = fazBot(i, usados, conf.nivel);
    if (!j.bolsa.length) { j.bolsa = Array(5).fill('verde'); j.jogadeira = 'verde'; ganhou5.push(j.nome); } if (!j.bolsa.includes(j.jogadeira)) j.jogadeira = j.bolsa[0]; if (!j.bot) { // só o combinado vai para o bolso; o resto da coleção fica em casa
      const l = [...j.bolsa]; for (let k = l.length - 1; k > 0; k--) { const q = Math.floor(Math.random() * (k + 1)); [l[k], l[q]] = [l[q], l[k]]; } l.unshift(l.splice(l.indexOf(j.jogadeira), 1)[0]); j.bolsa = l.slice(0, conf.bolso); j.casa = l.slice(conf.bolso); }
    j.tinha = j.bolsa.length; js.push(j); });
  distribui(js); let p;
  await carregando({ triangulo: 'Riscando o triângulo...', borroca: 'Cavando os buracos...', cai: 'Chamando a turma...' }[conf.modo], [() => { p = new Partida(conf.modo, js, { ganhaAcertada: conf.premio }, Math.floor(Math.random() * 1e9)); P = p; demo = null; pausado = true; Rep.zeraReplay(); monta(p); iniciaMeninos(p); }, () => mundo.r.compile(mundo.cena, mundo.cam), () => { saltoCam = true; const f = foto(); mundo.desenhaFoto(f, f, 0, true, 0); poeCamera(0); mundo.render(0); }], 1300);
  P = p; demo = null; pausado = false; acabou = 0; pedeReplay = null; ultimaPessoa = 0; inicioP = Date.now(); Ctl.limpaTudo(); C.espera = true; $('hud').hidden = false; $('aviso').classList.add('nada'); document.activeElement?.blur(); saltoCam = true; pintaPlacar(); pintaAjuda();
  if (ganhou5.length) aviso(`${ganhou5.join(' e ')} estava sem peteca e ganhou 5 para recomeçar.`);
}
function salvaBolsas(fim) { for (const j of P.js) if (j.save) { const d = j.save.d; d.petecas = Save.deLista([...j.bolsa, ...(j.casa || [])]); if (!d.petecas[d.jogadeira]) d.jogadeira = Object.keys(d.petecas)[0] || 'verde'; d.tempo += (Date.now() - inicioP) / 1000; if (fim) { d.partidas++; if (P.vencedores.length === 1 && P.vencedores[0] === j.id) d.vitorias++; } j.save.mudou(); j.save.guarda(); } }
function mostraFim() {
  const gente = P.js.filter(j => !j.bot), venceu = gente.some(j => P.vencedores.includes(j.id)); salvaBolsas(true);
  const pontos = Math.max(...gente.map(j => Cofre.rende(j.ganhas * (P.modo === 'triangulo' ? 4 : 9), P.vencedores.includes(j.id), conf.nivel))) + 5 * (gente.length - 1); Cofre.ganha(pontos);
  venceu ? Som.vitoria() : Som.derrota(); derrotas = venceu ? 0 : derrotas + 1;
  const v = P.vencedores; $('fimT').textContent = v.length > 1 ? 'Empate!' : gente.length === 1 && venceu ? 'Você ganhou!' : `${nome(v[0])} ganhou!`;
  $('fimLista').replaceChildren(...P.colocacao.map((i, k) => { const j = P.js[i], d = novo('div'), n = novo('span', j.nome); d.style.setProperty('--j', j.cor); if (j.bot) n.append(novo('small', ' bot')); const dif = j.bolsa.length - j.tinha; d.append(novo('span', `${v.includes(i) ? 1 : k + 1}º`), n, novo('span', `${dif > 0 ? '+' : ''}${dif} (${j.bolsa.length} no bolso)`)); return d; }));
  $('fimMoedas').className = 'moeda'; $('fimMoedas').textContent = `+${pontos} tampinhas (agora ${Cofre.saldo()})`; $('fFacil').hidden = !(derrotas >= 3 && conf.nivel !== 'facil'); $('fRever').disabled = !Rep.lances.length; $('ajuda').hidden = true; $('toque').hidden = true; abre('fim');
}
function paraMenu() { if (ligada()) soltaPessoas(); demo = true; Rep.fechaReplay(); pilha.length = 0; for (const e of $$('.tela, .painel')) e.hidden = true; $('hud').hidden = true; comecaDemo(); menu(); }
function menu() { $('menu').hidden = false; pintaMoedas(); $('mQuem').textContent = S ? `${S.d.nome}, ${pl(Save.conta(S.d.petecas), 'peteca')}` : 'Criar personagem'; foca($('mJogar')); }

// ---------- telas ----------
const pilha = []; // o que está aberto por cima
const foca = e => { if (C.ultimo !== 'toque') e?.focus({ preventScroll: true }); };
const PINTA = { vagas: pintaVagas, ajustes: pintaAjustes, loja: pintaLoja, som: pintaSom, camera: pintaCamera, controles: pintaControles, replays: pintaReplays, jogadas: pintaJogadas, como: pintaComo, opcoes: pintaBotoes };
function abre(id, de) {
  const cima = pilha.at(-1); if (cima) $(cima.id).hidden = true; if (pilha.length === 0 && !$('menu').hidden) $('menu').hidden = true;
  pilha.push({ id, foco: de || document.activeElement }); PINTA[id]?.(); $(id).hidden = false; if (id === 'camera') { $('topo').hidden = true; $('ajuda').hidden = true; $('toque').hidden = true; } const c = $(id).querySelector('.corpo') || $(id); foca(c.querySelector('[aria-checked=true], [aria-selected=true], .forte:not([hidden])') || c.querySelector('button:not(.volta):not([hidden]):not(:disabled)') || $(id).querySelector('button'));
}
function volta() {
  const x = pilha.pop(); if (!x) return; $(x.id).hidden = true; $('topo').hidden = false; if (x.id === 'cfg') cfg = null; const cima = pilha.at(-1);
  if (cima) { PINTA[cima.id]?.(); $(cima.id).hidden = false; } else if (demo) menu(); else if (P && P.fase !== 'fim') return continua(); if (x.foco?.isConnected) foca(x.foco); else foca((cima ? $(cima.id) : $('menu')).querySelector('button'));
}
const esconde = id => { const i = pilha.findIndex(p => p.id === id); if (i >= 0) { pilha.splice(i, 1); $(id).hidden = true; document.activeElement?.blur(); } };
for (const b of $$('[data-vai]')) b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') abre(b.dataset.vai, b); });
for (const b of $$('.volta')) b.addEventListener('click', volta);
document.addEventListener('click', e => { Som.ligaSom(); if (e.target.closest('button')) Som.clique(); }, true); addEventListener('keydown', () => Som.ligaSom(), { once: true });
const pintaMoedas = () => { for (const m of $$('.moeda:not(#fimMoedas)')) m.textContent = Cofre.saldo(); };
$('mJogar').onclick = () => S ? abre('ajustes', $('mJogar')) : (criando = null, abreCriar(1, () => abre('ajustes')));
$('mOnline').onclick = () => aviso('O modo online ainda está sendo feito.');

function pausa(msg = '') { if (!ligada() || pausado || P.fase === 'fim' || !$('carregando').hidden) return; if (Rep.rep) { if (Rep.rep.modo !== 'auto') return; Rep.fechaReplay(); } pausado = true; carga0 = null; forca = 0; $('forca').hidden = true; Ctl.limpaTudo(); $('ajuda').hidden = true; $('toque').hidden = true; $('pausaMsg').textContent = msg; $('pReplay').disabled = !Rep.lances.length; if (pilha.length) { $(pilha.at(-1).id).hidden = true; } abre('pausa'); S?.guarda(); }
function continua() { while (pilha.length) $(pilha.pop().id).hidden = true; $('topo').hidden = false; pausado = false; Ctl.limpaTudo(); C.espera = true; document.activeElement?.blur(); if (P.fase === 'aposta' && !P.js[P.vez].bot && !P.depois) abreAposta(P.vez); pintaAjuda(); }
$('pContinua').onclick = continua; $('bPausa').onclick = () => pausa(); $('bCam').onclick = () => { pausa(); if (pausado) abre('camera'); };
$('pSai').onclick = () => pergunta('Sair da partida?', avisoSair() + ' Suas tampinhas continuam guardadas.', 'Continuar jogando', 'Sair para o menu', () => { salvaBolsas(false); paraMenu(); });
$('pDeNovo').onclick = () => pergunta('Recomeçar a partida?', 'Começa do zero, com os mesmos jogadores. As petecas voltam para o bolso de cada um.', 'Continuar jogando', 'Recomeçar', () => comecaPartida());
const avisoSair = () => 'A partida atual será perdida.' + (P.modo === 'triangulo' && P.aposta ? ' As petecas que você apostou ficam no triângulo.' : '');
function pergunta(t, p, nao, sim, faz, aoNao) { $('pgT').textContent = t; $('pgP').textContent = p; $('pgNao').textContent = nao; $('pgSim').textContent = sim; const foco = document.activeElement; $('pergunta').hidden = false; const fecha = f => { $('pergunta').hidden = true; f?.(); if (foco?.isConnected) foca(foco); }; $('pgNao').onclick = () => fecha(aoNao); $('pgSim').onclick = () => fecha(faz); $('pgNao').focus({ preventScroll: true }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); });

function abreAposta(i) { const j = P.js[i], menor = Math.min(...P.js.map(q => q.bolsa.length)); $('apostaT').textContent = soEu() ? 'Você foi sorteado!' : `${j.nome} foi sorteado!`; $('apostaN').replaceChildren(...[1, 2, 3, 4, 5].map(n => { const b = botao(String(n), () => { esconde('aposta'); P.escolhe(n); }); b.disabled = n > j.bolsa.length; b.style.opacity = b.disabled ? .4 : 1; return b; })); const m = P.js.find(q => q.bolsa.length === menor); $('apostaP').textContent = `Você tem ${pl(j.bolsa.length, 'peteca')} no bolso. ${menor < 5 ? `${m.nome} só tem ${menor}: se passar disso, vale o que ele tem.` : 'Se alguém tiver menos do que o escolhido, é ele quem dita.'}`; abre('aposta'); }
$('fDeNovo').onclick = () => comecaPartida(); $('fFacil').onclick = () => { conf.nivel = 'facil'; guardaConf(); derrotas = 0; comecaPartida(); }; $('fMenu').onclick = paraMenu; $('fLoja').onclick = () => abre('loja', $('fLoja')); $('fRever').onclick = () => reve(Rep.lances.at(-1), 'fim');

// --- vagas e criação ---
const retratos = new Map();
function retMenino(v) { const k = 'm' + Object.values(v).join(); if (!retratos.has(k)) { const m = fazMenino(v); m.userData.pose('pe', .4); m.rotation.y = .3; retratos.set(k, mundo.retrato(m, 256, 3.9, 11.5, .7)); } return retratos.get(k); }
function retBola(d) { if (!retratos.has(d)) { const b = fazBola(d); b.rotation.set(.5, .6, .4); retratos.set(d, mundo.retrato(b, 200, 0, 4.6, .8)); } return retratos.get(d); }
const quandoFoi = q => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(q).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`; };
function pintaVagas() {
  $('listaVagas').replaceChildren(...Save.vagas().map(v => { const f = novo('div', '', 'ficha' + (S && S.vaga === v.vaga && v.d ? ' uso' : ''));
    if (v.d) { const im = novo('img'); im.src = retMenino(v.d.visual); im.alt = ''; const min = Math.round(v.d.tempo / 60);
      f.append(im, novo('b', v.d.nome), novo('p', `${pl(Save.conta(v.d.petecas), 'peteca')}, ${pl(v.d.vitorias, 'vitória')} em ${pl(v.d.partidas, 'partida')}`), novo('p', `${min} min de jogo, ${quandoFoi(v.quando)}`), botao('Jogar', () => { usaVaga(v.vaga); volta(); }, 'forte'), botao('Mudar o visual', () => { usaVaga(v.vaga); abreCriar(v.vaga, null, v.d); }), botao('Copiar para outro aparelho', () => abreCodigo(v.d)), botao('Apagar', () => pergunta(`Apagar ${v.d.nome}, ${pl(Save.conta(v.d.petecas), 'peteca')}?`, 'Não dá para desfazer.', 'Cancelar', 'Apagar', () => { if (S?.vaga === v.vaga) { S.fecha(); S = null; } Save.apaga(v.vaga); const o = Save.vagas().find(x => x.d); if (!S && o) usaVaga(o.vaga); pintaVagas(); foca($('listaVagas').querySelector('button')); }))); }
    else if (v.estado === 'nova') f.append(novo('b', 'Atualize a página'), novo('p', 'Atualize a página para usar este personagem.')); else f.append(novo('b', `Vaga ${v.vaga}`), novo('p', v.estado === 'estragada' ? 'Este salvamento estragou e não abriu.' : 'Vazia'), botao('Novo personagem', () => abreCriar(v.vaga), 'forte')); return f; }));
}
let criando = null;
// o boneco da criação, em um desenho só dele: gira sozinho ou com o dedo, o mouse e os botões
const avatar = { r: null, cena: null, cam: null, m: null, g: .4, t: 0, auto: !calmo, segura: 0, vai: null, x: null };
function vesteAvatar(v) {
  const A = avatar, c = $('criarFoto');
  if (!A.r) {
    A.r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); A.cena = new THREE.Scene(); A.cam = new THREE.PerspectiveCamera(28, .8, .1, 60); A.cam.position.set(0, 4.6, 16.6); A.cam.lookAt(0, 3.05, 0);
    const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(-4, 7, 8); const l2 = new THREE.DirectionalLight('#ffd9a8', 1.2); l2.position.set(6, 4, -7); const chao = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, .3, 48), new THREE.MeshStandardMaterial({ color: '#b9683a', roughness: 1 })); chao.position.y = -.2; A.cena.add(new THREE.HemisphereLight('#fff', '#c79a78', 1.9), l, l2, chao);
  }
  if (A.m) { A.cena.remove(A.m); A.m.traverse(o => o.material?.dispose()); } A.m = fazMenino(v); A.cena.add(A.m);
}
function giraAvatar(dt) {
  const A = avatar, c = $('criarFoto'), l = c.clientWidth, a = c.clientHeight; if (!A.m || !l || !a) return; A.t += dt;
  if (A.segura) { A.g += A.segura * 2.4 * dt; A.vai = null; } else if (A.x === null && A.auto) A.g += .8 * dt; else if (A.vai !== null) { const d = Math.atan2(Math.sin(A.vai - A.g), Math.cos(A.vai - A.g)); A.g += d * Math.min(1, dt * 6); if (Math.abs(d) < .01) A.vai = null; }
  const d = Math.min(2, devicePixelRatio || 1); if (A.l !== l || A.a !== a) { A.l = l; A.a = a; A.r.setPixelRatio(d); A.r.setSize(l, a, false); A.cam.aspect = l / a; A.cam.updateProjectionMatrix(); }
  A.m.rotation.y = A.g; A.m.userData.pose('pe', A.t); A.r.render(A.cena, A.cam);
}
const pintaGira = () => { $('gAuto').textContent = avatar.auto ? 'Parar de girar' : 'Girar sozinho'; $('gAuto').setAttribute('aria-pressed', avatar.auto); };
$('gAuto').onclick = () => { avatar.auto = !avatar.auto; avatar.vai = null; pintaGira(); }; pintaGira();
const paraGiro = () => { avatar.auto = false; avatar.vai = null; pintaGira(); };
for (const [id, s] of [['gEsq', -1], ['gDir', 1]]) { const b = $(id); b.onpointerdown = e => { b.setPointerCapture?.(e.pointerId); paraGiro(); avatar.segura = s; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { avatar.segura = 0; }; b.onclick = e => { if (e.detail === 0) { paraGiro(); avatar.vai = avatar.g + s * .8; } }; b.oncontextmenu = e => e.preventDefault(); } // detail 0: teclado ou controle
{ const c = $('criarFoto'); c.onpointerdown = e => { c.setPointerCapture?.(e.pointerId); paraGiro(); avatar.x = e.clientX; }; c.onpointermove = e => { if (avatar.x !== null) { avatar.g += (e.clientX - avatar.x) * .014; avatar.x = e.clientX; } }; c.onpointerup = c.onpointercancel = c.onlostpointercapture = () => { avatar.x = null; }; }
function abreCriar(vaga, depois, d) { const r = n => Math.floor(Math.random() * n); criando = { vaga, depois, edita: !!d, v: d ? { ...d.visual } : { pele: 1 + r(4), cabelo: r(6), cor: 0, roupa: r(8) } }; $('criarT').textContent = d ? 'Mudar o visual' : 'Novo personagem'; $('criarNome').value = d ? d.nome : ''; $('criarNome').placeholder = 'Seu nome'; pintaCriar(); abre('criar'); }
function pintaCriar() { const v = criando.v; vesteAvatar(v); const linha = (t, k, l, cor) => { const f = novo('fieldset', '', 'escolhas'); f.append(novo('legend', t), ...l.map((x, i) => { const b = botao(cor ? '' : x, () => { v[k] = i; pintaCriar(); if (!avatar.auto && (k === 'cabelo' || k === 'cor')) avatar.vai = i === 2 && k === 'cabelo' || k === 'cor' && v.cabelo === 2 ? 2.3 : .5; $('criarOp').querySelector(`[data-k="${k}${i}"]`)?.focus(); }, cor ? 'cor' : ''); b.dataset.k = k + i; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', v[k] === i); if (cor) { b.style.setProperty('--c', x); b.setAttribute('aria-label', `${t} ${i + 1}`); } return b; })); return f; };
  $('criarOp').replaceChildren(linha('Pele', 'pele', Save.PELES, true), linha('Cabelo', 'cabelo', ['Curto', 'Black', 'Rabo de cavalo', 'Boné', 'Cacheado', 'Tranças']), linha('Cor do cabelo', 'cor', Save.CORES_CABELO, true), linha('Camisa', 'roupa', Save.ROUPAS, true)); }
$('criarOk').onclick = () => { const c = criando; if (!usaVaga(c.vaga)) return; S.d.nome = Save.texto($('criarNome').value, 12, c.edita ? S.d.nome : 'Tito'); S.d.visual = c.v; S.mudou(); S.guarda(); volta(); if (c.depois) c.depois(); };
let cod = null;
function abreCodigo(d) { cod = d; $('codigoT').textContent = 'Copiar para outro aparelho'; $('codigoP').textContent = 'No outro aparelho, abra Personagem, Trazer personagem e cole este código.'; $('codigoTxt').value = Save.paraCodigo(d); $('codigoTxt').readOnly = true; $('codigoOk').textContent = 'Copiar código'; $('codigoArq').hidden = false; $('codigoMsg').textContent = ''; $('codigoOk').onclick = async () => { try { await navigator.clipboard.writeText($('codigoTxt').value); $('codigoMsg').textContent = 'Copiado.'; } catch { $('codigoTxt').select(); $('codigoMsg').textContent = 'Selecione o código e copie.'; } }; abre('codigo'); }
$('codigoArq').onclick = () => Rep.salvaArquivo(new File([$('codigoTxt').value], `peteca-${cod.nome.replace(/[^\p{L}\d_-]/gu, '')}.txt`, { type: 'text/plain' }));
$('trazer').onclick = () => { $('codigoT').textContent = 'Trazer personagem'; $('codigoP').textContent = 'Cole aqui o código do outro aparelho.'; $('codigoTxt').value = ''; $('codigoTxt').readOnly = false; $('codigoOk').textContent = 'Trazer'; $('codigoArq').hidden = true; $('codigoMsg').textContent = ''; $('codigoOk').onclick = () => { const r = Save.deCodigo($('codigoTxt').value); if (r.erro) return void ($('codigoMsg').textContent = r.erro); const livre = Save.vagas().find(v => v.estado === 'vazia' || v.estado === 'estragada'); if (!livre) return void ($('codigoMsg').textContent = `É ${r.d.nome}, mas as 3 vagas estão cheias. Apague uma antes.`); pergunta(`Trazer ${r.d.nome}?`, `${pl(Save.conta(r.d.petecas), 'peteca')}. Vai para a vaga ${livre.vaga}.`, 'Cancelar', 'Trazer', () => { Save.poeEm(livre.vaga, r.d); usaVaga(livre.vaga); volta(); }); }; abre('codigo'); };

// --- ajustes da partida ---
const MODOS = { triangulo: ['Triângulo', 'Tire as petecas de dentro do triângulo e fique com elas.', '<path d="M60 56 100 12l40 44z"/><circle cx="92" cy="42" r="5"/><circle cx="106" cy="46" r="5"/><circle cx="101" cy="31" r="5"/>'], borroca: ['Borroca', 'Três buracos, ida e volta. Feche o caminho e saia caçando.', '<ellipse cx="40" cy="36" rx="19" ry="10"/><ellipse cx="100" cy="36" rx="19" ry="10"/><ellipse cx="160" cy="36" rx="19" ry="10"/><path d="M60 20q20-13 40 0m20 0q20-13 40 0M140 52q-20 13-40 0m-20 0q-20 13-40 0"/>'], cai: ['Cai', 'Todos contra todos, e o círculo vai fechando.', '<circle cx="100" cy="33" r="28"/><circle cx="106" cy="36" r="13" stroke-dasharray="5 5"/><circle cx="85" cy="26" r="4"/><circle cx="112" cy="42" r="4"/><circle cx="101" cy="15" r="4"/>'] };
function pintaAjustes() {
  $('modos').replaceChildren(...Object.entries(MODOS).map(([k, [t, d, svg]]) => { const b = botao('', () => { conf.modo = k; pintaAjustes(); $('modos').querySelector('[aria-checked=true]').focus(); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', conf.modo === k); b.innerHTML = `<svg viewBox="0 0 200 66" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg}</svg>`; b.append(novo('b', t), novo('span', d)); return b; }));
  const vs = Save.vagas().filter(v => v.d && v.vaga !== S.vaga); conf.lugares = conf.lugares.map(l => l.startsWith('vaga') && !vs.some(v => 'vaga' + v.vaga === l) ? 'visita' : l);
  $('lugares').replaceChildren(...conf.lugares.map((l, i) => { const tx = l === 'eu' ? [S.d.nome, 'Você'] : l === 'bot' ? ['Bot', 'Joga sozinho'] : l === 'visita' ? ['Visita', 'Amigo, sem salvar'] : l === 'vazio' ? ['Ninguém', 'Lugar vazio'] : [vs.find(v => 'vaga' + v.vaga === l).d.nome, 'Personagem salvo'];
    const b = botao('', () => { if (!i) return aviso('Para trocar, use Personagem no menu.'); const o = ['bot', 'visita', ...vs.map(v => 'vaga' + v.vaga).filter(v => !conf.lugares.includes(v) || v === l), 'vazio']; let n = o[(o.indexOf(l) + 1) % o.length]; if (n === 'vazio' && conf.lugares.filter(x => x !== 'vazio').length <= 2) { n = 'bot'; aviso('Precisa de pelo menos 2 jogadores.'); } conf.lugares[i] = n; pintaAjustes(); $('lugares').children[i].focus(); }); b.style.setProperty('--j', CORES_J[i]); const s = novo('span'); s.append(tx[0], novo('small', tx[1])); b.append(s); if (l === 'vazio') b.style.opacity = .75; return b; }));
  $('bolso').replaceChildren(...BOLSOS.map(n => { const b = botao(String(n), () => { conf.bolso = n; pintaAjustes(); $('bolso').querySelector('[aria-checked=true]').focus(); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', conf.bolso === n); return b; }));
  const tot = Save.conta(S.d.petecas); $('bolsoTxt').textContent = `Todos começam com ${conf.bolso}. ` + (tot > conf.bolso ? `As outras ${tot - conf.bolso} da sua coleção ficam em casa, seguras.` : tot < conf.bolso ? `Você só tem ${tot}, então começa com ${tot || 5}.` : 'É a sua coleção inteira.');
  $('nivel').replaceChildren(...Object.entries(NIVEIS).map(([k, n]) => { const b = botao(n.nome, () => { conf.nivel = k; pintaAjustes(); $('nivel').querySelector('[aria-checked=true]').focus(); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', conf.nivel === k); return b; }));
  $('opPremio').hidden = conf.modo === 'triangulo'; $('premio').textContent = conf.premio ? 'Ligado' : 'Desligado'; $('premio').setAttribute('aria-pressed', conf.premio); $('premioTxt').textContent = conf.premio ? `Quem tira alguém ganha a peteca que acertou. Você joga com: ${Cofre.TIPOS[S.d.jogadeira].nome}.` : 'Quem tira alguém ganha uma peteca qualquer do bolso dele.'; guardaConf();
}
$('premio').onclick = () => { conf.premio = !conf.premio; pintaAjustes(); }; $('comecar').onclick = comecaPartida;

// --- loja ---
let aba = 'capitao';
function pintaLoja() {
  pintaMoedas(); if (!S) { usaVaga(1); S.mudou(); S.guarda(); } const rol = $('loja').querySelector('.corpo').scrollTop;
  $('abas').replaceChildren(...[['capitao', 'Capitães'], ['peteca', 'Petecas'], ['rastro', 'Rastros']].map(([k, t]) => { const b = botao(t, () => { aba = k; $('lojaMsg').textContent = ''; pintaLoja(); $('abas').querySelector('[aria-selected=true]').focus(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', aba === k); return b; }));
  const refaz = (id, m) => { $('lojaMsg').textContent = m; pintaLoja(); $('itens').querySelector(`[data-i="${id}"]`)?.focus({ preventScroll: true }); }, ficha = (im, n, frase, uso, bs) => { const f = novo('div', '', 'ficha' + (uso ? ' uso' : '')); if (im) { const i = novo('img'); i.src = im; i.alt = ''; f.append(i); } f.append(novo('b', n), novo('p', frase), ...bs); return f; }, B = (id, t, faz) => { const b = botao(t, faz); b.dataset.i = id; return b; }, falta = p => `Faltam ${p - Cofre.saldo()} tampinhas. Jogue mais uma partida!`;
  if (aba === 'peteca') $('itens').replaceChildren(...Object.entries(Cofre.TIPOS).map(([k, t]) => { const n = S.d.petecas[k] || 0, uso = S.d.jogadeira === k && n > 0, bs = [], p = Cofre.SACOS[k]; if (n) bs.push(B('j' + k, uso ? 'Em uso' : 'Jogar com ela', () => { S.d.jogadeira = k; S.mudou(); S.guarda(); refaz('j' + k, `${t.nome} é a sua peteca na Borroca e no Cai.`); })); if (p) bs.push(B('s' + k, Cofre.saldo() >= p ? `5 por ${p}` : `Faltam ${p - Cofre.saldo()}`, () => { if (!Cofre.compraSaco(k)) return refaz('s' + k, falta(p)); S.d.petecas[k] = n + Cofre.NO_SACO; S.mudou(); S.guarda(); Som.caixa(); refaz('s' + k, `Mais 5 ${t.nome} no bolso de ${S.d.nome}.`); })); return ficha(retBola(k), t.nome, n ? `Você tem ${n}` : p ? 'Vem no saquinho de 5' : 'Ganhe de alguém no jogo', uso, bs); }));
  else $('itens').replaceChildren(...Object.entries(Cofre.ITENS).filter(([c]) => c.startsWith(aba + ':')).map(([c, it]) => { const id = c.split(':')[1], tem = Cofre.tem(c), uso = S.d[aba] === id, p = Cofre.preco(c); return ficha(aba === 'capitao' ? retBola('cap:' + id) : null, it.nome, it.frase, uso, [B(id, uso ? 'Em uso' : tem ? 'Usar' : Cofre.saldo() >= p ? `Comprar por ${p}` : `Faltam ${p - Cofre.saldo()}`, () => { if (uso) return; if (!Cofre.tem(c)) { if (!Cofre.compra(c)) return refaz(id, falta(p)); Som.caixa(); } S.d[aba] = id; S.mudou(); S.guarda(); refaz(id, `${it.nome} está em uso${aba === 'capitao' ? '. O capitão joga no Triângulo.' : '.'}`); })]); }));
  $('loja').querySelector('.corpo').scrollTop = rol;
}

// --- som, câmera, controles ---
function regua(t, min, max, passo, val, mostra, faz, fim) { const d = novo('div', '', 'regua'), l = novo('label', t), o = novo('output', mostra(val)), i = novo('input'); i.type = 'range'; i.min = min; i.max = max; i.step = passo; i.value = val; i.id = 'rg' + t.normalize('NFD').replace(/\W/g, ''); l.htmlFor = i.id; i.oninput = () => { o.textContent = mostra(+i.value); faz(+i.value); }; if (fim) i.onchange = fim; d.append(l, o, i); return d; }
function pintaSom() {
  const f = document.activeElement?.id; $('somLinhas').replaceChildren(...[['efeitos', 'Efeitos', 'comEfeitos'], ['musica', 'Música', 'comMusica']].map(([k, t, com]) => { const b = botao(Som.sons[com] ? 'Ligado' : 'Desligado', () => { Som.mudaSom({ [com]: !Som.sons[com] }); pintaSom(); $('bt' + k).focus(); }); b.id = 'bt' + k; b.setAttribute('aria-pressed', Som.sons[com]); const r = regua(t, 0, 100, 5, Som.sons[k], v => v + '%', v => { Som.mudaSom({ [k]: v, [com]: true }); b.textContent = 'Ligado'; b.setAttribute('aria-pressed', true); pintaDois(); }, k === 'efeitos' ? () => Som.FX.bate({ v: 10 }) : null); r.classList.add('com'); r.append(b); return r; })); pintaDois();
  $('somMusica').replaceChildren(novo('legend', 'Música da partida'), ...[['sortear', 'Sortear'], ['radiola', 'Radiola'], ['toada', 'Toada da rua']].map(([k, t]) => { const b = botao(t, () => { Som.trocaMusica(k); pintaSom(); $('mu' + k).focus(); }); b.id = 'mu' + k; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', Som.sons.qual === k); return b; })); if (f) $(f)?.focus();
}
const pintaDois = () => { $('somDois').textContent = Som.sons.comEfeitos || Som.sons.comMusica ? 'Desligar os dois' : 'Ligar os dois'; };
$('somDois').onclick = () => { const v = !(Som.sons.comEfeitos || Som.sons.comMusica); Som.mudaSom({ comEfeitos: v, comMusica: v }); pintaSom(); };
function pintaCamera() {
  $('zooms').replaceChildren(novo('legend', 'Zoom'), ...Object.entries(NOME_C).map(([k, t]) => { const b = botao(t, () => { pc.zoom = k; guardaCam(); pintaCamera(); $('zooms').querySelector('[aria-checked=true]').focus(); }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', pc.zoom === k); return b; }));
  const v = ajCam(), m = k => x => { v[k] = x; guardaCam(); }; $('camLinhas').replaceChildren(regua('Distância', ...LIMITE.d, .1, v.d, x => x.toFixed(1).replace('.', ',') + ' m', m('d')), regua('Eixo (giro)', ...LIMITE.r, 1, v.r, x => Math.round(x) + '°', m('r')), regua('Inclinação', ...LIMITE.a, 1, v.a, x => Math.round(x) + '°', m('a')));
}
$('camPadrao').onclick = () => { pc.ajustes[pc.zoom] = { ...PADRAO_C[pc.zoom] }; guardaCam(); pintaCamera(); };
function pintaControles() {
  const gente = ligada() ? P.js.filter(j => !j.bot) : [], f = document.activeElement?.dataset?.d, l = Ctl.aparelhos();
  $('listaDisp').replaceChildren(...gente.map(j => { const c = novo('div', '', 'cartaoDisp'), e = novo('div', '', 'escolhas'); c.style.setProperty('--j', j.cor); e.append(...[...new Set([...l, j.disp])].map(d => { const b = botao(Ctl.nomeDisp(d), () => { j.disp = d; if (d[0] === 'c') C.ultimo = d; C.espera = true; Ctl.treme(200); Som.clique(); pintaControles(); }); b.dataset.d = j.id + d; b.setAttribute('aria-pressed', j.disp === d); return b; })); c.append(novo('b', `J${j.id + 1} · ${j.nome}`), e); return c; }));
  if (!gente.length) $('listaDisp').append(novo('p', 'No menu, qualquer aparelho funciona. Na pausa da partida dá para escolher o de cada pessoa.'));
  const n = Ctl.pads(); $('padsMsg').textContent = n.length ? `${pl(n.length, 'controle')} encontrado${n.length > 1 ? 's' : ''}. Como é um de cada vez, todos podem usar o mesmo aparelho.` : 'Ligue um controle e aperte qualquer botão nele.'; $('configurar').disabled = !n.length; if (f) $('listaDisp').querySelector(`[data-d="${f}"]`)?.focus();
}
let cfg = null;
$('configurar').onclick = () => { const g = Ctl.pads()[0]; if (!g) return; cfg = { g, i: 0, m: Ctl.mapaDe(g), solta: true }; pintaCfg(); abre('cfg', $('configurar')); };
const pintaCfg = () => { if (cfg.i >= Ctl.PEDE.length) { Ctl.guardaMapa(cfg.g, cfg.m); volta(); aviso('Botões guardados.'); return; } $('cfgTxt').textContent = `Aperte o botão para: ${Ctl.PEDE[cfg.i][1]}`; };
$('cfgPula').onclick = () => { cfg.i++; cfg.solta = true; pintaCfg(); }; $('cfgPadrao').onclick = () => { Ctl.guardaMapa(cfg.g, null); volta(); aviso('Botões de volta ao padrão.'); };
addEventListener('gamepadconnected', () => { if (!$('controles').hidden) pintaControles(); });
addEventListener('gamepaddisconnected', e => { if (!$('controles').hidden) pintaControles(); const d = 'c' + e.gamepad.index, j = ligada() && P.js.find(j => !j.bot && j.disp === d); if (j) { if (!pausado) pausa(`O controle do J${j.id + 1} desligou. Ligue de novo ou escolha outro aparelho.`); } else if (C.ultimo === d) { C.ultimo = 'tm'; if (ligada()) pausa('O controle desligou. Pode continuar pelo teclado.'); } });
function pintaComo() { const t = novo('table'), l = [['Teclado e mouse', 'tm'], ...Ctl.pads().map(g => [Ctl.nomeDisp('c' + g.index), 'c' + g.index])]; const tr = novo('tr'); tr.append(novo('th', 'Ação'), ...l.map(x => novo('th', x[0]))); t.append(tr); for (const [a, v] of Ctl.ACOES) { const r = novo('tr'); r.append(novo('td', v), ...l.map(x => novo('td', Ctl.legenda(x[1])?.[a] || ''))); t.append(r); } $('tabelaBotoes').replaceChildren(t, novo('p', 'No toque: puxe para trás em qualquer lugar da tela e solte. Quanto mais puxar, mais forte. Para desistir, volte o dedo ao começo.')); }

// --- replays ---
const NM = { triangulo: 'Triângulo', borroca: 'Borroca', cai: 'Cai' };
function reve(l, de) { const eram = pilha.map(p => p.id); for (const p of pilha) $(p.id).hidden = true; $('menu').hidden = true; const guardado = de === 'replays', eraP = P; if (guardado) mundo.monta(l.cena); Rep.abreReprodutor(l, () => { if (guardado && P === eraP) monta(P); const c = eram.at(-1); if (c) { $(c).hidden = false; foca($(c).querySelector('.forte, button')); } }); }
async function pintaReplays() { const l = await Rep.listaReplays(), c = $('listaReplays'); if (!l.length) return c.replaceChildren(novo('p', 'Nenhum replay guardado. Depois de uma boa jogada, abra Ver replay na pausa e toque em Guardar no jogo.')); c.replaceChildren(...l.map(r => { const f = novo('div', '', 'ficha'), d = novo('div'); d.append(novo('b', r.titulo), novo('p', r.abre ? `${NM[r.cena.modo]}, ${new Date(r.quando).toLocaleDateString('pt-BR')}, ${Math.round(r.segundos)} s` : 'Feito em uma versão antiga do jogo')); const v = botao('Ver', async () => { const q = await Rep.pegaReplay(r); q ? reve(q, 'replays') : aviso('Este replay não abriu.'); }, 'forte'); v.disabled = !r.abre; f.append(d, v, botao('Apagar', () => pergunta('Apagar este replay?', r.titulo, 'Cancelar', 'Apagar', async () => { await Rep.apagaReplay(r.id); pintaReplays(); }))); return f; })); }
function pintaJogadas() { $('listaJogadas').replaceChildren(...[...Rep.lances].reverse().map(l => botao(l.titulo, () => reve(l, 'jogadas')))); }
const seg = s => `0:${String(Math.floor(s)).padStart(2, '0')}`; let quieto = 0;
$('rpVels').append(...Rep.VELS.map(v => { const b = botao(String(v).replace('.', ',') + 'x', () => Rep.controla.vel(v)); b.dataset.v = v; return b; }));
function pintaReprodutor(dt) {
  const r = Rep.rep?.modo === 'reprodutor' ? Rep.rep : null, s = $('reprodutor'); if (!r) { s.hidden = true; $('gravando').hidden = $('gravando').hidden || !video; return; }
  if (s.hidden) { s.hidden = false; quieto = 0; $('rpMsg').textContent = ''; $('rpTitulo').textContent = r.l.titulo || 'Replay'; $('rpVideo').hidden = !Rep.formatoVideo(); $('rpToca').focus(); }
  const T = r.fim - r.de, p = (r.k - r.de) / T, vai = r.toca && !r.segura; quieto = r.toca && !r.video ? quieto + dt : 0; s.classList.toggle('some', quieto > 3 || !!r.video);
  if (!r.video) { $('rpLinha').value = Math.round(p * 1000); $('rpLance').style.left = `calc(8px + (100% - 16px) * ${(r.l.bate - r.de) / T})`; } else $('gvB').value = r.video.andou;
  const tx = `${seg((r.k - r.de) / r.l.hz)} de ${seg(T / r.l.hz)}`; if ($('rpTempo').textContent !== tx) $('rpTempo').textContent = tx; const n = vai ? 'Pausar' : 'Tocar'; if ($('rpToca').dataset.n !== n) { $('rpToca').dataset.n = n; $('rpToca').setAttribute('aria-label', n); $('rpToca').querySelector('path').setAttribute('d', vai ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 3l15 9-15 9z'); }
  for (const b of $('rpVels').children) b.setAttribute('aria-pressed', +b.dataset.v === r.vel);
}
$('rpToca').onclick = () => Rep.controla.toca(); $('rpComeco').onclick = () => Rep.controla.comeco(); $('rpSai').onclick = () => Rep.fechaReplay(); $('rpLinha').oninput = e => Rep.controla.linha(e.target.value / 1000);
$('rpGuarda').onclick = async () => { $('rpMsg').textContent = { ok: 'Guardado em Meus replays', cheio: 'Você já tem 20 replays. Apague um para guardar outro.', erro: 'Este navegador não está guardando. Salve o vídeo.' }[await Rep.guardaReplay(Rep.rep.l)]; };
let video = null;
$('rpVideo').onclick = async () => { Som.ligaSom(); video = null; $('gvT').textContent = 'Gravando o vídeo'; $('gvP').textContent = 'Não saia desta tela.'; $('gvB').hidden = false; $('gvSalva').hidden = $('gvManda').hidden = true; $('gvFecha').textContent = 'Cancelar'; $('gravando').hidden = false; $('gvFecha').focus();
  const f = await Rep.gravaVideo({ tela: $('tela'), som: Som.audio(), enfeita: (c, l, a) => { c.font = `${Math.round(a * .045)}px "Titan One", sans-serif`; c.fillStyle = '#ffd452'; c.strokeStyle = '#14264a'; c.lineWidth = a * .008; c.strokeText('Peteca', a * .03, a * .965); c.fillText('Peteca', a * .03, a * .965); } });
  if (!f) { $('gravando').hidden = true; if (Rep.rep) $('rpMsg').textContent = 'A gravação foi cancelada.'; return; } video = f; $('gvT').textContent = 'Vídeo pronto'; $('gvP').textContent = f.type.includes('webm') ? 'Alguns aplicativos podem não abrir este vídeo.' : ''; $('gvB').hidden = true; $('gvSalva').hidden = false; $('gvManda').hidden = !Rep.podeCompartilhar(f); $('gvFecha').textContent = 'Fechar'; $('gvSalva').focus(); };
$('gvSalva').onclick = () => Rep.salvaArquivo(video); $('gvManda').onclick = () => Rep.compartilha(video); $('gvFecha').onclick = () => { Rep.rep?.video?.cancela(); $('gravando').hidden = true; };
const seguro = { lado: 0, t: 0 };
function aperta(l) { if (seguro.lado) return; seguro.lado = l; seguro.t = setTimeout(() => { seguro.t = 0; if (Rep.rep) Rep.controla.segura(l); }, 350); }
function soltaR() { if (!seguro.lado) return; const l = seguro.lado; seguro.lado = 0; if (seguro.t) { clearTimeout(seguro.t); seguro.t = 0; if (Rep.rep) Rep.controla.pula(l); } else if (Rep.rep) Rep.controla.segura(0); }
for (const [id, l] of [['rpVolta', -1], ['rpAvanca', 1]]) { $(id).onpointerdown = e => { $(id).setPointerCapture?.(e.pointerId); aperta(l); }; $(id).onpointerup = $(id).onpointercancel = soltaR; $(id).onclick = e => { if (e.detail === 0) Rep.controla.pula(l); }; }
{ let x0 = null, andou = 0; const s = $('reprodutor'); s.addEventListener('pointerdown', e => { quieto = 0; if (e.target === s) { x0 = e.clientX; andou = 0; } }); s.addEventListener('pointermove', e => { quieto = 0; if (x0 !== null && Rep.rep) { Rep.rep.giro += (e.clientX - x0) * .008; andou += Math.abs(e.clientX - x0); x0 = e.clientX; } }); addEventListener('pointerup', () => { if (x0 !== null && andou < 6 && Rep.rep && !Rep.rep.video) Rep.controla.toca(); x0 = null; }); }
addEventListener('blur', soltaR);

// ---------- tema ----------
const raiz = document.documentElement, escuro = () => raiz.dataset.tema === 'escuro';
const pintaTema = () => { for (const b of $$('.tema')) b.textContent = escuro() ? 'Modo claro' : 'Modo escuro'; };
for (const b of $$('.tema')) b.onclick = () => { raiz.dataset.tema = escuro() ? 'claro' : 'escuro'; poe('tema', raiz.dataset.tema); pintaTema(); mundo.tema(escuro()); };

// ---------- Tito Games ----------
const PORTAL = 'https://enosgomes.github.io/tito-games/', noApp = /; wv\)/.test(navigator.userAgent), CASA = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8M6 9v11h12V9M10 20v-6h4v6"/></svg>';
for (const l of $$('[data-tito], .tela > header')) { const b = botao('', null, 'tito'), so = l.dataset.tito === 'desenho'; b.innerHTML = CASA + (so ? '' : '<span>Tito Games</span>'); b.setAttribute('aria-label', 'Ir para o Tito Games'); if (so) b.tabIndex = -1; l.append(b); }
for (const b of $$('.tito')) { b.hidden = noApp; b.onclick = () => { const vai = () => { location.href = PORTAL; }; if (!ligada() || P.fase === 'fim') return vai(); const era = pausado; if (!era) { pausa(); } pergunta('Ir para o Tito Games?', avisoSair() + ' Suas tampinhas e compras continuam guardadas.', 'Continuar jogando', 'Ir para o Tito Games', () => { salvaBolsas(false); vai(); }, () => { if (!era) continua(); }); }; }

// ---------- teclado e controle nos menus ----------
const aberta = () => !$('pergunta').hidden ? $('pergunta') : !$('gravando').hidden ? $('gravando') : !$('reprodutor').hidden ? $('reprodutor') : pilha.length ? $(pilha.at(-1).id) : !$('menu').hidden ? $('menu') : null;
function anda(dir) {
  const c = aberta(); if (!c) return; const f = document.activeElement, dentro = c.contains(f); if (dentro && f.type === 'range' && (dir === 'esq' || dir === 'dir')) { f.value = +f.value + (dir === 'dir' ? 1 : -1) * +f.step * (f.max - f.min > 60 && +f.step === 1 ? 3 : 1); f.dispatchEvent(new Event('input')); f.dispatchEvent(new Event('change')); return; }
  const l = [...c.querySelectorAll('button, input, textarea')].filter(e => !e.disabled && e.offsetParent !== null); if (!l.length) return; if (!dentro) return l[0].focus(); const r = f.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let m = null, nm = 1e9;
  for (const e of l) { if (e === f) continue; const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, [a, b] = dir === 'cima' ? [-dy, dx] : dir === 'baixo' ? [dy, dx] : dir === 'esq' ? [-dx, dy] : [dx, dy]; if (a < 8) continue; const lado = dir === 'cima' || dir === 'baixo' ? Math.max(0, Math.abs(b) - (q.width + r.width) / 2) : Math.max(0, Math.abs(b) - (q.height + r.height) / 4) * 4, n = a + lado * 2 + Math.abs(b) * .15; if (n < nm) { nm = n; m = e; } } if (m) { m.focus(); m.scrollIntoView({ block: 'nearest' }); Som.anda(); }
}
function recua() { if (!$('pergunta').hidden) return $('pgNao').click(); if (!$('gravando').hidden) return $('gvFecha').click(); if (Rep.rep) return Rep.rep.modo === 'auto' ? Rep.pulaReplay() : Rep.fechaReplay(); const c = pilha.at(-1)?.id; if (c === 'aposta') return pausa(); if (c === 'pausa') return continua(); if (c === 'fim') return; if (c) volta(); }
addEventListener('keydown', e => {
  if (!$('carregando').hidden) return; const r = Rep.rep; if (r?.modo === 'auto') { e.preventDefault(); if (!e.repeat) Rep.pulaReplay(); return; }
  if (r && $('pergunta').hidden && $('gravando').hidden) { quieto = 0; const l = { ArrowLeft: -1, ArrowRight: 1 }[e.code], b = e.target.closest?.('button'); if (l) aperta(l); else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') Rep.controla.outraVel(e.code === 'ArrowUp' ? 1 : -1); else if (e.code === 'Space' && !e.repeat && (!b || b.id === 'rpToca')) Rep.controla.toca(); else if (e.code === 'Home') Rep.controla.comeco(); else if (e.code === 'Escape') Rep.fechaReplay(); else return; e.preventDefault(); return; }
  const c = aberta(); if (c) { if (e.code === 'Escape') { e.preventDefault(); return recua(); } if (e.target.matches?.('input:not([type=range]), textarea') && !/ArrowUp|ArrowDown/.test(e.code)) return; const d = { ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esq', ArrowRight: 'dir' }[e.code]; if (d) { e.preventDefault(); if (C.ultimo === 'toque') C.ultimo = 'tm'; anda(d); } return; }
  if (!ligada() || e.repeat) return; if (e.code === 'Escape' || e.code === 'KeyP') pausa(); if (e.code === 'KeyV') outroZoom();
});
addEventListener('keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') soltaR(); if (Rep.rep && e.code === 'Space') e.preventDefault(); });
addEventListener('pointerdown', () => { if (Rep.rep?.modo === 'auto') Rep.pulaReplay(); });
let repete = null;
function lePads(dt) {
  if (cfg) { const b = Ctl.botaoCru(); Ctl.apertos(); if (!b) cfg.solta = false; else if (!cfg.solta) { cfg.m[Ctl.PEDE[cfg.i][0]] = b.i; cfg.i++; cfg.solta = true; Som.clique(); pintaCfg(); } return; }
  const l = Ctl.apertos(); if (repete && (repete.t -= dt) <= 0) { repete.t = .11; if (aberta() && Rep.rep?.modo !== 'reprodutor') anda(repete.d); }
  for (const a of l) {
    if (a[0] === '-') { if (repete?.d === a.slice(1)) repete = null; if (a === '-lb' || a === '-rb') soltaR(); continue; } if (a === 'algum') { Som.ligaSom(); if (C.ultimo[0] !== 'c') { const g = Ctl.pads()[0]; if (g) { C.ultimo = 'c' + g.index; C.mudou(); } } if (Rep.rep?.modo === 'auto') Rep.pulaReplay(); quieto = 0; continue; } if (Rep.rep?.modo === 'auto' || !$('carregando').hidden) continue;
    if (Rep.rep && $('gravando').hidden) { if (a === 'lb') aperta(-1); if (a === 'rb') aperta(1); if (a === 'lt') Rep.controla.outraVel(-1); if (a === 'rt') Rep.controla.outraVel(1); if (a === 'y') Rep.controla.comeco(); }
    if (aberta()) { if (['cima', 'baixo', 'esq', 'dir'].includes(a)) { anda(a); repete = { d: a, t: .4 }; } if (a === 'ok') { const f = document.activeElement; if (f && aberta().contains(f)) f.click(); else anda('baixo'); C.espera = true; } if (a === 'volta') recua(); if (a === 'pausa' && pilha.at(-1)?.id === 'pausa') continua(); }
    else if (ligada()) { if (a === 'pausa') pausa(); if (a === 'cam') outroZoom(); }
  }
}
Ctl.ligaControles($('tela'), () => ligada() && !pausado && !Rep.rep && !pilha.length);
for (const [id, k] of [['tEsq', 'esq'], ['tDir', 'dir'], ['tZoa', 'zoa']]) { const b = $(id); b.onpointerdown = e => { b.setPointerCapture?.(e.pointerId); C.botao[k] = true; if (C.ultimo !== 'toque') { C.ultimo = 'toque'; pintaAjuda(); } }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { C.botao[k] = false; }; b.oncontextmenu = e => e.preventDefault(); }

// ---------- abrir ----------
mundo.respira = respira; pintaTema(); pintaBotoes();
const ok = await carregando('Batendo a terra...', [() => mundo.constroi(), () => { mundo.tema(escuro()); tamanho(); }, () => { const v = +le('vaga', 1); const lista = Save.vagas(), o = lista.find(x => x.vaga === v && x.d) || lista.find(x => x.d); if (o) usaVaga(o.vaga); comecaDemo(); }, async () => { mundo.r.compile(mundo.cena, mundo.cam); quadroJogo(0); }], 0);
if (ok) { menu(); requestAnimationFrame(t => { antes = t; gira(t); }); }
if (new URLSearchParams(location.search).has('teste')) Object.assign(window, { T: { get P() { return P; }, get demo() { return demo; }, get rep() { return Rep.rep; }, Rep, mundo, conf, op, C, get S() { return S; }, comecaPartida, quadroJogo, para: () => { laco = false; }, anda: () => { laco = true; }, usaVaga, pilha, abre, paraMenu, get giroCam() { return giroCam; }, mostraFim, Cofre } });
