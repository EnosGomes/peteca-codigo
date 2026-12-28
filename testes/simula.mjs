// Partidas só de bots, sem tela. node testes/simula.mjs
import { Partida, NIVEIS, alcance, V_MAX, distTri } from '../js/regras.js';
const N = +process.argv[2] || 300, DT = 1 / 120;
const jog = niveis => niveis.map((nivel, i) => ({ nome: 'B' + i, bot: true, nivel, bolsa: Array(4 + (i * 7) % 20).fill('verde').concat('azul'), jogadeira: 'azul' }));
function joga(modo, niveis, s, op) {
  const js = jog(niveis), antes = js.reduce((a, j) => a + j.bolsa.length, 0), p = new Partida(modo, js, op, s), c = {};
  let k = 0; while (p.fase !== 'fim' && k < 120 * 1800) { p.passo(DT); for (const e of p.eventos) c[e.t] = (c[e.t] || 0) + 1; p.eventos.length = 0; k++; }
  const depois = p.js.reduce((a, j) => a + j.bolsa.length, 0);
  if (p.fase !== 'fim') throw Error(`TRAVOU ${modo} semente ${s} fase ${p.fase} jogadas ${p.jogadas}`);
  if (antes !== depois) throw Error(`petecas sumiram ${modo} ${s}: ${antes} -> ${depois}`);
  if (modo !== 'triangulo' && p.vivos.length !== 1) throw Error('sobrou mais de um');
  if (p.bolas.some(b => !Number.isFinite(b.x + b.z))) throw Error('NaN');
  return { p, c, t: k * DT };
}
console.log('alcance máximo', (alcance(V_MAX) * .2).toFixed(1), 'm');
for (const modo of ['triangulo', 'borroca', 'cai']) {
  for (const [a, b] of [['medio', 'medio'], ['medio', 'facil'], ['dificil', 'medio']]) {
    let v = 0, tot = 0, t = 0, jg = 0, max = 0;
    for (let s = 1; s <= N; s++) { const inv = s % 2, r = joga(modo, inv ? [b, a] : [a, b], s * 7919); const w = r.p.vencedores; if (w.length === 1) { tot++; if (w[0] === (inv ? 1 : 0)) v++; } t += r.t; jg += r.p.jogadas; max = Math.max(max, r.t); }
    console.log(modo.padEnd(10), `${a} x ${b}`.padEnd(18), (100 * v / tot).toFixed(0) + '%', 'tempo', (t / N).toFixed(0) + 's', 'máx', max.toFixed(0) + 's', 'jogadas', (jg / N).toFixed(1));
  }
  const c = {}; let t = 0, prim = 0, jg = 0;
  for (let s = 1; s <= N; s++) { const r = joga(modo, ['medio', 'medio', 'medio', 'medio'], s * 131, { ganhaAcertada: s % 2 > 0 }); t += r.t; jg += r.p.jogadas; if (r.p.vencedores.includes(r.p.ordem[0])) prim++; for (const k in r.c) c[k] = (c[k] || 0) + r.c[k] / N; }
  console.log('  4 jogadores', (t / N).toFixed(0) + 's', 'jogadas', (jg / N).toFixed(0), 'o 1º vence', (100 * prim / N).toFixed(0) + '%', Object.entries(c).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
}
void NIVEIS; void distTri;
