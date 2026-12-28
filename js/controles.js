// Teclado, mouse, toque e controles viram a mesma entrada. As regras nunca sabem qual é.
export const ACOES = [['gira', 'mira'], ['joga', 'joga (segure)'], ['cancela', 'desiste do tiro'], ['fina', 'mira fina (segure)'], ['zoa', 'zoa (segure)'], ['cam', 'câmera'], ['pausa', 'pausa']];
const TECLAS = { esq: ['ArrowLeft', 'KeyA'], dir: ['ArrowRight', 'KeyD'], joga: ['Space', 'KeyF'], cancela: ['KeyC', 'Backspace'], fina: ['ShiftLeft', 'ShiftRight'], zoa: ['KeyE', 'KeyU', 'KeyX'], cam: ['KeyV'], pausa: ['Escape', 'KeyP'] };
const LEG_T = { gira: 'Mouse ou ← →', joga: 'Clique ou Espaço', cancela: 'C', fina: 'Shift', zoa: 'E', cam: 'V', pausa: 'Esc' };
export const pads = () => { try { return [...(navigator.getGamepads?.() || [])].filter(g => g?.connected && g.index < 4); } catch { return []; } };
export const marcaDe = g => /045e|xbox|xinput/i.test(g.id) ? 'Xbox' : /054c|playstation|dualshock|dualsense|wireless controller/i.test(g.id) ? 'PlayStation' : /057e|nintendo|switch|joy-?con|pro controller/i.test(g.id) ? 'Nintendo' : 'Controle';
const BOTOES = { Xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'], PlayStation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options'], Nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+'], Controle: ['A ✕', 'B ○', 'X □', 'Y △', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start'] };
export const PADRAO_PAD = { joga: 0, cancela: 1, fina: 4, zoa: 6, cam: 5, pausa: 9 };
export const PEDE = [['joga', 'Jogar a peteca'], ['cancela', 'Desistir do tiro'], ['fina', 'Mira fina'], ['zoa', 'Zoar'], ['cam', 'Trocar a câmera'], ['pausa', 'Pausar']];
let mapas = {}; try { mapas = JSON.parse(localStorage.getItem('peteca-botoes')) || {}; } catch {}
export const mapaDe = g => { const m = mapas[g.id], r = { ...PADRAO_PAD }; if (m) for (const k in r) if (Number.isInteger(m[k]) && m[k] >= 0 && m[k] < 20) r[k] = m[k]; return r; };
export const guardaMapa = (g, m) => { if (m) mapas[g.id] = m; else delete mapas[g.id]; try { localStorage.setItem('peteca-botoes', JSON.stringify(mapas)); } catch {} };
export const nomeBotao = (g, i) => BOTOES[marcaDe(g)][i] || (i === 10 ? 'L3' : i === 11 ? 'R3' : 'Botão ' + (i + 1));
export const nomeDisp = d => d === 'todos' ? 'Qualquer aparelho' : d === 'tm' ? 'Teclado e mouse' : d === 'toque' ? 'Toque na tela' : (g => g ? `${marcaDe(g)} ${+d[1] + 1}` : `Controle ${+d[1] + 1} (desligado)`)(pads().find(p => p.index === +d[1]));
export const temToque = () => navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches;
export const aparelhos = () => ['todos', 'tm', ...(temToque() ? ['toque'] : []), ...pads().map(g => 'c' + g.index)];
export function legenda(d) { if (d === 'toque') return null; if (d[0] === 'c' && d !== 'cel') { const g = pads().find(p => p.index === +d[1]); if (!g) return null; const m = mapaDe(g), r = { gira: 'Alavanca' }; for (const k in m) r[k] = nomeBotao(g, m[k]); return r; } return LEG_T; }

export function ehMovel(ua = navigator.userAgent, toques = navigator.maxTouchPoints, grosso = matchMedia('(pointer: coarse)').matches) {
  if (/TV|Tizen|Web0S|webOS|BRAVIA|AFT[A-Z]|CrKey|Xbox|PlayStation/i.test(ua)) return false;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (/Macintosh/.test(ua) && toques > 1) return true;
  return grosso && toques > 0;
}
const tec = new Set(), mouse = { x: 0, y: 0, baixo: false, mexeu: false, gira: 0 }, dedo = { id: null, x0: 0, y0: 0, x: 0, y: 0, solto: false }, botao = { zoa: false, esq: false, dir: false };
export const C = { ultimo: ehMovel() ? 'toque' : 'tm', mouse, dedo, botao, espera: false };
export const limpaTudo = () => { tec.clear(); mouse.baixo = false; dedo.id = null; dedo.solto = false; for (const k in botao) botao[k] = false; };
const usa = d => { if (C.ultimo !== d) { C.ultimo = d; C.mudou?.(); } };
export function ligaControles(tela, jogando) {
  addEventListener('keydown', e => { if (!jogando()) return; if (e.target.matches?.('input,textarea')) return; if (!e.repeat) tec.add(e.code); usa('tm'); if (/Arrow|Space|Backspace/.test(e.code)) e.preventDefault(); if (/Arrow|KeyA|KeyD/.test(e.code)) mouse.mexeu = false; });
  addEventListener('keyup', e => tec.delete(e.code)); addEventListener('blur', limpaTudo);
  const pos = e => { const r = tela.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; };
  tela.addEventListener('contextmenu', e => e.preventDefault());
  tela.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { usa('tm'); [mouse.x, mouse.y] = pos(e); if (e.button === 0) { mouse.baixo = true; mouse.mexeu = true; } if (e.button === 2) { mouse.arrasta = e.clientX; } }
    else if (dedo.id === null) { usa('toque'); dedo.id = e.pointerId; dedo.x0 = dedo.x = e.clientX; dedo.y0 = dedo.y = e.clientY; dedo.solto = false; }
    try { tela.setPointerCapture(e.pointerId); } catch {}
  });
  tela.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (mouse.arrasta != null) { mouse.gira += (e.clientX - mouse.arrasta) * .006; mouse.arrasta = e.clientX; } else if (e.movementX || e.movementY) { mouse.mexeu = true; usa('tm'); } [mouse.x, mouse.y] = pos(e); }
    else if (e.pointerId === dedo.id) { dedo.x = e.clientX; dedo.y = e.clientY; }
  });
  const solta = e => { if (e.pointerType === 'mouse') { if (e.button === 0) mouse.baixo = false; if (e.button === 2) mouse.arrasta = null; } else if (e.pointerId === dedo.id) { dedo.id = null; dedo.solto = e.type === 'pointerup'; } };
  tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
}
// entrada de quem joga agora. disp: 'todos' ou um aparelho só
export function entrada(disp) {
  const s = { gira: 0, joga: false, cancela: false, fina: false, zoa: false, camGira: 0, mouse: false }, vale = d => disp === 'todos' || disp === d, T = a => TECLAS[a].some(c => tec.has(c));
  if (vale('tm')) { s.gira += (T('dir') ? 1 : 0) - (T('esq') ? 1 : 0); s.joga ||= T('joga') || mouse.baixo; s.cancela ||= T('cancela'); s.fina ||= T('fina'); s.zoa ||= T('zoa'); s.mouse = mouse.mexeu && C.ultimo === 'tm'; s.camGira += mouse.gira; }
  mouse.gira = 0;
  if (vale('toque') || C.ultimo === 'toque') { s.zoa ||= botao.zoa; s.camBotao = (botao.dir ? 1 : 0) - (botao.esq ? 1 : 0); }
  for (const g of pads()) if (vale('c' + g.index)) {
    const m = mapaDe(g), B = i => !!g.buttons[i]?.pressed || g.buttons[i]?.value > .4, eixo = v => Math.abs(v) < .2 ? 0 : (v - Math.sign(v) * .2) / .8, x = eixo(g.axes[0] || 0) + (B(15) ? 1 : 0) - (B(14) ? 1 : 0), rx = eixo(g.axes[2] || 0);
    if (x || Object.values(m).some(B)) { usa('c' + g.index); mouse.mexeu = false; }
    s.gira += x; s.joga ||= B(m.joga); s.cancela ||= B(m.cancela); s.fina ||= B(m.fina); s.zoa ||= B(m.zoa); s.camGira -= rx * .03;
  }
  s.gira = Math.max(-1, Math.min(1, s.gira));
  if (C.espera) { if (s.joga) { s.joga = false; } else C.espera = false; }
  return s;
}
export function treme(ms = 120, f = .5) { if (C.ultimo[0] === 'c') pads().find(g => g.index === +C.ultimo[1])?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: f, weakMagnitude: f })?.catch?.(() => {}); else if (C.ultimo === 'toque') try { navigator.vibrate?.(ms / 3); } catch {} }
// botões apertados agora, para os menus: devolve só o que acabou de apertar
const antes = {};
export function apertos() {
  const r = []; for (const g of pads()) { const a = antes[g.index] ||= {}, m = mapaDe(g), B = i => !!g.buttons[i]?.pressed || g.buttons[i]?.value > .4, x = g.axes[0] || 0, y = g.axes[1] || 0;
    const e = { cima: B(12) || y < -.6, baixo: B(13) || y > .6, esq: B(14) || x < -.6, dir: B(15) || x > .6, ok: B(0), volta: B(1), y: B(3), lb: B(4), rb: B(5), lt: B(6), rt: B(7), pausa: B(m.pausa), cam: B(m.cam), algum: g.buttons.some(b => b.pressed) };
    for (const k in e) { if (e[k] && !a[k]) r.push(k); else if (!e[k] && a[k]) r.push('-' + k); } antes[g.index] = e; } return r;
}
export const botaoCru = () => { for (const g of pads()) { const i = g.buttons.findIndex(b => b.pressed); if (i >= 0) return { g, i }; } return null; };
