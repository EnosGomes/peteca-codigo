// A fita: fotos do jogo em números. O replay só desenha, nunca mexe nas regras.
export const JOGO = 'peteca', FORMATO = 1, HZ = 30, GUARDA = 10 * HZ, ANTES = 2.2 * HZ, DEPOIS = HZ, VELS = [.25, .5, 1, 2];
let H = null; // { foto, poe, efeito, cenaAtual, mostraSelo }
export const ligaReplay = h => { H = h; };
let fita = [], marcas = [], espera = null, sobra = 0;
export let lances = [], rep = null;
export function grava(dt) {
  if (rep) return; sobra += dt; if (sobra < 1 / HZ) return; sobra %= 1 / HZ;
  fita.push(H.foto());
  if (fita.length > GUARDA) { fita.shift(); for (const m of marcas) m.k--; marcas = marcas.filter(m => m.k >= 0); if (espera) espera.bate--; }
}
export const marca = (nome, dados = {}) => { if (!rep) marcas.push({ k: fita.length, nome, dados }); };
// chamar na batida; o título só se sabe quando as petecas param
export const bateu = () => { if (!espera) espera = { bate: Math.max(0, fita.length - 1) }; };
export const novaJogada = () => { espera = null; };
export function guardaLance(titulo) {
  const e = espera || { bate: fita.length - HZ }; espera = null; if (e.bate < 5 || fita.length < e.bate + 5) return false;
  lances.push({ titulo, bate: e.bate, fotos: fita.slice(), marcas: marcas.map(m => ({ ...m })), hz: HZ, quando: Date.now(), cena: H.cenaAtual() });
  if (lances.length > 5) lances.shift(); return true;
}
export const limpaFita = () => { espera = null; fita = []; marcas = []; sobra = 0; };
export const zeraReplay = () => { limpaFita(); lances = []; };
function abre(l, modo, aoFim) {
  l ||= lances.at(-1); if (!l || rep) return false;
  const ult = l.fotos.length - 1.01, de = modo === 'auto' ? Math.max(0, l.bate - ANTES) : 0;
  rep = { l, modo, de, fim: modo === 'auto' ? Math.min(ult, l.bate + 2.2 * HZ) : ult, k: de, vel: 1, toca: true, segura: 0, dura: 0, giro: 0, aoFim, video: null };
  H.mostraSelo(modo); vaiPara(modo === 'auto' ? de : Math.max(0, l.bate - ANTES)); return true;
}
export const comecaReplay = aoFim => abre(null, 'auto', aoFim);
export const abreReprodutor = (l, aoFim) => abre(l, 'reprodutor', aoFim);
function desenhaEm(salto) { const i = Math.floor(rep.k), f = rep.l.fotos; H.poe(f[i], f[i + 1] || f[i], rep.k - i, salto); }
export function vaiPara(k) { rep.k = Math.max(rep.de, Math.min(rep.fim, k)); desenhaEm(true); }
const velLance = falta => falta > .5 ? 1 : falta > -.35 ? .35 : .8;
export function passaReplay(dt) {
  const r = rep, hz = r.l.hz, antes = r.k; r.dura += dt;
  const auto = r.modo === 'auto' || r.video?.lenta, v = r.segura ? 2 * r.segura : !r.toca ? 0 : auto ? velLance((r.l.bate - r.k) / hz) : r.vel;
  if (!v) return;
  r.k = Math.max(r.de, Math.min(r.fim, r.k + dt * hz * v));
  if (v > 0 && !r.segura) for (const m of r.l.marcas) if (m.k > antes && m.k <= r.k) H.efeito(m.nome, m.dados, v);
  desenhaEm(false);
  if (r.k >= r.fim && v > 0) { if (r.modo === 'auto') return fechaReplay(); if (r.video) return r.video.termina(); if (!r.segura) r.toca = false; }
}
export function fechaReplay() { if (!rep) return; const { aoFim, video } = rep; video?.cancela(); rep = null; H.mostraSelo(''); aoFim?.(); }
export const pulaReplay = () => { if (rep?.modo === 'auto' && rep.dura > .4) fechaReplay(); };
export const controla = {
  toca() { if (!rep.toca && rep.k >= rep.fim - .02) vaiPara(rep.de); rep.toca = !rep.toca; },
  pula(lado) { vaiPara(rep.toca ? rep.k + lado * rep.l.hz : Math.round(rep.k) + lado); },
  segura(lado) { rep.segura = lado; }, vel(v) { rep.vel = v; },
  outraVel(d) { rep.vel = VELS[Math.max(0, Math.min(VELS.length - 1, VELS.indexOf(rep.vel) + d))]; },
  comeco() { vaiPara(rep.de); rep.toca = true; }, linha(p) { rep.toca = false; vaiPara(rep.de + p * (rep.fim - rep.de)); },
};
// ---------- vídeo ----------
const FORMATOS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const formatoVideo = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? '' : FORMATOS.find(f => MediaRecorder.isTypeSupported(f)) || '';
export function gravaVideo({ tela, som, lenta = true, enfeita }) {
  const tipo = formatoVideo(); if (!rep || rep.video || !tipo) return Promise.resolve(null);
  const e = Math.min(1, 1280 / Math.max(tela.width, tela.height)), par = n => Math.max(2, Math.round(n * e / 2) * 2);
  const c = document.createElement('canvas'); c.width = par(tela.width); c.height = par(tela.height);
  const x = c.getContext('2d', { alpha: false }), fluxo = c.captureStream(HZ); let ponte = null, base = null, vale = true, fechou = false;
  if (som) { ponte = som.ctx.createMediaStreamDestination(); som.saida.connect(ponte); fluxo.addTrack(ponte.stream.getAudioTracks()[0]); base = som.ctx.createConstantSource(); const g0 = som.ctx.createGain(); g0.gain.value = .0001; base.connect(g0).connect(ponte); base.start(); }
  const r = rep, volta = { k: r.k, vel: r.vel, de: r.de }, partes = [];
  return new Promise(ok => {
    let g; const sai = () => { if (document.hidden) video.cancela(); };
    const arruma = () => {
      if (fechou) return; fechou = true; document.removeEventListener('visibilitychange', sai);
      if (ponte) { som.saida.disconnect(ponte); base.stop(); } fluxo.getTracks().forEach(t => t.stop());
      if (rep === r) { r.video = null; r.de = volta.de; r.vel = volta.vel; r.toca = false; vaiPara(volta.k); }
      const b = vale && partes.length ? new Blob(partes, { type: tipo.split(';')[0] }) : null; ok(b?.size ? new File([b], nomeArquivo(tipo), { type: b.type }) : null);
    };
    const video = {
      lenta, andou: 0, quadro() { x.drawImage(tela, 0, 0, c.width, c.height); enfeita?.(x, c.width, c.height); video.andou = (r.k - r.de) / (r.fim - r.de); },
      termina() { if (video.fim) return; video.fim = true; r.toca = false; setTimeout(() => g.state !== 'inactive' && g.stop(), 250); },
      cancela() { vale = false; if (g && g.state !== 'inactive') g.stop(); else arruma(); },
    };
    try { g = new MediaRecorder(fluxo, { mimeType: tipo, videoBitsPerSecond: 6e6 }); } catch { vale = false; return arruma(); }
    g.ondataavailable = ev => { if (ev.data.size) partes.push(ev.data); }; g.onstop = arruma; g.onerror = () => { vale = false; arruma(); };
    document.addEventListener('visibilitychange', sai);
    r.de = Math.max(0, r.l.bate - ANTES); vaiPara(r.de); r.segura = 0; r.toca = true; r.video = video; g.start(500);
  });
}
const nomeArquivo = tipo => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${JOGO}-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${tipo.includes('mp4') ? 'mp4' : 'webm'}`; };
export function salvaArquivo(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export const podeCompartilhar = f => { try { return !!navigator.canShare?.({ files: [f] }); } catch { return false; } };
export const compartilha = f => navigator.share({ files: [f] }).catch(() => {});
// ---------- guardar no jogo ----------
const MAX_REPLAYS = 20;
const banco = () => new Promise((ok, nao) => { const p = indexedDB.open(`${JOGO}-replays`, 1); p.onupgradeneeded = () => { p.result.createObjectStore('lista', { keyPath: 'id' }); p.result.createObjectStore('fitas'); }; p.onsuccess = () => ok(p.result); p.onerror = p.onblocked = () => nao(p.error || new Error('ocupado')); });
async function noBanco(modo, faz) { const b = await banco(); try { return await new Promise((ok, nao) => { const t = b.transaction(['lista', 'fitas'], modo), q = faz(t.objectStore('lista'), t.objectStore('fitas')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => nao(t.error); }); } finally { b.close(); } }
const curto = (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v, passaPor = (dados, F) => new Response(new Blob([dados]).stream().pipeThrough(F)).arrayBuffer();
export const listaReplays = async () => { try { return (await noBanco('readonly', l => l.getAll())).sort((a, b) => b.quando - a.quando).map(r => ({ ...r, abre: r.formato === FORMATO })); } catch { return []; } };
export async function guardaReplay(l) {
  try {
    if ((await noBanco('readonly', x => x.count())) >= MAX_REPLAYS) return 'cheio';
    const t = JSON.stringify({ fotos: l.fotos, marcas: l.marcas }, curto), zip = typeof CompressionStream !== 'undefined', f = zip ? await passaPor(t, new CompressionStream('gzip')) : t, id = `${l.quando}-${Math.random().toString(36).slice(2, 8)}`;
    await noBanco('readwrite', (a, b) => { a.put({ id, formato: FORMATO, titulo: l.titulo, quando: l.quando, hz: l.hz, bate: l.bate, segundos: l.fotos.length / l.hz, cena: l.cena, zip }); b.put(f, id); }); return 'ok';
  } catch { return 'erro'; }
}
export async function pegaReplay(item) {
  try { if (item.formato !== FORMATO) return null; const f = await noBanco('readonly', (a, b) => b.get(item.id)), t = item.zip ? new TextDecoder().decode(await passaPor(f, new DecompressionStream('gzip'))) : f, d = JSON.parse(t); return Array.isArray(d.fotos) && d.fotos.length > item.bate + 1 ? { ...item, ...d } : null; } catch { return null; }
}
export const apagaReplay = id => noBanco('readwrite', (a, b) => { a.delete(id); b.delete(id); }).then(() => true, () => false);
