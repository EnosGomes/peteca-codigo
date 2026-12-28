// Loja: tampinhas ganhas jogando. Tudo só visual.
export const TIPOS = { // desenho de cada peteca. f: forma (gato = vidro com miolo, leite = opaca riscada, aco)
  verde: { nome: 'Verdinha', f: 'gato', c: '#3f9d4a', m: '#e8f7b0' }, azul: { nome: 'Azulzinha', f: 'gato', c: '#3e7fd0', m: '#ffffff' },
  ambar: { nome: 'Âmbar', f: 'gato', c: '#d98a1f', m: '#fff0b8' }, vinho: { nome: 'Vinho', f: 'gato', c: '#a02a4a', m: '#ffc2cf' },
  leite: { nome: 'Leitosa', f: 'leite', c: '#f4efe2', m: '#7fb2d8' }, cinza: { nome: 'Fumaça', f: 'gato', c: '#7d8791', m: '#22272c' },
  fogo: { nome: 'Fogueira', f: 'leite', c: '#e23b1a', m: '#ffd23f' }, azulejo: { nome: 'Azulejo', f: 'leite', c: '#ffffff', m: '#1f57b5' },
  jucara: { nome: 'Juçara', f: 'leite', c: '#4a1a55', m: '#a35bb8' }, reggae: { nome: 'Radiola', f: 'faixa', c: '#d8291f', m: '#ffd21f', n: '#1d8a3a' },
  mare: { nome: 'Maré', f: 'gato', c: '#17a5a0', m: '#0d3f73' }, boi: { nome: 'Boi de fita', f: 'faixa', c: '#17141f', m: '#ffd23f', n: '#d6307f' },
};
export const COMUNS = ['verde', 'azul', 'ambar', 'vinho', 'leite', 'cinza'];
export const CAPITAES = {
  sol: { f: 'leite', c: '#ffc629', m: '#ff7a1a' }, sangue: { f: 'leite', c: '#d5232b', m: '#ffffff' }, ceu: { f: 'leite', c: '#1d6fe0', m: '#ffffff' }, mato: { f: 'leite', c: '#1f9a4c', m: '#eaff9a' },
  caroco: { f: 'leite', c: '#7b4a22', m: '#d8a566' }, rolima: { f: 'aco', c: '#dfe5ea', m: '#dfe5ea' }, siri: { f: 'faixa', c: '#ff6a3c', m: '#ffe2c4', n: '#b32a12' }, lua: { f: 'leite', c: '#dfe6f7', m: '#8fa0c8' },
  bumba: { f: 'faixa', c: '#17141f', m: '#ff3f8f', n: '#ffd23f' }, ouro: { f: 'aco', c: '#ffc74a', m: '#ffc74a' }, serpente: { f: 'gato', c: '#0f7d5b', m: '#ffe14a' },
};
export const RASTROS = { nenhum: null, terra: ['#e29a5c', '#c4713a'], confete: ['#ff3f6e', '#ffd23f', '#2fb8ff', '#46d07a'], fogo: ['#ff5a1f', '#ffd23f'], fita: ['#d8291f', '#ffd21f', '#1d8a3a'] };
export const ITENS = {
  'capitao:sol': { nome: 'Sol do meio-dia', frase: 'O primeiro capitão de todo mundo.' }, 'capitao:sangue': { nome: 'Encarnado', frase: 'Vermelho que ninguém confunde.' },
  'capitao:ceu': { nome: 'Céu de junho', frase: 'Azul lavado de chuva.' }, 'capitao:mato': { nome: 'Mato fechado', frase: 'Some na grama, brilha na terra.' },
  'capitao:caroco': { nome: 'Caroço de tucum', preco: 80, frase: 'Achado no quintal da vó.' }, 'capitao:siri': { nome: 'Siri', preco: 120, frase: 'Anda de lado, acerta de frente.' },
  'capitao:lua': { nome: 'Lua cheia', preco: 150, frase: 'Para jogar até a mãe chamar.' }, 'capitao:rolima': { nome: 'Bilha de rolimã', preco: 250, frase: 'Veio do carrinho quebrado.' },
  'capitao:serpente': { nome: 'Olho da Serpente', preco: 350, frase: 'Dizem que ela dorme embaixo da ilha.' }, 'capitao:bumba': { nome: 'Couro do boi', preco: 500, frase: 'Bordado de fita e miçanga.' },
  'capitao:ouro': { nome: 'Pingo de ouro', preco: 700, frase: 'Ninguém empresta esse.' },
  'rastro:nenhum': { nome: 'Sem rastro', frase: 'Só a poeira do chão.' }, 'rastro:terra': { nome: 'Poeirão', preco: 60, frase: 'Levanta terra por onde passa.' },
  'rastro:confete': { nome: 'Papel picado', preco: 200, frase: 'Carnaval fora de época.' }, 'rastro:fita': { nome: 'Fitas da radiola', preco: 280, frase: 'Três cores no compasso.' }, 'rastro:fogo': { nome: 'Fogueira de São João', preco: 500, frase: 'Não tenta pular.' },
};
// saquinhos: dá para comprar de novo. As petecas vão para a coleção e podem ser perdidas no jogo
export const SACOS = { fogo: 90, azulejo: 90, jucara: 90, mare: 110, reggae: 140, boi: 140 };
export const NO_SACO = 5;
const LUGAR = 'peteca-cofre', PRESENTE = 100;
export const existe = c => Object.hasOwn(ITENS, c), preco = c => existe(c) ? ITENS[c].preco || 0 : 0;
function limpo(c) {
  const ganho = Number.isFinite(c?.ganho) ? Math.max(PRESENTE, Math.min(1e9, Math.floor(c.ganho))) : PRESENTE, sacos = {};
  for (const k in SACOS) { const n = c?.sacos?.[k]; if (Number.isInteger(n) && n > 0 && n < 1e6) sacos[k] = n; }
  return { ganho, tem: Array.isArray(c?.tem) ? [...new Set(c.tem.filter(i => preco(i) > 0))] : [], sacos };
}
export let cofre = limpo(); try { cofre = limpo(JSON.parse(localStorage.getItem(LUGAR))); } catch {}
const guarda = () => { try { localStorage.setItem(LUGAR, JSON.stringify(cofre)); } catch {} };
export const saldo = () => Math.max(0, cofre.ganho - cofre.tem.reduce((s, i) => s + preco(i), 0) - Object.entries(cofre.sacos).reduce((s, [k, n]) => s + SACOS[k] * n, 0));
export const tem = c => existe(c) && (!preco(c) || cofre.tem.includes(c));
export const ganha = n => { cofre.ganho += Math.max(0, Math.round(n) || 0); guarda(); };
export function compra(c) { if (!existe(c) || tem(c) || saldo() < preco(c)) return false; cofre.tem.push(c); guarda(); return true; }
export function compraSaco(k) { if (!Object.hasOwn(SACOS, k) || saldo() < SACOS[k]) return false; cofre.sacos[k] = (cofre.sacos[k] || 0) + 1; guarda(); return true; }
export const rende = (boas, ganhou, nivel) => Math.round((25 + (ganhou ? 25 : 0) + boas) * ({ facil: .8, dificil: 1.3 }[nivel] || 1));
