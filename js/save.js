// Personagem salvo no navegador: 3 vagas, cópia de segurança e código para outro aparelho.
import { TIPOS, CAPITAES, RASTROS } from './cofre.js';
export const JOGO = 'peteca', VERSAO = 1, VAGAS = [1, 2, 3], MAIOR = 50000;
export const PELES = ['#5a3420', '#7d4a2c', '#a4663e', '#c98a5b', '#e4b088', '#f3cfae'];
export const CABELOS = ['curto', 'black', 'rabo', 'boné', 'cacheado', 'tranças'], CORES_CABELO = ['#1a1310', '#4a2b18', '#8a5a2a', '#c9974a'];
export const ROUPAS = ['#d8432f', '#2467c9', '#239a56', '#f2b51d', '#8a3fb0', '#f2f0e6', '#ee6aa0', '#1f2a44'];
export const NOVO = () => ({ nome: 'Tito', visual: { pele: 2, cabelo: 0, cor: 0, roupa: 0 }, petecas: { verde: 6, azul: 6, ambar: 3, vinho: 2, leite: 2, cinza: 1 }, jogadeira: 'verde', capitao: 'sol', rastro: 'nenhum', partidas: 0, vitorias: 0, tempo: 0 });
const SOBE = {};
const num = (v, min, max, senao) => Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : senao, int = (...a) => Math.floor(num(...a));
export const texto = (v, max, senao) => typeof v === 'string' && v.trim() ? [...v.replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, max).join('') || senao : senao;
export const conta = p => Object.values(p).reduce((a, n) => a + n, 0);
export const paraLista = p => Object.entries(p).flatMap(([t, n]) => Array(n).fill(t));
export const deLista = l => l.reduce((o, t) => (o[t] = (o[t] || 0) + 1, o), {});
export function limpo(d) {
  const n = NOVO(); if (!d || typeof d !== 'object') return n;
  const petecas = {}; if (d.petecas && typeof d.petecas === 'object') { for (const t in TIPOS) { const q = int(d.petecas[t], 0, 9999, 0); if (q) petecas[t] = q; } } else Object.assign(petecas, n.petecas);
  const v = d.visual || {};
  return { nome: texto(d.nome, 12, n.nome), visual: { pele: int(v.pele, 0, PELES.length - 1, 0), cabelo: int(v.cabelo, 0, CABELOS.length - 1, 0), cor: int(v.cor, 0, CORES_CABELO.length - 1, 0), roupa: int(v.roupa, 0, ROUPAS.length - 1, 0) }, petecas,
    jogadeira: petecas[d.jogadeira] ? d.jogadeira : Object.keys(petecas)[0] || 'verde', capitao: Object.hasOwn(CAPITAES, d.capitao) ? d.capitao : 'sol', rastro: Object.hasOwn(RASTROS, d.rastro) ? d.rastro : 'nenhum',
    partidas: int(d.partidas, 0, 1e9, 0), vitorias: int(d.vitorias, 0, 1e9, 0), tempo: num(d.tempo, 0, 1e9, 0) };
}
const chave = (vaga, copia) => `${JOGO}-save-${vaga}${copia ? '-copia' : ''}`;
const pegaTexto = k => { try { return localStorage.getItem(k); } catch { return null; } };
function abreTexto(t) {
  if (!t || t.length > MAIOR) return null;
  try {
    const s = JSON.parse(t); if (!Number.isInteger(s?.v) || s.v < 1 || !s.d || typeof s.d !== 'object') return null;
    if (s.v > VERSAO) return 'nova';
    let d = s.d; for (let v = s.v; v < VERSAO; v++) d = SOBE[v](d);
    return { d: limpo(d), quando: num(s.quando, 0, 1e14, 0) };
  } catch { return null; }
}
export function leVaga(vaga) {
  const t = pegaTexto(chave(vaga)), a = abreTexto(t);
  if (a === 'nova') return { estado: 'nova' };
  if (a) return { estado: 'boa', ...a };
  const c = abreTexto(pegaTexto(chave(vaga, true)));
  if (c && c !== 'nova') return { estado: 'recuperada', ...c };
  return { estado: t ? 'estragada' : 'vazia' };
}
export const vagas = () => VAGAS.map(vaga => ({ vaga, ...leVaga(vaga) }));
export const apaga = vaga => { try { localStorage.removeItem(chave(vaga)); localStorage.removeItem(chave(vaga, true)); } catch {} };
export function abreSave(vaga, aviso = () => {}) {
  const lido = leVaga(vaga); if (lido.estado === 'nova') return null;
  let quando = lido.quando || 0, sujo = false, morto = false, avisou = false, ultimo = '';
  const save = {
    vaga, estado: lido.estado, d: lido.d || NOVO(), mudou() { sujo = true; },
    guarda() {
      if (morto) return false;
      const d = JSON.stringify(limpo(save.d)); if (!sujo && d === ultimo) return true;
      try {
        const antes = localStorage.getItem(chave(vaga)), a = abreTexto(antes);
        if (a === 'nova' || a && a.quando > quando) { morto = true; aviso('outraAba'); return false; }
        const agora = Math.max(Date.now(), quando + 1);
        if (a) localStorage.setItem(chave(vaga, true), antes);
        localStorage.setItem(chave(vaga), JSON.stringify({ v: VERSAO, quando: agora, d: JSON.parse(d) }));
        quando = agora; ultimo = d; sujo = false; avisou = false; aviso('salvo'); return true;
      } catch { if (!avisou) { avisou = true; aviso('naoSalva'); } return false; }
    },
    fecha() { save.guarda(); morto = true; clearInterval(relogio); removeEventListener('pagehide', some); document.removeEventListener('visibilitychange', sai); removeEventListener('storage', outra); },
  };
  const some = () => { if (sujo) save.guarda(); }, sai = () => { if (document.visibilityState === 'hidden') some(); };
  const outra = e => { if (e.key === chave(vaga) && !morto) { morto = true; aviso('outraAba'); } };
  const relogio = setInterval(some, 30000);
  addEventListener('pagehide', some); document.addEventListener('visibilitychange', sai); addEventListener('storage', outra);
  try { navigator.storage?.persist?.().catch(() => {}); } catch {}
  return save;
}
export const paraCodigo = d => { const b = new TextEncoder().encode(JSON.stringify({ j: JOGO, v: VERSAO, quando: Date.now(), d: limpo(d) })); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export function deCodigo(c) {
  try {
    const s = String(c).replace(/\s/g, ''); if (!s || s.length > MAIOR * 1.4) throw 0;
    const t = new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0)));
    if (JSON.parse(t).j !== JOGO) return { erro: 'Este código é de outro jogo.' };
    const a = abreTexto(t);
    return a === 'nova' ? { erro: 'Atualize a página para usar este código.' } : a ? { d: a.d } : { erro: 'Este código está incompleto. Copie de novo.' };
  } catch { return { erro: 'Este código está incompleto. Copie de novo.' }; }
}
export function poeEm(vaga, d) { apaga(vaga); const s = abreSave(vaga); s.d = limpo(d); s.mudou(); const ok = s.guarda(); s.fecha(); return ok; }
