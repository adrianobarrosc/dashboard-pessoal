/* ============ Meu Dashboard ============ */
'use strict';

const PAGES = 'https://adrianobarrosc.github.io';
const SESSAO = PAGES + '/Sessao/';
const NOTICIAS = PAGES + '/Noticias/';
const HOMILIA = PAGES + '/Homilia/';
const NOME = 'Adriano';
const RECIFE = { lat: -8.0539, lon: -34.8811, nome: 'Recife' };

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const pad = n => String(n).padStart(2, '0');
const chaveDia = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
async function pegarJSON(url, fresco = true) {
  const u = fresco ? url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now() : url;
  const r = await fetch(u, { cache: fresco ? 'no-store' : 'default' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
function relativo(iso) {
  const dias = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'ontem';
  return `há ${dias} dias`;
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const mesAno = d => cap(d.toLocaleDateString('pt-BR', { month: 'long' })) + ' de ' + d.getFullYear();
// Ajusta o número de linhas dos textos marcados com data-fit ao espaço que sobra no card
function encaixar(raiz = document) {
  raiz.querySelectorAll('[data-fit]').forEach(el => {
    el.style.webkitLineClamp = 'unset'; el.style.lineClamp = 'unset'; el.style.display = 'block';
    const h = el.clientHeight, lh = parseFloat(getComputedStyle(el).lineHeight) || 19;
    const n = Math.max(1, Math.floor((h + 1) / lh));
    el.style.display = ''; el.style.webkitLineClamp = n; el.style.lineClamp = n;
    const some = h < lh * 0.9;
    el.style.visibility = some ? 'hidden' : '';
    const rot = el.previousElementSibling;
    if (rot?.classList.contains('viver-rot')) rot.style.visibility = some ? 'hidden' : '';
  });
}
let encaixeT; addEventListener('resize', () => { clearTimeout(encaixeT); encaixeT = setTimeout(() => { encaixar(); if (typeof ultimoResumo !== 'undefined' && ultimoResumo) renderResumo(ultimoResumo); }, 150); });
document.fonts?.ready.then(() => { encaixar(); if (ultimoResumo) renderResumo(ultimoResumo); });
const fmtSeg = s => !isFinite(s) ? '0:00' : `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;

/* =========================================================
   Cores ao longo do dia: tons sóbrios que esquentam e escurecem
   à tarde e à noite, com filtro âmbar contra a luz azul
   ========================================================= */
const NOITE = { base1: '#120e0b', base2: '#1a140f', base3: '#080605', b1: '#3d2b1d', b2: '#33251d', b3: '#2e271d', b4: '#4a331d', bop: .40,
  txt: '#e8dccb', realce: '#d2a877', acento: '#b0704c', dourado: '#d4aa6c', rosa: '#c99a85', ok: '#b8c48e', filtro: 1 };
const PALETAS = [
  [0, NOITE],
  [5, { ...NOITE, filtro: .8 }],
  [6.5, { base1: '#171a20', base2: '#221f24', base3: '#0e0f13', b1: '#4a5468', b2: '#6a5560', b3: '#4d5c55', b4: '#7a6a52', bop: .5,
    txt: '#eeeef0', realce: '#a9c2d3', acento: '#c97a6e', dourado: '#dcc08e', rosa: '#d4a8a8', ok: '#a6d1b6', filtro: .25 }],
  [9, { base1: '#151b26', base2: '#1d2230', base3: '#0d1016', b1: '#3c5068', b2: '#4f4c5e', b3: '#3f5a55', b4: '#6a624f', bop: .55,
    txt: '#eef1f4', realce: '#9ec3d8', acento: '#c96a6a', dourado: '#d9bf8c', rosa: '#d6a3a8', ok: '#9fd3b4', filtro: 0 }],
  [15, null], // repete a anterior (dia)
  [17.5, { base1: '#1a1714', base2: '#262019', base3: '#0f0d0b', b1: '#5a4c3e', b2: '#634a44', b3: '#4c4c3d', b4: '#7d6040', bop: .5,
    txt: '#f0e9df', realce: '#d3b48a', acento: '#c3765c', dourado: '#dcb67c', rosa: '#d0a090', ok: '#b5cc9a', filtro: .35 }],
  [20, { base1: '#140f0c', base2: '#1e1611', base3: '#0a0807', b1: '#46321f', b2: '#3d2c22', b3: '#3a3226', b4: '#573b20', bop: .45,
    txt: '#ece2d3', realce: '#d6ac7a', acento: '#b9704c', dourado: '#d8ae70', rosa: '#cc9c88', ok: '#bcc590', filtro: .75 }],
  [22.5, NOITE],
  [24, NOITE],
];
PALETAS.forEach((p, i) => { if (!p[1]) p[1] = PALETAS[i - 1][1]; });
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbHex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function aplicarPaleta() {
  const q = new URLSearchParams(location.search).get('hora');          // ?hora=21 para pré-visualizar
  const d = new Date(), h = q !== null ? parseFloat(q) : d.getHours() + d.getMinutes() / 60;
  let i = PALETAS.findIndex(p => p[0] > h); if (i <= 0) i = 1;
  const [h0, a] = PALETAS[i - 1], [h1, b] = PALETAS[i];
  const t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
  const raiz = document.documentElement.style;
  for (const k of Object.keys(a)) {
    const v = typeof a[k] === 'number' ? (a[k] + (b[k] - a[k]) * t).toFixed(3)
      : rgbHex(hexRgb(a[k]).map((x, j) => x + (hexRgb(b[k])[j] - x) * t));
    raiz.setProperty('--' + k, v);
    if (k === 'txt') {
      const [r, g, bl] = hexRgb(v);
      raiz.setProperty('--txt2', `rgba(${r},${g},${bl},.70)`); raiz.setProperty('--txt3', `rgba(${r},${g},${bl},.48)`);
    }
    if (k === 'base1') document.querySelector('meta[name="theme-color"]')?.setAttribute('content', v);
  }
}
aplicarPaleta(); setInterval(aplicarPaleta, 2 * 60e3);

/* =========================================================
   Alternância dos cards (abas com barra de tempo)
   ========================================================= */
class Giro {
  constructor(card, aoMostrar) {
    this.abas = [...card.querySelectorAll('.abas button')];
    this.slides = [...card.querySelectorAll(':scope > .palco > .slide')];
    this.abas = [...card.querySelectorAll(':scope > .cab .abas button')];
    this.i = 0; this.segura = false; this.aoMostrar = aoMostrar;
    this.abas.forEach((b, i) => b.addEventListener('click', () => this.ir(i)));
    this.slides.forEach((s, k) => { s.inert = k !== 0; });
    document.addEventListener('visibilitychange', () => this.agendar());
    this.agendar();
  }
  ir(i) {
    this.i = (i + this.slides.length) % this.slides.length;
    this.slides.forEach((s, k) => { s.classList.toggle('on', k === this.i); s.inert = k !== this.i; });
    this.abas.forEach((b, k) => b.classList.toggle('on', k === this.i));
    this.aoMostrar?.(this.i);
    this.agendar();
  }
  proximo() { this.ir(this.i + 1); }
  segurar(v) { this.segura = v; this.agendar(); }
  agendar() {
    clearTimeout(this.t);
    this.abas.forEach(b => { const p = b.querySelector('.prog i'); if (p) { p.style.transition = 'none'; p.style.width = '0'; } });
    if (this.segura || document.hidden) return;
    const dur = +this.slides[this.i].dataset.dur || 15000;
    const p = this.abas[this.i]?.querySelector('.prog i');
    if (p) { void p.offsetWidth; p.style.transition = `width ${dur}ms linear`; p.style.width = '100%'; }
    this.t = setTimeout(() => this.proximo(), dur);
  }
}

/* =========================================================
   Cabeçalho: relógio, saudação, instalação
   ========================================================= */
function relogio() {
  const d = new Date();
  $('#relogio').textContent = hhmm(d);
  const h = d.getHours();
  const s = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  $('#saudacao').textContent = `${s}, ${NOME} · ${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}`;
}

/* =========================================================
   Q1 · Calendário
   ========================================================= */
function pascoa(a) {
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25),
    h = Math.floor((c - g + 1) / 3), i = (19 * b + c - e - h + 15) % 30, k = Math.floor(d / 4), l = d % 4,
    m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * m - 7 * i + 114) / 451),
    mes = Math.floor((i + m - 7 * n + 114) / 31), dia = ((i + m - 7 * n + 114) % 31) + 1;
  return new Date(a, mes - 1, dia);
}
const cacheFer = {};
function feriados(ano) {
  if (cacheFer[ano]) return cacheFer[ano];
  const m = new Map();
  const fixo = (mm, dd, n) => m.set(`${ano}-${pad(mm)}-${pad(dd)}`, n);
  fixo(1, 1, 'Confraternização Universal'); fixo(3, 6, 'Data Magna de Pernambuco'); fixo(4, 21, 'Tiradentes');
  fixo(5, 1, 'Dia do Trabalho'); fixo(6, 24, 'São João'); fixo(7, 16, 'Nossa Senhora do Carmo');
  fixo(9, 7, 'Independência do Brasil'); fixo(10, 12, 'Nossa Senhora Aparecida'); fixo(11, 2, 'Finados');
  fixo(11, 15, 'Proclamação da República'); fixo(11, 20, 'Dia da Consciência Negra');
  fixo(12, 8, 'Nossa Senhora da Conceição'); fixo(12, 25, 'Natal');
  const p = pascoa(ano), mov = (dd, n) => { const d = new Date(p); d.setDate(d.getDate() + dd); m.set(chaveDia(d), n); };
  mov(-48, 'Carnaval'); mov(-47, 'Carnaval'); mov(-2, 'Sexta-feira Santa'); mov(0, 'Páscoa'); mov(60, 'Corpus Christi');
  return (cacheFer[ano] = m);
}
let calDesloc = 0;
let diasComEvento = new Set();
function renderCal() {
  const hoje = new Date();
  const base = new Date(hoje.getFullYear(), hoje.getMonth() + calDesloc, 1);
  const ano = base.getFullYear(), mes = base.getMonth();
  const inicio = new Date(ano, mes, 1 - base.getDay());
  const fer = new Map([...feriados(ano), ...feriados(ano - 1), ...feriados(ano + 1)]);
  const ferHoje = fer.get(chaveDia(hoje));
  let cel = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<div class="sem">${x}</div>`).join('');
  for (let k = 0; k < 42; k++) {
    const d = new Date(inicio); d.setDate(inicio.getDate() + k);
    const key = chaveDia(d), cls = ['d'];
    if (d.getMonth() !== mes) cls.push('fora');
    if (d.getDay() === 0 || d.getDay() === 6) cls.push('fds');
    if (fer.has(key)) cls.push('fer');
    if (key === chaveDia(hoje)) cls.push('hoje');
    if (diasComEvento.has(key)) cls.push('ev');
    cel += `<div class="${cls.join(' ')}" ${fer.has(key) ? `title="${esc(fer.get(key))}"` : ''}>${d.getDate()}</div>`;
  }
  $('#s-cal').innerHTML = `<div class="cal">
    <div class="cal-hoje">
      <span class="dsem">${cap(hoje.toLocaleDateString('pt-BR', { weekday: 'long' }))}</span>
      <span class="dnum">${hoje.getDate()}</span>
      <span class="dmes">${mesAno(hoje)}</span>
      ${ferHoje ? `<span class="festa">🎉 ${esc(ferHoje)}</span>` : proximoFeriado(hoje, fer)}
      ${anoEmSemanas(hoje, fer)}
    </div>
    <div class="cal-mes">
      <div class="titulo"><button data-m="-1" aria-label="Mês anterior">‹</button>
        <span>${mesAno(base)}</span>
        <button data-m="1" aria-label="Próximo mês">›</button></div>
      <div class="cal-g">${cel}</div>
    </div></div>`;
  $('#s-cal').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { calDesloc += +b.dataset.m; renderCal(); });
}
// O ano em semanas (Quatro Mil Semanas): dia e semana do ano, dias úteis restantes e mosaico das semanas
function anoEmSemanas(hoje, fer) {
  const ano = hoje.getFullYear(), ini = new Date(ano, 0, 1), fim = new Date(ano, 11, 31);
  const diaAno = Math.round((new Date(ano, hoje.getMonth(), hoje.getDate()) - ini) / 864e5) + 1;
  const totalDias = Math.round((fim - ini) / 864e5) + 1;
  const semanas = Math.ceil(totalDias / 7), semana = Math.ceil(diaAno / 7);
  let uteis = 0;
  for (const d = new Date(ano, hoje.getMonth(), hoje.getDate() + 1); d <= fim; d.setDate(d.getDate() + 1))
    if (d.getDay() !== 0 && d.getDay() !== 6 && !fer.has(chaveDia(d))) uteis++;
  const cel = Array.from({ length: semanas }, (_, k) => `<i class="${k + 1 < semana ? 'vivida' : k + 1 === semana ? 'agora' : ''}"></i>`).join('');
  return `<div class="semanas" title="Cada quadrado é uma semana do ano">
    <div class="sem-txt">Semana <b>${semana}</b> de ${semanas} · dia ${diaAno}</div>
    <div class="sem-mosaico">${cel}</div>
    <div class="sem-txt">${uteis === 0 ? 'Último dia útil do ano' : `<b>${uteis}</b> ${uteis > 1 ? 'dias úteis' : 'dia útil'} até o fim do ano`}</div>
  </div>`;
}
function proximoFeriado(hoje, fer) {
  const k0 = chaveDia(hoje);
  const prox = [...fer.keys()].filter(k => k > k0).sort()[0];
  if (!prox) return '';
  const [a, m, d] = prox.split('-').map(Number);
  const dias = Math.round((new Date(a, m - 1, d) - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5);
  return `<span class="festa fraco">Próximo feriado: ${esc(fer.get(prox))} · ${dias === 1 ? 'amanhã' : `em ${dias} dias`}</span>`;
}

/* =========================================================
   Q1 · Previsão do tempo (Open-Meteo)
   ========================================================= */
const WMO = {
  0: ['Céu limpo', '☀️', '🌙'], 1: ['Predomínio de sol', '🌤️', '🌙'], 2: ['Parcialmente nublado', '⛅', '☁️'], 3: ['Nublado', '☁️', '☁️'],
  45: ['Nevoeiro', '🌫️'], 48: ['Nevoeiro', '🌫️'], 51: ['Garoa fraca', '🌦️'], 53: ['Garoa', '🌦️'], 55: ['Garoa forte', '🌧️'],
  56: ['Garoa gelada', '🌧️'], 57: ['Garoa gelada', '🌧️'], 61: ['Chuva fraca', '🌦️'], 63: ['Chuva moderada', '🌧️'], 65: ['Chuva forte', '🌧️'],
  66: ['Chuva gelada', '🌧️'], 67: ['Chuva gelada', '🌧️'], 71: ['Neve fraca', '🌨️'], 73: ['Neve', '🌨️'], 75: ['Neve forte', '❄️'], 77: ['Grãos de neve', '🌨️'],
  80: ['Pancadas de chuva', '🌦️'], 81: ['Pancadas de chuva', '🌧️'], 82: ['Pancadas fortes', '⛈️'], 85: ['Neve', '🌨️'], 86: ['Neve', '🌨️'],
  95: ['Trovoadas', '⛈️'], 96: ['Trovoadas com granizo', '⛈️'], 99: ['Trovoadas com granizo', '⛈️'],
};
const wmo = (c, dia = 1) => { const w = WMO[c] || ['—', '🌡️']; return { txt: w[0], ico: (!dia && w[2]) ? w[2] : w[1] }; };

function obterLocal() {
  return new Promise(res => {
    const salvo = ls.get('dash-local');
    if (!navigator.geolocation) return res(salvo || RECIFE);
    let feito = false;
    const fim = v => { if (!feito) { feito = true; res(v); } };
    setTimeout(() => fim(salvo || RECIFE), 9000);
    navigator.geolocation.getCurrentPosition(
      p => fim({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }),
      () => fim(salvo || RECIFE),
      { timeout: 8000, maximumAge: 30 * 60e3, enableHighAccuracy: false });
  });
}
async function nomeDoLocal(l) {
  if (l.nome) return l.nome;
  try {
    const r = await pegarJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${l.lat}&longitude=${l.lon}&localityLanguage=pt`, false);
    return [r.city || r.locality, r.principalSubdivisionCode?.split('-')[1]].filter(Boolean).join(' · ') || 'Sua localização';
  } catch { return 'Sua localização'; }
}
async function carregarTempo() {
  const el = $('#s-tempo');
  try {
    const l = await obterLocal();
    if (!l.nome) l.nome = await nomeDoLocal(l);
    ls.set('dash-local', l);
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}` +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day,precipitation' +
      '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day,uv_index' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max' +
      '&timezone=auto&forecast_days=5';
    const t = await pegarJSON(u, false);
    tempoDia = t; renderLuz(); avisoChuva();
    const c = t.current, w = wmo(c.weather_code, c.is_day);
    const agoraH = c.time.slice(0, 13);
    let i0 = t.hourly.time.findIndex(x => x.slice(0, 13) === agoraH); if (i0 < 0) i0 = 0;
    const horas = [];
    for (let k = i0 + 1; k < t.hourly.time.length && horas.length < 6; k += 2) {
      const hw = wmo(t.hourly.weather_code[k], t.hourly.is_day[k]);
      horas.push(`<div>${t.hourly.time[k].slice(11, 13)}h<span>${hw.ico}</span><b>${Math.round(t.hourly.temperature_2m[k])}°</b><small>${t.hourly.precipitation_probability[k] ?? 0}%</small></div>`);
    }
    const dias = t.daily.time.slice(1, 5).map((d, k) => {
      const dd = new Date(d + 'T12:00'), dw = wmo(t.daily.weather_code[k + 1]);
      return `<div><span>${dd.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</span><span>${dw.ico}</span><span><b>${Math.round(t.daily.temperature_2m_max[k + 1])}°</b> ${Math.round(t.daily.temperature_2m_min[k + 1])}°</span></div>`;
    }).join('');
    el.innerHTML = `<div class="tempo">
      <div class="tempo-top">
        <div class="tempo-ico">${w.ico}</div>
        <div><div class="tempo-temp">${Math.round(c.temperature_2m)}°</div></div>
        <div><div class="tempo-desc">${esc(w.txt)}</div>
          <div class="tempo-loc">📍 ${esc(l.nome)}</div>
          <div class="tempo-loc">Máx ${Math.round(t.daily.temperature_2m_max[0])}° · Mín ${Math.round(t.daily.temperature_2m_min[0])}°</div></div>
      </div>
      <div class="tempo-dados">
        <div>Sensação<b>${Math.round(c.apparent_temperature)}°</b></div>
        <div>Umidade<b>${c.relative_humidity_2m}%</b></div>
        <div>Vento<b>${Math.round(c.wind_speed_10m)} km/h</b></div>
        <div>Chuva hoje<b>${t.daily.precipitation_probability_max[0] ?? 0}%</b></div>
      </div>
      <div class="horas">${horas.join('')}</div>
      <div class="dias">${dias}</div>
    </div>`;
  } catch (e) {
    el.innerHTML = `<div class="carregando erro">Não foi possível obter a previsão agora.<br><small>${esc(e.message)}</small></div>`;
  }
}

/* =========================================================
   Q1 · Luz e protocolos: sol do dia + o protocolo da hora,
   com sugestões de como encaixá-lo na rotina (sem checklist)
   ========================================================= */
let tempoDia = null;                       // previsão já buscada pelo card do tempo
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const fmtHM = min => `${pad(Math.floor(min / 60) % 24)}h${pad(Math.round(min % 60))}`;
const dur = min => min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)}h${min % 60 ? pad(Math.round(min % 60)) : ''}`;
const UV = v => v < 3 ? ['baixo', 'var(--ok)'] : v < 6 ? ['moderado', 'var(--dourado)'] : v < 8 ? ['alto', '#e0a060'] : v < 11 ? ['muito alto', 'var(--acento)'] : ['extremo', 'var(--acento)'];
// Semana de treino do livro: 3 de musculação e 3 de cardio, encaixada na sua semana (0 = domingo)
const TREINO = [
  'cardio longo e leve: 45 a 75 min de bicicleta, em ritmo de conversa, sem pausas',
  'musculação de pernas: quadríceps, posteriores e panturrilhas com os halteres',
  'descanso: só caminhar e, se quiser, 10 min de mobilidade',
  'musculação de tronco: peito, costas e abdômen com os halteres',
  'cardio moderado: 25 a 30 min de bicicleta, puxado mas sustentável',
  'cardio intenso e curto: 6 a 17 min de tiros na bicicleta, com aquecimento',
  'musculação de ombros, bíceps, tríceps e abdômen com os halteres',
];

// Janelas do dia com o protocolo e dicas práticas — escritas a partir de "Protocols", de Andrew Huberman,
// adaptadas à sua rotina (acordar 5h30, expediente 9h–17h, tempo livre a partir das 20h, dormir 21h30)
function janelas(d, sol) {
  const util = d.getDay() !== 0 && d.getDay() !== 6;
  const nasc = sol?.nasc ?? hm('05:00'), por = sol?.por ?? hm('17:30');
  const treino = TREINO[d.getDay()];
  return [
    { de: 0, ate: hm('04:30'), ico: '🌙', t: 'Hora de dormir', p: 'Quarto escuro, fresco e sem telas',
      dicas: ['Acordou de madrugada? Fique no escuro e respire com expirações longas; se o sono não voltar, um relaxamento guiado (NSDR) é melhor do que rolar na cama.',
        'Se acordar com frio perto do amanhecer, coloque meias ou um agasalho e volte a dormir: aquecer o corpo nas últimas horas de sono ajuda a acordar mais disposto.',
        'Nada de celular agora: qualquer luz forte nessa hora atrapalha o sono e a manhã seguinte.'] },
    { de: hm('04:30'), ate: hm('05:40'), ico: '💧', t: 'Ao acordar', p: 'Acordar no horário · Beber água',
      dicas: ['Beba de 500 a 700 ml de água antes de qualquer outra coisa, inclusive do café.',
        'Antes de levantar, fique 5 minutos sentado na cama, de olhos fechados, só observando a respiração. Se der vontade de levantar antes, fique: é treino de resiliência.',
        'Deixe o café para 30 a 90 minutos depois de acordar: ajuda a evitar a queda de energia no começo da tarde.',
        `O sol nasce às ${fmtHM(nasc)}. Se acordar antes, espere o dia clarear para a luz lá fora.`] },
    { de: hm('05:40'), ate: hm('06:15'), ico: '🌅', t: 'Luz do sol nos olhos', p: '10 a 15 minutos ao ar livre, de frente para o sol',
      dicas: ['Janela e para-brisa filtram boa parte da luz que importa: vá à varanda ou à rua.',
        'Sem óculos escuros e sem boné nesses minutos. Não olhe direto para o sol; basta ficar de frente para ele.',
        'Dia nublado também vale, e é quando mais importa: só fique um pouco mais lá fora.',
        'Junte com outro hábito: tome a água ou faça o aquecimento do treino lá fora.'] },
    { de: hm('06:15'), ate: hm('08:00'), ico: '🏋️', t: 'Exercício do dia', p: `Hoje: ${treino}`,
      dicas: ['Treinar nas primeiras horas do dia reforça o pico natural de energia da manhã e ajuda o sono à noite.',
        'Na musculação, poucas séries bem feitas bastam: 2 a 3 séries efetivas por exercício, em amplitude completa.',
        'Beba água durante o treino em pequenos goles, a cada 15 ou 20 minutos.',
        'Duas a quatro vezes por semana, feche o treino com 10 minutos de mobilidade (punhos, quadril, ombros e coluna).',
        'Sem tempo para o treino completo? 5 a 10 minutos de polichinelos ou corda já ajudam a acordar o corpo.'] },
    { de: hm('08:00'), ate: hm('09:00'), ico: '🚌', t: 'A caminho do trabalho', p: 'Preparar o bloco de foco',
      dicas: ['Pense na meta da semana e no principal obstáculo até ela (contraste mental): isso dá mais senso de urgência do que esperar a motivação.',
        'Escolha agora a primeira tarefa difícil do dia: chegar sabendo por onde começar poupa a manhã.',
        'Ouça a Homilia ou o podcast do dia aqui no dashboard durante o deslocamento.'] },
    util
      ? { de: hm('09:00'), ate: hm('10:30'), ico: '🎯', t: 'Bloco de foco profundo', p: '90 minutos, celular fora da sala',
          dicas: ['Celular em outro cômodo, não só virado: ter o aparelho por perto já reduz o foco, mesmo em silêncio.',
            'Mire numa dificuldade um pouco acima do seu nível: errar de vez em quando é o sinal de que o cérebro está aprendendo.',
            'Pausas curtas de 5 a 10 minutos sem fazer nada (sem celular!) no meio do bloco ajudam a fixar o que você estudou.',
            'Ao terminar, tire 1 a 5 minutos para repassar de cabeça o que fez ou leu: o que você testa, você lembra.'] }
      : { de: hm('09:00'), ate: hm('10:30'), ico: '☕', t: 'Manhã livre', p: 'Fim de semana sem bloco de foco',
          dicas: ['Aproveite para ficar mais tempo ao ar livre e se mexer.',
            'Bom horário para o treino mais longo, se ainda não fez.',
            'Pegue de 20 a 30 minutos de sol na pele, de bermuda e camiseta, cedo, antes do UV subir.'] },
    { de: hm('10:30'), ate: hm('12:00'), ico: '🫁', t: 'Suspiro fisiológico', p: '1 a 3 vezes, e sempre que bater o estresse',
      dicas: ['Inspire fundo pelo nariz, complete com uma segunda inspiração curta e solte o ar devagar pela boca, até esvaziar. Uma vez já costuma bastar.',
        'Use antes de responder um e-mail difícil ou de entrar numa reunião tensa.',
        'Para cada 30 minutos sentado, levante e ande por uns 5. A meta do dia é de 7 a 10 mil passos.',
        'Água: a meta é cerca de 2,4 litros nas primeiras dez horas do dia. Confira a garrafa.'] },
    { de: hm('12:00'), ate: hm('12:45'), ico: '🥗', t: 'Almoço caprichado', p: 'Proteína primeiro, depois o resto',
      dicas: ['Comece pela proteína (carne magra, frango, peixe, ovos), depois os carboidratos e por último a salada: sacia mais e ajuda a digestão.',
        'Prefira comida de verdade, de um ingrediente só; molhos prontos e industrializados costumam ter açúcar escondido.',
        'Inclua um fermentado com pouco açúcar, como iogurte natural, coalhada ou kefir.',
        'Último café do dia por volta do almoço: a cafeína fica no corpo por 8 a 10 horas e você dorme às 21h30.'] },
    { de: hm('12:45'), ate: hm('13:30'), ico: '🚶', t: 'Caminhada depois de comer', p: '5 a 10 minutos',
      dicas: ['Caminhar logo depois de comer é quando a caminhada mais rende para a saúde.',
        'Uma volta no quarteirão, ou subir e descer escadas, resolve.',
        'Tem ligação para fazer? Faça andando.'] },
    { de: hm('13:30'), ate: hm('17:00'), ico: '💧', t: 'Tarde', p: 'Água, pausas e descanso profundo',
      dicas: ['Bateu o cansaço? 10 a 20 minutos de relaxamento guiado (NSDR, ou yoga nidra) recuperam mais do que outro café.',
        'Se precisar cochilar, no máximo 20 minutos, e não tarde demais para não atrapalhar a noite.',
        'De vez em quando, puxe a atenção para o presente: que cheiro tem esta sala? Está quente ou frio? Ajuda a sair do piloto automático.',
        'Continue as pausas de 5 minutos em pé a cada meia hora sentado.'] },
    { de: hm('17:00'), ate: Math.max(hm('18:00'), por + 30), ico: '🌇', t: 'Luz do fim da tarde', p: `10 a 15 min lá fora antes do pôr do sol (${fmtHM(por)})`,
      dicas: ['Faça parte da volta a pé, olhando para o oeste: desça um ponto antes ou caminhe até o ponto seguinte.',
        'Ver a luz do entardecer ao ar livre ajuda a proteger o sono do efeito das luzes artificiais da noite.',
        'Sem óculos escuros e sem janela no meio, como de manhã. Dia nublado também vale.'] },
    { de: Math.max(hm('18:00'), por + 30), ate: hm('20:00'), ico: '🕯️', t: 'Anoitecer', p: 'Luzes baixas e quentes',
      dicas: ['Em casa, prefira abajures e luzes amareladas ou âmbar a luz branca forte de teto.',
        'Jantar: aqui entram os carboidratos do dia, como arroz, batata ou macarrão, longe da hora de dormir.',
        'Se for beber, que seja agora e pouco: álcool nas horas antes de dormir piora o sono profundo.',
        'Diminua o brilho das telas e ative o modo noturno do celular.'] },
    { de: hm('20:00'), ate: hm('21:15'), ico: '🎧', t: 'Momento só seu', p: 'Silêncio, desenho ou música por 20 min',
      dicas: ['Não é tela nem tarefa: é só estar.',
        'Um banho quente uma ou duas horas antes de deitar ajuda o corpo a esfriar depois e facilita o sono.',
        'Deixe a garrafa de água de amanhã ao lado da cama e a roupa do treino à vista.'] },
    { de: hm('21:15'), ate: hm('21:30'), ico: '✍️', t: 'Gratidão', p: 'Anote uma coisa boa do dia',
      dicas: ['Uma linha basta, no app Protocolos.', 'Vale coisa pequena: um café bom, uma conversa, um problema resolvido.'] },
    { de: hm('21:30'), ate: 24 * 60, ico: '🌙', t: 'Quarto escuro e cama', p: 'Dormir de lado, cabeça levemente elevada',
      dicas: ['Quarto fresco ajuda a dormir: no Recife, o ar-condicionado entre 18 e 21 °C é o ponto certo.',
        'Deixe pés e mãos poderem sair do lençol: é por eles que o corpo perde calor para pegar no sono.',
        'Celular fora do quarto e sem telas na última hora: a luz delas atrasa o sono.',
        'Quarto o mais escuro possível; use máscara se entrar luz da rua.'] },
  ];
}
function solDoDia() {
  if (!tempoDia?.daily?.sunrise) return null;
  const k = chaveDia(new Date()); const i = Math.max(0, tempoDia.daily.time.indexOf(k));
  const nasc = hm(tempoDia.daily.sunrise[i].slice(11, 16)), por = hm(tempoDia.daily.sunset[i].slice(11, 16));
  const iu = (tempoDia.hourly?.time || []).findIndex(x => x.startsWith(`${k}T${pad(new Date().getHours())}`));
  return { nasc, por, uvMax: tempoDia.daily.uv_index_max?.[i], uv: iu >= 0 ? tempoDia.hourly.uv_index?.[iu] : null };
}
function renderLuz() {
  const el = $('#s-luz'); if (!el) return;
  const d = new Date(), agora = d.getHours() * 60 + d.getMinutes();
  const sol = solDoDia();
  const js = janelas(d, sol);
  const k = js.findIndex(j => agora >= j.de && agora < j.ate);
  const atual = js[k] || js[0], prox = js[(k + 1) % js.length];
  const dica = atual.dicas[Math.floor(Date.now() / 600e3) % atual.dicas.length];   // troca a cada 10 min
  const outra = atual.dicas.length > 1 ? atual.dicas[(Math.floor(Date.now() / 600e3) + 1) % atual.dicas.length] : '';
  // arco do sol: posição entre nascer e pôr
  let arco = '';
  if (sol) {
    const f = Math.min(1, Math.max(0, (agora - sol.nasc) / (sol.por - sol.nasc)));
    const dia = agora >= sol.nasc && agora <= sol.por;
    const x = 12 + f * 176, y = 86 - Math.sin(f * Math.PI) * 66;
    const [uvTxt, uvCor] = UV(sol.uv ?? 0);
    const falta = dia ? `pôr do sol em ${dur(sol.por - agora)}` : agora < sol.nasc ? `o sol nasce em ${dur(sol.nasc - agora)}` : 'sol já se pôs';
    arco = `<div class="luz-sol">
      <svg viewBox="0 0 200 100" aria-hidden="true">
        <path d="M12 86 Q100 -46 188 86" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2" stroke-dasharray="4 5"/>
        <line x1="4" y1="86" x2="196" y2="86" stroke="rgba(255,255,255,.22)" stroke-width="1.5"/>
        ${dia ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="var(--dourado)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="var(--dourado)" opacity=".18"/>` : `<circle cx="${agora < sol.nasc ? 12 : 188}" cy="86" r="6" fill="var(--txt3)"/>`}
      </svg>
      <div class="luz-horas"><span>🌅 ${fmtHM(sol.nasc)}</span><span>🌇 ${fmtHM(sol.por)}</span></div>
      <div class="luz-info">${esc(falta)}</div>
      ${dia && sol.uv != null ? `<div class="luz-uv"><b style="color:${uvCor}">UV ${Math.round(sol.uv)}</b> ${uvTxt}${sol.uvMax ? ` · pico ${Math.round(sol.uvMax)}` : ''}</div>` : ''}
    </div>`;
  }
  el.innerHTML = `<div class="luz">
    ${arco}
    <div class="luz-txt">
      <span class="luz-agora">Agora · ${fmtHM(atual.de)}–${fmtHM(atual.ate % 1440)}</span>
      <h3>${atual.ico} ${esc(atual.t)}</h3>
      <div class="luz-p">${esc(atual.p)}</div>
      <p class="luz-dica" data-fit>💡 ${esc(dica)}${outra && outra !== dica ? ` ${esc(outra)}` : ''}</p>
      <div class="luz-prox">Depois, às ${fmtHM(prox.de)}: <b>${prox.ico} ${esc(prox.t)}</b></div>
      <div class="luz-fonte">Dicas baseadas em <i>Protocols</i>, de Andrew Huberman</div>
    </div></div>`;
  encaixar(el);
}
setInterval(renderLuz, 60e3);

/* =========================================================
   Q2 · Agenda do dia (arquivo cifrado gerado pela automação)
   ========================================================= */
const b64 = { de: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), para: u => btoa(String.fromCharCode(...new Uint8Array(u))) };
let agendaCifrada = null, agenda = null;
async function derivarChave(senha, pac) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64.de(pac.sal), iterations: pac.iter },
    base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
}
async function decifrar(pac, chave) {
  const txt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.de(pac.iv) }, chave, b64.de(pac.dados));
  return JSON.parse(new TextDecoder().decode(txt));
}
async function chaveGuardada(pac) {
  const g = ls.get('dash-agenda-chave');
  if (!g || g.sal !== pac.sal) return null;
  return crypto.subtle.importKey('raw', b64.de(g.k), 'AES-GCM', true, ['decrypt']);
}
async function carregarAgenda() {
  const el = $('#agenda');
  try {
    const r = await fetch('data/agenda.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) return agendaSemConfig();
    if (!r.ok) throw new Error('HTTP ' + r.status);
    agendaCifrada = await r.json();
    ls.set('dash-agenda-cache', agendaCifrada);
  } catch (e) {
    agendaCifrada = ls.get('dash-agenda-cache');
    if (!agendaCifrada) { el.innerHTML = `<div class="carregando erro">Agenda indisponível (${esc(e.message)}).</div>`; return; }
  }
  const chave = await chaveGuardada(agendaCifrada).catch(() => null);
  if (!chave) return pedirSenha();
  try { agenda = await decifrar(agendaCifrada, chave); renderAgenda(); }
  catch { ls.del('dash-agenda-chave'); pedirSenha('A senha mudou. Digite a nova.'); }
}
function agendaSemConfig() {
  $('#agenda').innerHTML = `<div class="config">
    <p><b>Falta ligar a agenda ao Google Agenda.</b> Uma vez só, no repositório <code>dashboard-pessoal</code> → Settings → Secrets and variables → Actions:</p>
    <ol>
      <li><code>AGENDA_ICS</code>: o <i>Endereço secreto no formato iCal</i> de cada agenda (Google Agenda → Configurações da agenda → Integrar agenda), um por linha.</li>
      <li><code>AGENDA_SENHA</code>: uma senha sua. A agenda é publicada cifrada e só abre aqui com ela.</li>
    </ol>
    <p>Depois, em Actions → <i>Publicar dashboard</i> → Run workflow. Detalhes no README.</p></div>`;
}
function pedirSenha(msg) {
  const el = $('#agenda');
  el.innerHTML = `<form class="senha" id="f-senha">
    <div style="font-size:34px">🔒</div>
    <b>Agenda protegida</b>
    <span class="muted" style="font-size:13px">${esc(msg || 'Digite a senha da agenda (AGENDA_SENHA). Ela fica guardada só neste aparelho.')}</span>
    <input type="password" id="i-senha" autocomplete="current-password" placeholder="Senha" required>
    <button class="botao prim" style="justify-content:center">Abrir agenda</button></form>`;
  $('#f-senha').onsubmit = async ev => {
    ev.preventDefault();
    const btn = ev.target.querySelector('button'); btn.textContent = 'Abrindo…';
    try {
      const chave = await derivarChave($('#i-senha').value, agendaCifrada);
      agenda = await decifrar(agendaCifrada, chave);
      ls.set('dash-agenda-chave', { sal: agendaCifrada.sal, k: b64.para(await crypto.subtle.exportKey('raw', chave)) });
      renderAgenda(); carregarResumo();
    } catch { pedirSenha('Senha incorreta. Tente de novo.'); }
  };
}
function eventosDoDia(dia) {
  const ini = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate()), fim = new Date(ini); fim.setDate(fim.getDate() + 1);
  const k = chaveDia(dia);
  return agenda.eventos.filter(e => e.diaInteiro ? (e.ini <= k && e.fim > k) : (Date.parse(e.ini) < fim && Date.parse(e.fim) > ini))
    .sort((a, b) => (a.diaInteiro ? '' : a.ini).localeCompare(b.diaInteiro ? '' : b.ini));
}
function htmlEventos(lista, ehHoje) {
  const agora = Date.now();
  let proxMarcado = false;
  return lista.map(e => {
    const i = Date.parse(e.ini), f = Date.parse(e.fim);
    let cls = 'ev', selo = '';
    if (ehHoje && f <= agora) cls += ' passado';
    else if (ehHoje && i <= agora) { cls += ' agora'; selo = '<span class="selo">agora</span>'; }
    else if (ehHoje && !proxMarcado) {
      proxMarcado = true; const min = Math.round((i - agora) / 60e3);
      selo = `<span class="selo prox">${min < 60 ? `em ${min} min` : `em ${Math.floor(min / 60)}h${min % 60 ? pad(min % 60) : ''}`}</span>`;
    }
    const di = new Date(i), df = new Date(f);
    return `<div class="${cls}" style="--cor:${esc(e.cor || 'var(--realce)')}">
      <div class="h">${hhmm(di)}<small>${hhmm(df)}</small></div><div class="barra"></div>
      <div><div class="t">${esc(e.titulo)}${selo}</div>${e.local ? `<div class="l">📍 ${esc(e.local)}</div>` : ''}${e.agenda ? `<div class="l fraco">${esc(e.agenda)}</div>` : ''}</div></div>`;
  }).join('');
}
function renderAgenda() {
  if (!agenda) return;
  diasComEvento = new Set();
  for (const e of agenda.eventos) {
    if (e.diaInteiro) { const d = new Date(e.ini + 'T12:00'), f = new Date(e.fim + 'T12:00'); for (; d < f; d.setDate(d.getDate() + 1)) diasComEvento.add(chaveDia(d)); }
    else diasComEvento.add(chaveDia(new Date(e.ini)));
  }
  renderCal();
  const hoje = new Date(), amanha = new Date(); amanha.setDate(hoje.getDate() + 1);
  const lh = eventosDoDia(hoje), la = eventosDoDia(amanha);
  const inteiros = lh.filter(e => e.diaInteiro), comHora = lh.filter(e => !e.diaInteiro);
  const restantes = comHora.filter(e => Date.parse(e.fim) > Date.now());
  let corpo = '';
  if (comHora.length) corpo += htmlEventos(comHora, true);
  else corpo += `<div class="ag-vazio" style="height:auto;padding:18px 0"><div><div class="big">🌿</div>Nenhum compromisso com horário hoje.</div></div>`;
  if (!restantes.length && la.length) {
    corpo += `<div class="rot" style="margin:14px 0 6px">Amanhã · ${amanha.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })}</div>` +
      (la.filter(e => e.diaInteiro).map(e => `<div class="ag-diainteiro"><span>${esc(e.titulo)}</span></div>`).join('')) +
      htmlEventos(la.filter(e => !e.diaInteiro), false);
  }
  const gerado = agenda.geradoEm ? new Date(agenda.geradoEm) : null;
  $('#agenda').innerHTML = `
    <div class="ag-dia"><b>${hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</b>
      <span class="muted">${comHora.length ? `${comHora.length} compromisso${comHora.length > 1 ? 's' : ''}${restantes.length && restantes.length < comHora.length ? ` · ${restantes.length} pela frente` : ''}` : ''}</span></div>
    ${inteiros.length ? `<div class="ag-diainteiro">${inteiros.map(e => `<span style="box-shadow:inset 3px 0 0 ${esc(e.cor || 'var(--realce)')}">${esc(e.titulo)}</span>`).join('')}</div>` : ''}
    <div class="ag-lista">${corpo}</div>
    <div class="ag-rodape"><span>${gerado ? `Sincronizado às ${hhmm(gerado)}${chaveDia(gerado) !== chaveDia(hoje) ? ` de ${gerado.toLocaleDateString('pt-BR')}` : ''}` : ''}</span>
      <button id="ag-sair" title="Esquecer a senha neste aparelho">bloquear</button></div>`;
  $('#ag-sair').onclick = () => { ls.del('dash-agenda-chave'); agenda = null; diasComEvento = new Set(); renderCal(); pedirSenha(); carregarResumo(); };
  const a = $('#agenda .ev.agora') || $('#agenda .ev:not(.passado)');
  if (a) a.scrollIntoView({ block: 'nearest' });
}

/* =========================================================
   Q2 · Resumo do dia (página "Manhã de…" do Claude, publicada cifrada)
   ========================================================= */
let resumoCifrado = null;
async function carregarResumo() {
  const el = $('#resumo');
  try {
    const r = await fetch('data/resumo.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) { el.innerHTML = '<div class="carregando">O resumo do dia ainda não foi publicado.<br><small class="fraco">Ele chega nos dias úteis, por volta das 8h15.</small></div>'; return; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    resumoCifrado = await r.json();
    ls.set('dash-resumo-cache', resumoCifrado);
  } catch (e) {
    resumoCifrado = ls.get('dash-resumo-cache');
    if (!resumoCifrado) { el.innerHTML = `<div class="carregando erro">Resumo indisponível (${esc(e.message)}).</div>`; return; }
  }
  const chave = await chaveGuardada(resumoCifrado).catch(() => null);
  if (!chave) { el.innerHTML = '<div class="carregando">🔒 Digite a senha na aba Agenda para abrir o resumo.</div>'; return; }
  try { renderResumo(await decifrar(resumoCifrado, chave)); }
  catch { el.innerHTML = '<div class="carregando">🔒 Digite a senha na aba Agenda para abrir o resumo.</div>'; }
}
let ultimoResumo = null;
function renderResumo(r) {
  ultimoResumo = r;
  const el = $('#resumo');
  const ehHoje = r.data === chaveDia(new Date());
  const item = x => `<${x.link ? `a href="${esc(x.link)}" target="_blank" rel="noopener"` : 'div'} class="res-it"><b>${esc(x.titulo)}</b>${x.texto ? `<span>${esc(x.texto)}</span>` : ''}</${x.link ? 'a' : 'div'}>`;
  el.innerHTML = `
    <div class="res-data">${esc(r.data_extenso || r.data)}${ehHoje ? '' : ' · último resumo disponível'}</div>
    <h3 class="res-tit">${esc(r.titulo)}</h3>
    ${(r.faixas || []).length ? `<div class="res-faixas">${r.faixas.map(f => `<div><b>${esc(f.hora)}</b><p>${esc(f.texto)}</p></div>`).join('')}</div>` : ''}
    <div class="res-listas">
      ${(r.atencao || []).length ? `<h4>Pede atenção</h4>${r.atencao.map(item).join('')}` : ''}
      ${(r.resolvido || []).length ? `<h4 class="ok">Resolvido</h4><div class="res-ok">${r.resolvido.map(x => x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener" title="${esc(x.texto || '')}">✓ ${esc(x.titulo)}</a>` : `<span title="${esc(x.texto || '')}">✓ ${esc(x.titulo)}</span>`).join('')}</div>` : ''}
    </div>`;
  compactarResumo(el);
  if (r.fonte_url) Q2_LINKS[1] = [r.fonte_url, 'Abrir resumo ↗'];
  if (q2?.i === 1) $('#q2-link').href = Q2_LINKS[1][0];
  encaixar(el);
}
// Escolhe a versão mais completa do resumo que cabe no card (sem cortar itens pela metade)
function compactarResumo(el) {
  const listas = el.querySelector('.res-listas'); if (!listas) return;
  const sobra = () => listas.scrollHeight > listas.clientHeight + 1 || el.scrollHeight > el.clientHeight + 1;
  const faixas = el.querySelector('.res-faixas'), spans = [...el.querySelectorAll('.res-it span')], ok = el.querySelector('.res-ok');
  const okOriginal = ok?.innerHTML;
  const aplicar = ({ comFaixas, linhas, resolvidoCurto }) => {
    if (faixas) faixas.style.display = comFaixas ? '' : 'none';
    spans.forEach(x => Object.assign(x.style, linhas ? { display: '-webkit-box', webkitBoxOrient: 'vertical', webkitLineClamp: linhas, overflow: 'hidden' } : { display: 'none' }));
    if (ok) { const n = ok.children.length; ok.innerHTML = resolvidoCurto ? `<span>✓ ${resolvidoCurto} ${resolvidoCurto > 1 ? 'itens resolvidos' : 'item resolvido'}</span>` : okOriginal; }
  };
  const nRes = ok ? ok.children.length : 0;
  const opcoes = [
    { comFaixas: true, linhas: 3 }, { comFaixas: true, linhas: 2 }, { comFaixas: true, linhas: 1 },
    { comFaixas: false, linhas: 3 }, { comFaixas: false, linhas: 2 }, { comFaixas: false, linhas: 1 },
    { comFaixas: false, linhas: 0 }, { comFaixas: false, linhas: 0, resolvidoCurto: nRes },
  ];
  for (const o of opcoes) { aplicar(o); if (!sobra()) return; }
  // último recurso: esconde itens do fim, avisando quantos ficaram de fora
  const its = [...listas.querySelectorAll('.res-it')];
  listas.insertAdjacentHTML('beforeend', '<span class="fraco res-mais" style="font-size:12px"></span>');
  const aviso = listas.querySelector('.res-mais'); const escondidos = [];
  const texto = () => { aviso.textContent = [escondidos.length ? `+${escondidos.length} no resumo completo` : '', aviso.dataset.res || ''].filter(Boolean).join(' · '); };
  // 1º: junta os resolvidos na linha do aviso
  if (ok && nRes) {
    ok.style.display = 'none'; const h = listas.querySelector('h4.ok'); if (h) h.style.display = 'none';
    aviso.dataset.res = `✓ ${nRes} resolvido${nRes > 1 ? 's' : ''}`; texto();
  }
  // 2º: esconde itens do fim até caber
  while (sobra() && its.length > 1) { const x = its.pop(); x.style.display = 'none'; escondidos.unshift(x); texto(); }
  if (!aviso.textContent) aviso.remove();
}
const INSP_URL = 'https://adrianobarrosc.github.io/Inspiracao/';
const Q2_LINKS = [['https://calendar.google.com/calendar/r/day', 'Abrir agenda ↗'], ['https://claude.ai/', 'Abrir resumo ↗'], [INSP_URL, 'Abrir Inspiração ↗'], ['', '']];

/* =========================================================
   Q2 · Inspiração: alterna citação e dica (produtividade → tecnologia → saúde);
   o conteúdo de cada tipo muda a cada hora
   ========================================================= */
let inspiracao = null;
const CAT = { produtividade: '⚡ Produtividade', tecnologia: '💻 Tecnologia', saude: '🌿 Saúde' };
const CATS = Object.keys(CAT);
let pausa = null;     // última edição da página Inspiração (8h e 14h)
async function carregarInspiracao() {
  try { inspiracao = await pegarJSON('inspiracao.json', false); } catch { inspiracao = null; }
  await carregarPausa();
  mostrarInspiracao(false);
}
async function carregarPausa() {
  try { pausa = await pegarJSON(INSP_URL + 'data/hoje.json'); } catch { pausa = null; }
}
setInterval(carregarPausa, 15 * 60e3);
function mencaoPausa() {
  if (!pausa?.titulo) return '';
  const nova = Date.now() - Date.parse(pausa.gerado_em) < 6 * 3600e3;
  const rot = nova ? 'Nova pausa' : (pausa.turno === 'tarde' ? 'Pausa da tarde' : 'Pausa da manhã');
  return `<a class="pausa${nova ? ' nova' : ''}" href="${INSP_URL}" target="_blank" rel="noopener">🌿 <b>${rot}:</b> ${esc(pausa.titulo)}${pausa.audio ? ' · 🎧 ' + esc(pausa.audio_duracao || '') : ''} ↗</a>`;
}
// mistura determinística: cada lista anda numa ordem própria, mudando a cada hora
const daHora = (lista, sal) => { const h = Math.floor(Date.now() / 3600e3); return lista[((h * 7919 + sal * 104729) % lista.length + lista.length) % lista.length]; };
function mostrarInspiracao(avancar = true) {
  const el = $('#insp'); if (!inspiracao) { el.innerHTML = '<div class="carregando">Inspiração indisponível.</div>'; return; }
  // cada exibição mostra o item da vez e deixa o próximo agendado (citação, dica, citação, dica…)
  const n = +(ls.get('dash-insp-n') ?? 0);
  if (avancar) ls.set('dash-insp-n', n + 1);
  if (n % 2 === 0) {
    // autores prioritários aparecem em cerca de 2 de cada 3 horas
    const pri = inspiracao.citacoes.filter(x => x.p), outras = inspiracao.citacoes.filter(x => !x.p);
    const hora = Math.floor(Date.now() / 3600e3);
    const c = (hora % 3 !== 2 || !outras.length) && pri.length ? daHora(pri, 1) : daHora(outras, 5);
    el.innerHTML = `<span class="tipo">${c.ideia ? '💡 Ideia para levar' : 'Citação da hora'}</span>
      <blockquote class="${c.ideia ? 'ideia' : ''}">${esc(c.t)}</blockquote>
      <span class="autor">${esc(c.a)}</span>${mencaoPausa()}`;
  } else {
    const cat = CATS[Math.floor(n / 2) % CATS.length];
    const d = daHora(inspiracao.dicas[cat], 2 + CATS.indexOf(cat));
    el.innerHTML = `<span class="tipo">${CAT[cat]} · dica da hora</span>
      <h3>${esc(d.t)}</h3>
      ${d.k ? `<div class="kbd">${d.k.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
      <p>${esc(d.d)}</p>
      ${d.f ? `<span class="fonte">${esc(d.f)}</span>` : ''}${mencaoPausa()}`;
  }
}

/* =========================================================
   Aviso de chuva no deslocamento (ida 7h–9h, volta 17h–18h, dias úteis)
   ========================================================= */
function avisoChuva() {
  const el = $('#chuva'); if (!el || !tempoDia?.hourly) return;
  const h = tempoDia.hourly, agora = new Date();
  const janela = (dia, de, ate) => {           // maior chance de chuva e total de chuva na janela
    const k = chaveDia(dia); let prob = 0, mm = 0;
    h.time.forEach((t, i) => { const hr = +t.slice(11, 13); if (t.startsWith(k) && hr >= de && hr < ate) { prob = Math.max(prob, h.precipitation_probability?.[i] ?? 0); mm += h.precipitation?.[i] ?? 0; } });
    return { prob, mm };
  };
  const util = d => d.getDay() !== 0 && d.getDay() !== 6;
  const amanha = new Date(agora); amanha.setDate(agora.getDate() + 1);
  const cands = [];
  if (util(agora) && agora.getHours() < 9) cands.push(['na ida', '7h–9h', janela(agora, 7, 9)]);
  if (util(agora) && agora.getHours() < 18) cands.push(['na volta', '17h–18h', janela(agora, 17, 18)]);
  if (agora.getHours() >= 18 && util(amanha)) cands.push(['na ida amanhã', '7h–9h', janela(amanha, 7, 9)]);
  const c = cands.find(([, , j]) => j.prob >= 50 || j.mm >= 0.5);
  el.hidden = !c;
  if (c) { el.textContent = `🌧️ Chuva ${c[0]} (${c[1]})${c[2].prob ? ` · ${c[2].prob}%` : ''}`; el.title = `Previsão para ${c[1]}: chance de ${c[2].prob}%, cerca de ${c[2].mm.toFixed(1).replace('.', ',')} mm. Leve o guarda-chuva.`; }
}
setInterval(avisoChuva, 10 * 60e3);

/* =========================================================
   Quadrante grande · Entretenimento (recém-adicionados da Sessão)
   ========================================================= */
const KIND = { filmes: 'Filme', streaming: 'Série', leitura: 'Leitura', games: 'Jogo' };
const ICO = { filmes: '🎬', streaming: '📺', leitura: '📚', games: '🎮' };
const TMDB = 'https://image.tmdb.org/t/p/';
const capa = (it, tam = 'w500') => {
  if (it.tmdb?.poster) return TMDB + tam + encodeURI(it.tmdb.poster);
  const c = it.visual?.cover; if (!c) return '';
  return /^https?:/.test(c) ? c : SESSAO + c;
};
const ss = { itens: [], i: 0, t: null, pausado: false };
const SS_DUR = 10000;                                         // 14 títulos × 10 s = 140 s
const COTA = { filmes: 4, streaming: 6, leitura: 3, games: 1 };
async function carregarSessao() {
  try {
    const d = await pegarJSON(SESSAO + 'data.json', false);
    const todos = Object.entries(d.sources || {}).flatMap(([k, s]) => (s.items || []).map(it => ({ ...it, media: it.media || k })));
    novSessao(todos);
    // por tipo: metade recém-adicionados e metade indicações aleatórias; cota ímpar = toda aleatória
    // (se faltar título com data de entrada, completa com aleatórios)
    // novidade vale por 24 h: o que entrou na Sessão nas últimas 24 h aparece como recém-adicionado;
    // passado esse prazo, a vaga vai para uma indicação aleatória
    const limiteNovo = Date.now() - 864e5;
    const grupos = [];
    for (const [media, n] of Object.entries(COTA)) {
      const doTipo = todos.filter(it => it.media === media);
      const novos = doTipo.filter(it => it.addedAt && Date.parse(it.addedAt) >= limiteNovo)
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, n);
      const sorteio = doTipo.filter(it => !novos.includes(it) && capa(it)).sort(() => Math.random() - .5)
        .slice(0, n - novos.length).map(it => ({ ...it, sorteado: true }));
      // alterna recém-adicionado e aleatório dentro do tipo
      const g = []; for (let k = 0; k < Math.max(novos.length, sorteio.length); k++) { if (novos[k]) g.push(novos[k]); if (sorteio[k]) g.push(sorteio[k]); }
      grupos.push(g);
    }
    ss.itens = grupos.flatMap(g => g.map((it, k) => ({ it, pos: (k + 0.5) / g.length })))
      .sort((a, b) => a.pos - b.pos).map(x => x.it);
    $('#ss-barras').innerHTML = ss.itens.map(() => '<i><b></b></i>').join('');
    mostrarSessao(qd?.i === 2 ? ss.i : 0, qd?.i !== 2);
  } catch (e) {
    $('#ss-palco').innerHTML = `<div class="carregando erro">Não foi possível ler a Sessão (${esc(e.message)}).</div>`;
  }
}
function slideSessao(it) {
  const uid = it.media + '|' + fold(it.title);
  const c = capa(it, 'w780');
  const meta = [it.year, it.creator, it.tmdb?.rating ? `★ ${it.tmdb.rating.toFixed(1)}` : (it.game?.metacritic ? `Metacritic ${it.game.metacritic}` : ''), it.lists?.[0]].filter(Boolean);
  const sin = it.synopsis || it.extSummary?.text || it.tmdb?.overview || '';
  const onde = (it.tmdb?.watch?.flatrate || []).slice(0, 4);
  const p = it.tmdb?.people || {};
  const pess = [p.dir?.length ? `<span>${it.media === 'streaming' ? 'Criação' : 'Direção'}: <b>${p.dir.slice(0, 2).map(esc).join(', ')}</b></span>` : '',
    p.cast?.length ? `<span>Elenco: <b>${p.cast.slice(0, 4).map(esc).join(', ')}</b></span>` : ''].filter(Boolean).join(' · ');
  return `<a class="ss" href="${SESSAO}?item=${encodeURIComponent(uid)}" target="_blank" rel="noopener">
    <div class="capa ${c ? '' : 'sem'}" ${c ? `style="background-image:url('${c.replace(/'/g, '%27')}')"` : ''}>${c ? '' : ICO[it.media] || '🎞️'}</div>
    <div class="info">
      <span class="tipo">${ICO[it.media] || ''} ${KIND[it.media] || ''} · ${it.sorteado || !it.addedAt ? 'indicação aleatória' : 'adicionado ' + relativo(it.addedAt)}</span>
      <h2>${esc(it.tmdb?.name && fold(it.tmdb.name) !== fold(it.title) && it.title.length > 60 ? it.tmdb.name : it.title)}</h2>
      ${meta.length ? `<div class="meta">${meta.map(esc).join(' · ')}</div>` : ''}
      ${it.genres?.length ? `<div class="gen">${it.genres.slice(0, 5).map(g => `<span>${esc(g)}</span>`).join('')}</div>` : ''}
      ${sin ? `<p class="sin" data-fit>${esc(sin)}</p>` : ''}
      ${pess ? `<div class="pess">${pess}</div>` : ''}
      ${onde.length ? `<div class="onde">Assinatura: ${onde.map(o => o.logo ? `<img src="${TMDB}w92${encodeURI(o.logo)}" alt="${esc(o.name)}" title="${esc(o.name)}">` : esc(o.name)).join('')}</div>` : ''}
    </div></a>`;
}
function mostrarSessao(i, semTimer) {
  const n = ss.itens.length; if (!n) return;
  ss.i = (i + n) % n;
  const it = ss.itens[ss.i];
  const palco = $('#ss-palco');
  const novo = document.createElement('div');
  novo.className = 'ss-slide'; novo.innerHTML = slideSessao(it);
  palco.querySelector('.carregando')?.remove();
  palco.appendChild(novo);
  encaixar(novo);
  requestAnimationFrame(() => requestAnimationFrame(() => novo.classList.add('on')));
  [...palco.children].slice(0, -1).forEach(v => { v.classList.remove('on'); setTimeout(() => v.remove(), 700); });
  const f = $('#ss-fundo'); const c = capa(it, 'w780');
  const camada = document.createElement('div');
  if (c) camada.style.backgroundImage = `url('${c.replace(/'/g, '%27')}')`;
  f.appendChild(camada); requestAnimationFrame(() => camada.classList.add('on'));
  [...f.children].slice(0, -1).forEach(v => { v.classList.remove('on'); setTimeout(() => v.remove(), 1100); });
  const prox = ss.itens[(ss.i + 1) % n]; if (prox && capa(prox, 'w780')) { new Image().src = capa(prox, 'w780'); }
  const roda = !ss.pausado && !semTimer && !document.hidden && qd?.i === 2;
  [...$('#ss-barras').children].forEach((b, k) => {
    b.classList.toggle('feita', k < ss.i);
    const x = b.firstChild; x.style.transition = 'none'; x.style.width = '0';
    if (k === ss.i && roda) { void x.offsetWidth; x.style.transition = `width ${SS_DUR}ms linear`; x.style.width = '100%'; }
  });
  clearTimeout(ss.t);
  if (roda) ss.t = setTimeout(() => mostrarSessao(ss.i + 1), SS_DUR);
}
$('#ss-ant').onclick = () => mostrarSessao(ss.i - 1);
$('#ss-prox').onclick = () => mostrarSessao(ss.i + 1);
$('#ss-pau').onclick = () => { ss.pausado = !ss.pausado; $('#ss-pau').textContent = ss.pausado ? '▶' : '❚❚'; mostrarSessao(ss.i); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && ss.itens.length && qd?.i === 2) mostrarSessao(ss.i); });

/* =========================================================
   Quadrante grande · Vídeos (canais em que você é inscrito no YouTube)
   Novidades das últimas 24 h; o resto são sugestões aleatórias, com os
   canais que você mais assiste aparecendo mais vezes. Um vídeo por canal.
   ========================================================= */
const vd = { itens: [], i: 0, t: null, player: null, tocando: false };
const VID_N = 6, VID_DUR = 10000;
async function carregarVideos() {
  if (vd.tocando) return;                                   // não troca a lista no meio de um vídeo
  try {
    const r = await fetch('data/videos.json?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 404 ? 'a lista de vídeos ainda não foi gerada' : 'HTTP ' + r.status);
    const { videos } = await r.json();
    const limiteNovo = Date.now() - 864e5, usados = new Set(), lista = [];
    // 1) novidades das últimas 24 h, priorizando os canais mais assistidos
    for (const v of videos.filter(v => Date.parse(v.data) >= limiteNovo).sort((a, b) => b.prioridade - a.prioridade || b.data.localeCompare(a.data))) {
      if (lista.length >= VID_N) break; if (usados.has(v.canalId)) continue; usados.add(v.canalId); lista.push({ ...v, novo: true });
    }
    // 2) sugestões aleatórias com peso (canal muito assistido = mais chance)
    let pool = videos.filter(v => !usados.has(v.canalId) && Date.parse(v.data) < limiteNovo);
    while (lista.length < VID_N && pool.length) {
      const total = pool.reduce((s, v) => s + v.prioridade ** 2, 0); let x = Math.random() * total, k = 0;
      for (; k < pool.length - 1; k++) { x -= pool[k].prioridade ** 2; if (x <= 0) break; }
      const v = pool[k]; lista.push(v); usados.add(v.canalId); pool = pool.filter(p => p.canalId !== v.canalId);
    }
    vd.itens = lista; vd.i = 0;
    $('#vid-barras').innerHTML = lista.map(() => '<i><b></b></i>').join('');
    mostrarVideo(0, qd?.i !== 3);
  } catch (e) {
    $('#vid-palco').innerHTML = `<div class="carregando">Vídeos indisponíveis: ${esc(e.message)}.</div>`;
  }
}
function slideVideo(v) {
  return `<div class="vid">
    <button class="vid-capa" style="background-image:url('https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg')" aria-label="Assistir ${esc(v.titulo)}">
      <span class="vid-play">▶</span></button>
    <div class="info">
      <span class="tipo">▶ ${esc(v.canal)} · ${v.novo ? 'novo · ' : ''}${esc(quando(v.data))}</span>
      <h2>${esc(v.titulo)}</h2>
      ${v.views ? `<div class="meta">${v.views.toLocaleString('pt-BR')} visualizações</div>` : ''}
      ${v.descricao ? `<p class="sin" data-fit>${esc(v.descricao)}</p>` : ''}
      <a class="link-ext" href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">Abrir no YouTube ↗</a>
    </div></div>`;
}
function pararPlayer() { try { vd.player?.destroy(); } catch {} vd.player = null; vd.tocando = false; }
function mostrarVideo(i, semTimer) {
  const n = vd.itens.length; if (!n) return;
  if (vd.tocando) return;                                   // vídeo tocando: fica nele
  pararPlayer();
  vd.i = (i + n) % n;
  const v = vd.itens[vd.i], palco = $('#vid-palco');
  const novo = document.createElement('div'); novo.className = 'ss-slide'; novo.innerHTML = slideVideo(v);
  palco.querySelector('.carregando')?.remove(); palco.appendChild(novo);
  encaixar(novo);
  requestAnimationFrame(() => requestAnimationFrame(() => novo.classList.add('on')));
  [...palco.children].slice(0, -1).forEach(x => { x.classList.remove('on'); setTimeout(() => x.remove(), 700); });
  novo.querySelector('.vid-capa').onclick = e => tocarVideo(e.currentTarget, v.id);
  // fundo desfocado com a miniatura, como no Entretenimento
  const f = $('#ss-fundo'), camada = document.createElement('div');
  camada.style.backgroundImage = `url('https://i.ytimg.com/vi/${v.id}/hqdefault.jpg')`;
  f.appendChild(camada); requestAnimationFrame(() => camada.classList.add('on'));
  [...f.children].slice(0, -1).forEach(x => { x.classList.remove('on'); setTimeout(() => x.remove(), 1100); });
  const roda = !semTimer && !document.hidden && qd?.i === 3;
  [...$('#vid-barras').children].forEach((b, k) => {
    b.classList.toggle('feita', k < vd.i);
    const x = b.firstChild; x.style.transition = 'none'; x.style.width = '0';
    if (k === vd.i && roda) { void x.offsetWidth; x.style.transition = `width ${VID_DUR}ms linear`; x.style.width = '100%'; }
  });
  clearTimeout(vd.t);
  if (roda) vd.t = setTimeout(() => mostrarVideo(vd.i + 1), VID_DUR);
}
// player do YouTube (versão sem cookies), carregado só quando você clica para assistir
let ytPronto = null;
function carregarYT() {
  if (ytPronto) return ytPronto;
  ytPronto = new Promise(res => { window.onYouTubeIframeAPIReady = () => res(window.YT); });
  const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true; document.head.appendChild(sc);
  return ytPronto;
}
async function tocarVideo(capa, id) {
  clearTimeout(vd.t);
  [...$('#vid-barras').children].forEach(b => { const x = b.firstChild; x.style.transition = 'none'; });
  const YT = await carregarYT();
  const alvo = document.createElement('div'); capa.replaceWith(alvo); alvo.className = 'vid-capa';
  vd.player = new YT.Player(alvo, {
    host: 'https://www.youtube-nocookie.com', videoId: id, width: '100%', height: '100%',
    playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
    events: {
      onStateChange: e => {
        if (e.data === 1) { vd.tocando = true; Som.tocou('video'); }
        else if (e.data === 2) { vd.tocando = false; Som.pausou('video'); }
        else if (e.data === 0) { vd.tocando = false; Som.terminou('video'); }
      },
    },
  });
  Som.registrar('video', () => { try { vd.player?.pauseVideo(); } catch {} });
}
$('#vid-ant').onclick = () => { vd.tocando = false; mostrarVideo(vd.i - 1); };
$('#vid-prox').onclick = () => { vd.tocando = false; mostrarVideo(vd.i + 1); };


/* =========================================================
   Áudio: um só toca por vez. Enquanto toca, o sub-quadrante não muda;
   se pausar e não retomar em 15 s, a alternância volta.
   ========================================================= */
const ESPERA_PAUSA = 15000;
const Som = {
  fontes: new Map(), ativa: null, espera: null,
  registrar(id, pausar) { this.fontes.set(id, pausar); },
  tocou(id) {
    for (const [k, pausar] of this.fontes) if (k !== id) { try { pausar(); } catch {} }
    clearTimeout(this.espera); this.ativa = id; this.travar(true, '⏸ Alternância pausada enquanto o áudio toca');
  },
  pausou(id) {
    if (this.ativa !== id) return;
    clearTimeout(this.espera);
    this.travar(true, '⏸ Áudio pausado · a alternância volta em 15 s');
    this.espera = setTimeout(() => { if (this.ativa === id) { this.ativa = null; this.travar(false); } }, ESPERA_PAUSA);
  },
  terminou(id) {
    if (this.ativa !== id) return;
    clearTimeout(this.espera); this.ativa = null; this.travar(false); qd.proximo();
  },
  travar(v, txt) { qd.segurar(v); $('#trava').classList.toggle('on', v); if (txt) $('#trava-txt').textContent = txt; },
};
$('#retomar').onclick = () => { clearTimeout(Som.espera); Som.ativa = null; Som.travar(false); };

const ICO_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';
const ICO_PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"/></svg>';
function criarPlayer(el, { id, src, titulo, artista, duracao, capaUrl }) {
  el.innerHTML = `<div class="player">
    <button class="play" aria-label="Tocar">${ICO_PLAY}</button>
    <div class="inf"><div class="pt">${esc(titulo)}</div><div class="pa">${esc(artista)}</div>
      <div class="bar"><i></i></div><div class="tempos"><span class="ta">0:00</span><span class="tt">${esc(duracao || '')}</span></div></div>
    <button class="vel" title="Velocidade">1×</button></div>`;
  const box = el.querySelector('.player'), btn = box.querySelector('.play'), barra = box.querySelector('.bar'), vel = box.querySelector('.vel');
  const a = new Audio(); a.preload = 'none'; a.src = src;
  Som.registrar(id, () => a.pause());
  btn.onclick = () => a.paused ? a.play().catch(() => {}) : a.pause();
  a.addEventListener('play', () => {
    box.classList.add('tocando'); btn.innerHTML = ICO_PAUSA; btn.setAttribute('aria-label', 'Pausar');
    Som.tocou(id);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: titulo, artist: artista, album: 'Meu Dashboard', artwork: capaUrl ? [{ src: capaUrl, sizes: '512x512', type: 'image/png' }] : [] });
      navigator.mediaSession.setActionHandler('play', () => a.play());
      navigator.mediaSession.setActionHandler('pause', () => a.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => { a.currentTime = Math.max(0, a.currentTime - 15); });
      navigator.mediaSession.setActionHandler('seekforward', () => { a.currentTime = Math.min(a.duration || 0, a.currentTime + 15); });
    }
  });
  a.addEventListener('pause', () => {
    box.classList.remove('tocando'); btn.innerHTML = ICO_PLAY; btn.setAttribute('aria-label', 'Tocar');
    if (!a.ended) Som.pausou(id);
  });
  a.addEventListener('ended', () => { a.currentTime = 0; Som.terminou(id); });
  a.addEventListener('timeupdate', () => {
    barra.firstChild.style.width = (a.duration ? a.currentTime / a.duration * 100 : 0) + '%';
    box.querySelector('.ta').textContent = fmtSeg(a.currentTime);
    if (a.duration) box.querySelector('.tt').textContent = fmtSeg(a.duration);
  });
  const buscar = ev => { const r = barra.getBoundingClientRect(); if (a.duration) a.currentTime = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * a.duration; };
  barra.addEventListener('pointerdown', ev => { buscar(ev); barra.setPointerCapture(ev.pointerId); barra.onpointermove = buscar; });
  barra.addEventListener('pointerup', () => { barra.onpointermove = null; });
  const VELS = [1, 1.25, 1.5, 1.75, 2];
  vel.onclick = () => { a.playbackRate = VELS[(VELS.indexOf(a.playbackRate) + 1) % VELS.length]; vel.textContent = a.playbackRate + '×'; };
  return a;
}

/* ---------- Spotify (podcasts da página Notícias) ---------- */
const SHOWS = [
  { id: 'spot-band', uri: 'spotify:show:4Z5CoK9UJq3ykgLbcBTQwP', nome: '123 Segundos — BandNews' },
];
let spotifyPronto = false;
document.querySelectorAll('.spot-abas button').forEach(b => b.onclick = () => {
  document.querySelectorAll('.spot-abas button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.spots .spot').forEach(x => x.classList.toggle('on', x.id === b.dataset.s));
});
window.onSpotifyIframeApiReady = api => {
  spotifyPronto = true;
  for (const s of SHOWS) {
    const alvo = document.createElement('div'); $('#' + s.id).appendChild(alvo);
    api.createController(alvo, { uri: s.uri, width: '100%', height: 152 }, ctl => {
      Som.registrar(s.id, () => ctl.pause());
      let tocando = false;
      ctl.addListener('playback_update', e => {
        const { isPaused, position, duration } = e.data || {};
        const noFim = duration > 0 && position >= duration - 1500;
        if (!isPaused && !noFim && !tocando) { tocando = true; Som.tocou(s.id); document.querySelector(`.spot-abas [data-s="${s.id}"]`)?.click(); }
        else if (tocando && (isPaused || noFim)) { tocando = false; noFim ? Som.terminou(s.id) : Som.pausou(s.id); }
      });
    });
  }
};
function carregarSpotify() {
  const sc = document.createElement('script');
  sc.src = 'https://open.spotify.com/embed/iframe-api/v1'; sc.async = true;
  document.head.appendChild(sc);
  setTimeout(() => {   // reserva: player simples, sem controle de pausa/fim
    if (spotifyPronto) return;
    for (const s of SHOWS) $('#' + s.id).innerHTML = `<iframe title="${esc(s.nome)}" height="152" src="https://open.spotify.com/embed/show/${s.uri.split(':').pop()}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;
  }, 10000);
}

/* =========================================================
   Quadrante grande · Notícias (Inoreader: 3 mais recentes de cada pasta)
   ========================================================= */
const NT_DUR = 10000;
const nt = { itens: [], pastas: [], i: 0, t: null };
function quando(iso) {
  if (!iso) return '';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60e3);
  if (!isFinite(min)) return '';
  if (min < 60) return `há ${Math.max(1, min)} min`;
  if (min < 24 * 60) return `há ${Math.round(min / 60)} h`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}
async function carregarFeeds() {
  let pastas = null, origem = '';
  try {
    const r = await fetch('data/feeds.json?v=' + Date.now(), { cache: 'no-store' });
    if (r.ok) { const d = await r.json(); pastas = d.pastas; origem = d.geradoEm ? `Feeds RSS · atualizado às ${hhmm(new Date(d.geradoEm))}` : 'Feeds RSS'; }
  } catch {}
  if (!pastas?.length) {
    // reserva enquanto o Inoreader não está configurado: newsletters da página Notícias
    try {
      const d = await pegarJSON(NOTICIAS + 'data/hoje.json');
      pastas = (d.secoes || []).map(s => ({ nome: s.nome, itens: (s.itens || []).slice(0, 3).map(x => ({
        titulo: x.titulo, fonte: x.newsletter, link: NOTICIAS, data: d.gerado_em,
        resumo: (Array.isArray(x.paragrafos) ? x.paragrafos : [x.paragrafos]).join(' ') })) }));
      origem = 'Newsletters da página Notícias (feeds RSS indisponíveis)';
    } catch (e) { $('#not-giro').innerHTML = `<div class="carregando erro">Não foi possível ler as notícias (${esc(e.message)}).</div>`; return; }
  }
  nt.pastas = pastas.filter(p => p.itens?.length);
  nt.itens = nt.pastas.flatMap((p, pi) => p.itens.slice(0, 3).map(x => ({ ...x, titulo: desentidade(x.titulo), resumo: desentidade(x.resumo), pasta: p.nome, pi })));
  $('#not-atual').textContent = origem;
  // o sub-quadrante de Notícias dura o tempo de passar todas as notícias (10 s cada)
  $('#s-not').dataset.dur = Math.max(30000, nt.itens.length * NT_DUR);
  $('#pastas').innerHTML = nt.pastas.map((p, k) => `<span data-p="${k}">${esc(p.nome)}</span>`).join('');
  $('#not-pontos').innerHTML = nt.itens.map((x, k) => `<i class="${k && x.pi !== nt.itens[k - 1].pi ? 'sep' : ''}"></i>`).join('');
  $('#not-giro').innerHTML = nt.itens.map((x, k) => `<a class="nt ${x.imagem ? 'img' : ''}" href="${esc(x.link || '#')}" target="_blank" rel="noopener">
      <div class="tx">
        <div class="fonte"><b>${esc(x.pasta)}</b>${x.fonte ? ' · ' + esc(x.fonte) : ''}${x.data ? ' · ' + esc(quando(x.data)) : ''}</div>
        <h3>${esc(x.titulo)}</h3>
        ${x.resumo ? `<p data-fit>${esc(x.resumo)}</p>` : ''}
      </div>
      ${x.imagem ? `<div class="foto" style="background-image:url('${esc(x.imagem).replace(/'/g, '%27')}')"></div>` : ''}
    </a>`).join('');
  // imagem que não carrega (link quebrado, bloqueio do site): a notícia ocupa o card inteiro
  [...$('#not-giro').children].forEach((el, k) => {
    const src = nt.itens[k].imagem; if (!src) return;
    const im = new Image();
    im.onerror = () => { el.querySelector('.foto')?.remove(); el.classList.remove('img'); encaixar(el); };
    im.src = src;
  });
  encaixar($('#not-giro'));
  mostrarNoticia(qd?.i === 0 ? Math.min(nt.i, nt.itens.length - 1) : 0, qd?.i !== 0);
}
// desfaz entidades HTML que escaparam dos feeds (ex.: &aacute;)
function desentidade(t) {
  if (!t || !/&(#x?[0-9a-f]+|[a-z]+);/i.test(t)) return t;
  const ta = document.createElement('textarea');
  for (let i = 0; i < 3 && /&(#x?[0-9a-f]+|[a-z]+);/i.test(t); i++) { ta.innerHTML = t; if (ta.value === t) break; t = ta.value; }
  return t;
}
function mostrarNoticia(i, semTimer) {
  const n = nt.itens.length; if (!n) return;
  nt.i = (i + n) % n;
  document.querySelectorAll('#not-giro .nt').forEach((el, k) => el.classList.toggle('on', k === nt.i));
  document.querySelectorAll('#not-pontos i').forEach((el, k) => el.classList.toggle('on', k === nt.i));
  document.querySelectorAll('#pastas span').forEach((el, k) => el.classList.toggle('on', k === nt.itens[nt.i].pi));
  clearTimeout(nt.t);
  if (!semTimer && !document.hidden && qd?.i === 0) nt.t = setTimeout(() => mostrarNoticia(nt.i + 1), NT_DUR);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && qd?.i === 0) mostrarNoticia(nt.i); });

/* podcast do dia (página Notícias) */
let podAtual = null;
async function carregarPodcastDia() {
  try {
    const d = await pegarJSON(NOTICIAS + 'data/hoje.json');
    if (d.audio && d.audio !== podAtual && Som.ativa !== 'pod-dia') {
      podAtual = d.audio; Som.fontes.delete('pod-dia');
      criarPlayer($('#pod-dia'), { id: 'pod-dia', src: NOTICIAS + d.audio, titulo: 'Podcast do dia · Notícias', artista: `${d.data_extenso || ''}${d.audio_duracao ? ' · ' + d.audio_duracao : ''}`, duracao: d.audio_duracao, capaUrl: NOTICIAS + 'icon-512.png' });
    } else if (!d.audio) $('#pod-dia').innerHTML = '<p class="muted">O podcast de hoje ainda não saiu.</p>';
  } catch { $('#pod-dia').innerHTML = '<p class="muted">Podcast do dia indisponível.</p>'; }
}

/* =========================================================
   Quadrante grande · Homilia
   ========================================================= */
const MISTERIOS = {"gozosos": {"nome": "Mistérios Gozosos", "t": ["A anunciação do Anjo Gabriel a Maria", "A visita de Maria a sua prima Isabel", "O nascimento de Jesus em Belém", "A apresentação de Jesus no Templo", "A perda e o encontro de Jesus no Templo"]}, "luminosos": {"nome": "Mistérios Luminosos", "t": ["O batismo de Jesus no rio Jordão", "A autorrevelação de Jesus nas bodas de Caná", "O anúncio do Reino de Deus e o convite à conversão", "A transfiguração de Jesus no monte Tabor", "A instituição da Eucaristia"]}, "dolorosos": {"nome": "Mistérios Dolorosos", "t": ["A agonia de Jesus no Horto das Oliveiras", "A flagelação de Jesus", "A coroação de espinhos", "Jesus carrega a cruz até o Calvário", "A crucifixão e morte de Jesus"]}, "gloriosos": {"nome": "Mistérios Gloriosos", "t": ["A ressurreição de Jesus", "A ascensão de Jesus ao céu", "A vinda do Espírito Santo sobre Maria e os Apóstolos", "A assunção de Maria ao céu", "A coroação de Maria como Rainha do céu e da terra"]}};
const TERCO_DIA = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];   // domingo a sábado, como na página do Terço
const COR_LIT = { roxo: '#9b59d0', verde: '#2ecc71', branco: '#f4f1e8', vermelho: '#e74c3c', rosa: '#ff8fb8', preto: '#555', dourado: '#f1c40f' };
async function carregarHomilia() {
  if (Som.ativa === 'homilia') return;          // não recarrega no meio da reprodução
  const el = $('#s-hom');
  try {
    const h = await pegarJSON(HOMILIA + 'data/hoje.json');
    const cor = COR_LIT[fold(h.cor)] || '#ccc';
    const ehHoje = h.data === chaveDia(new Date());
    Som.fontes.delete('homilia');
    el.innerHTML = `<div class="hom">
      <div class="hom-cab"><span class="cor" style="background:${cor};--c:${cor}"></span>
        <div><h3>${esc(h.celebracao || 'Liturgia do dia')}</h3><small>${esc([h.data_extenso, h.tempo, h.ano, h.cor && 'cor ' + h.cor].filter(Boolean).join(' · '))}${ehHoje ? '' : ' (última disponível)'}</small></div></div>
      <div id="hom-player"></div>
      <div class="leits">${(h.leituras || []).map(l => `<div class="leit-c"><small>${esc(l.tipo)}</small><b>${esc(l.ref)}</b>${l.resumo ? `<p data-fit>${esc(l.resumo)}</p>` : ''}</div>`).join('')}</div>
      <div class="duas">
        ${(h.dsi || []).length ? `<div class="bloco"><em>À luz da Doutrina Social</em><p data-fit>${esc(h.dsi.join(' '))}</p></div>` : ''}
        ${h.viver ? `<div class="bloco"><em>Para viver hoje</em><p data-fit>${esc(h.viver)}</p></div>` : ''}
        ${(() => { const m = MISTERIOS[TERCO_DIA[new Date().getDay()]]; return `<a class="bloco terco" href="${HOMILIA}terco/" target="_blank" rel="noopener"><em>📿 Terço de hoje</em><b>${esc(m.nome)}</b><ol>${m.t.map(x => `<li>${esc(x)}</li>`).join('')}</ol><span class="link-ext">Rezar o terço ↗</span></a>`; })()}
      </div>
    </div>`;
    if (h.audio) criarPlayer($('#hom-player'), { id: 'homilia', src: HOMILIA + h.audio, titulo: 'Homilia · ' + (h.celebracao || 'Liturgia do dia'), artista: `${h.data_extenso || ''}${h.audio_duracao ? ' · ' + h.audio_duracao : ''}`, duracao: h.audio_duracao, capaUrl: HOMILIA + 'icon-512.png' });
    else $('#hom-player').innerHTML = '<p class="muted">O áudio de hoje ainda não está disponível.</p>';
    encaixar(el);
  } catch (e) {
    el.innerHTML = `<div class="carregando erro">Não foi possível ler a Homilia (${esc(e.message)}).</div>`;
  }
}

// Players de podcast crescem para ocupar os 40% do sub-quadrante de Notícias (152 a 352 px)
function ajustarPodcasts() {
  const area = document.querySelector('.pod-area'); if (!area) return;
  const abas = document.querySelector('.spot-abas');
  const extra = abas && getComputedStyle(abas).display !== 'none' ? abas.offsetHeight + 8 : 0;
  const livre = area.clientHeight - 12 - extra;
  const h = Math.max(152, Math.min(352, livre));
  document.documentElement.style.setProperty('--pod-h', h + 'px');
}
addEventListener('resize', () => setTimeout(ajustarPodcasts, 160));


/* =========================================================
   Novidades das minhas páginas (Sessão, Notícias, Homilia, Inspiração, Dados & Esportes)
   Cada página publica um JSON; quando algo novo sai, aparece na aba "Novidades" do Q2,
   ganha um ponto no atalho do topo e o Q2 pula para essa aba uma vez.
   ========================================================= */
const TIPO_SESSAO = { filmes: 'filme', streaming: 'série', leitura: 'livro', games: 'jogo' };
const NOV = [
  { id: 'noticias', nome: 'Notícias', ico: '📰', url: NOTICIAS, dados: NOTICIAS + 'data/hoje.json', fresco: true,
    ler: d => ({ quando: d.gerado_em, titulo: d.manchete?.titulo, sub: `Resumo das newsletters · ${d.total_emails ?? ''} e-mails`.replace(' ·  e-mails', ''), audio: d.audio_duracao }) },
  { id: 'homilia', nome: 'Homilia', ico: '✝️', url: HOMILIA, dados: HOMILIA + 'data/hoje.json', fresco: true,
    ler: d => ({ quando: d.gerado_em, titulo: d.celebracao, sub: [d.tempo, d.cor && 'cor ' + d.cor].filter(Boolean).join(' · '), audio: d.audio_duracao }) },
  { id: 'inspiracao', nome: 'Inspiração', ico: '🌿', url: INSP_URL, dados: INSP_URL + 'data/hoje.json', fresco: true,
    ler: d => ({ quando: d.gerado_em, titulo: d.titulo, sub: [d.turno === 'tarde' ? 'Pausa da tarde' : 'Pausa da manhã', d.tema].filter(Boolean).join(' · '), audio: d.audio_duracao }) },
  { id: 'dados', nome: 'Dados & Esportes', ico: '📊', url: PAGES + '/dados-esportes/', dados: PAGES + '/dados-esportes/data/latest.json', fresco: false,
    ler: d => {
      const novas = (d.materias || []).filter(m => m.nova);
      const m = novas[0] || d.materias?.[0];
      return { quando: d.gerado_em, titulo: d.topico?.titulo || m?.texto?.titulo,
        sub: [m?.kicker, novas.length ? `${novas.length} ${novas.length === 1 ? 'matéria nova' : 'matérias novas'}` : ''].filter(Boolean).join(' · '),
        audio: d.audio_duracao || d.audio?.duracao };
    } },
  { id: 'sessao', nome: 'Sessão', ico: '🎬', url: SESSAO },   // preenchida por carregarSessao()
];
const novEstado = {};          // id → {quando, titulo, sub, audio}
let novVisto = {};             // id → ISO da última novidade já vista (clicada)
try { novVisto = JSON.parse(localStorage.getItem('dash-nov-visto') || '{}'); } catch {}
const novConhecido = {};       // id → ISO já mostrado nesta sessão (para detectar chegada)
let novPrimeira = true;
const NOV_JANELA = 24 * 3600e3;

function novEhNova(id) {
  const e = novEstado[id]; if (!e?.quando) return false;
  const t = Date.parse(e.quando);
  if (!(Date.now() - t < NOV_JANELA)) return false;
  return !novVisto[id] || t > Date.parse(novVisto[id]);
}
function novMarcarVisto(id) {
  const e = novEstado[id]; if (!e?.quando) return;
  novVisto[id] = e.quando;
  try { localStorage.setItem('dash-nov-visto', JSON.stringify(novVisto)); } catch {}
  renderNovidades();
}
function novSessao(todos) {
  const ult = todos.filter(it => it.addedAt).sort((a, b) => b.addedAt.localeCompare(a.addedAt))[0];
  if (!ult) return;
  const n24 = todos.filter(it => it.addedAt && Date.now() - Date.parse(it.addedAt) < NOV_JANELA).length;
  novEstado.sessao = { quando: ult.addedAt, titulo: ult.title,
    sub: [`Entrou ${TIPO_SESSAO[ult.media] ? 'um ' + TIPO_SESSAO[ult.media] : 'um título'}`.replace('um série', 'uma série'), n24 > 1 ? `${n24} títulos novos em 24 h` : ''].filter(Boolean).join(' · ') };
  novChegou();
}
async function carregarNovidades() {
  await Promise.all(NOV.filter(p => p.dados).map(async p => {
    try { const d = await pegarJSON(p.dados, p.fresco); const e = p.ler(d); if (e?.titulo) novEstado[p.id] = e; } catch {}
  }));
  novChegou();
}
function novChegou() {
  let chegou = false;
  for (const p of NOV) {
    const e = novEstado[p.id]; if (!e?.quando) continue;
    if (!novPrimeira && novConhecido[p.id] !== e.quando && novEhNova(p.id)) chegou = true;
    novConhecido[p.id] = e.quando;
  }
  novPrimeira = false;
  renderNovidades();
  // algo novo acabou de sair: o Q2 mostra a aba Novidades (sem atropelar áudio tocando)
  if (chegou && !Som.ativa && q2 && q2.i !== 3) q2.ir(3);
}
function renderNovidades() {
  const lista = NOV.filter(p => novEstado[p.id]?.titulo)
    .sort((a, b) => Date.parse(novEstado[b.id].quando) - Date.parse(novEstado[a.id].quando));
  const nNovas = NOV.filter(p => novEhNova(p.id)).length;
  $('#nov-cont').hidden = !nNovas; $('#nov-cont').textContent = nNovas;
  document.querySelectorAll('.atalhos a[data-nov]').forEach(a => a.classList.toggle('novo', novEhNova(a.dataset.nov)));
  if (!lista.length) { $('#nov').innerHTML = '<div class="carregando">Nenhuma novidade das suas páginas ainda.</div>'; return; }
  $('#nov').innerHTML = lista.map(p => {
    const e = novEstado[p.id], nova = novEhNova(p.id);
    return `<a class="nov-it${nova ? ' nova' : ''}" data-nov="${p.id}" href="${p.url}" target="_blank" rel="noopener">
      <span class="ico">${p.ico}</span>
      <span class="tx"><small><b>${esc(p.nome)}</b> · ${esc(quando(e.quando))}${nova ? ' <em>novo</em>' : ''}</small>
        <strong>${esc(e.titulo)}</strong>
        ${e.sub || e.audio ? `<span class="sub">${esc(e.sub || '')}${e.audio ? `${e.sub ? ' · ' : ''}🎧 ${esc(e.audio)}` : ''}</span>` : ''}</span></a>`;
  }).join('');
  ajustarNov();
}
// encaixa a lista no card: primeiro tira a linha de detalhe, depois deixa o título em uma linha
function ajustarNov() {
  const el = $('#nov'); el.classList.remove('compacto', 'mini');
  if (!el.offsetParent) return;
  if (el.scrollHeight > el.clientHeight + 2) el.classList.add('compacto');
  if (el.scrollHeight > el.clientHeight + 2) el.classList.add('mini');
}
addEventListener('resize', () => setTimeout(ajustarNov, 160));
// clicar no atalho ou no item marca a novidade como vista
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[data-nov]'); if (a) novMarcarVisto(a.dataset.nov);
});

/* =========================================================
   Início
   ========================================================= */
const q1 = new Giro($('#q1'), i => {
  $('#q1-rot').textContent = ['Hoje', 'Previsão do tempo', 'Luz e protocolos'][i];
  if (i === 2) renderLuz();
});
const q2 = new Giro($('#q2'), i => {
  $('#q2-link').href = Q2_LINKS[i][0]; $('#q2-link').textContent = Q2_LINKS[i][1];
  if (i === 1 && ultimoResumo) renderResumo(ultimoResumo);
  if (i === 2) mostrarInspiracao();
  if (i === 3) requestAnimationFrame(ajustarNov);
  $('#q2-link').hidden = !Q2_LINKS[i][0];
  requestAnimationFrame(() => encaixar($('#q2')));
});
const LINKS = [['https://www.inoreader.com/', 'Abrir Inoreader ↗'], [HOMILIA, 'Abrir a Homilia ↗'], [SESSAO, 'Abrir a Sessão ↗'], ['https://www.youtube.com/feed/subscriptions', 'Abrir o YouTube ↗']];
const qd = new Giro($('#qd'), i => {
  $('#qd').classList.toggle('ent', i === 2 || i === 3);
  $('#qd-link').href = LINKS[i][0]; $('#qd-link').textContent = LINKS[i][1];
  i === 0 ? mostrarNoticia(0) : clearTimeout(nt.t);
  i === 2 ? mostrarSessao(0) : clearTimeout(ss.t);
  if (i === 3) mostrarVideo(vd.tocando ? vd.i : 0); else { clearTimeout(vd.t); if (!vd.tocando) pararPlayer(); }
  requestAnimationFrame(() => encaixar($('#qd')));
});

relogio(); setInterval(relogio, 1000);
ajustarPodcasts();
renderCal(); renderLuz();
carregarTempo();
carregarAgenda(); carregarResumo(); carregarInspiracao(); carregarSessao(); carregarVideos(); carregarFeeds(); carregarPodcastDia(); carregarHomilia(); carregarSpotify(); carregarNovidades();

let diaAtual = chaveDia(new Date());
setInterval(() => {
  const d = chaveDia(new Date());
  if (d !== diaAtual) { diaAtual = d; calDesloc = 0; renderCal(); carregarHomilia(); }
  if (agenda) renderAgenda();
}, 60e3);
setInterval(carregarTempo, 20 * 60e3);
setInterval(carregarAgenda, 10 * 60e3);
setInterval(carregarResumo, 15 * 60e3);
setInterval(carregarVideos, 60 * 60e3);
setInterval(carregarFeeds, 5 * 60e3);
setInterval(carregarNovidades, 5 * 60e3);
setInterval(carregarSessao, 15 * 60e3);
setInterval(() => { if (!Som.ativa) { carregarPodcastDia(); carregarHomilia(); } }, 30 * 60e3);

/* ---------- leveza: pausa a animação do fundo quando a página não está visível ---------- */
const marcarVisibilidade = () => document.documentElement.classList.toggle('oculto', document.visibilityState !== 'visible');
document.addEventListener('visibilitychange', marcarVisibilidade); marcarVisibilidade();

/* ---------- tela sempre ligada (Screen Wake Lock) ---------- */
// Enquanto o dashboard estiver visível, a tela não apaga e o aparelho não suspende.
// Ligado por padrão; a escolha fica guardada neste aparelho.
const Acordado = {
  trava: null,
  get querido() { return ls.get('dash-tela-ligada') !== false; },
  async pedir() {
    if (!('wakeLock' in navigator) || !this.querido || document.visibilityState !== 'visible' || this.trava) return this.mostrar();
    try {
      this.trava = await navigator.wakeLock.request('screen');
      this.trava.addEventListener('release', () => { this.trava = null; this.mostrar(); });
    } catch { this.trava = null; }
    this.mostrar();
  },
  async soltar() { try { await this.trava?.release(); } catch {} this.trava = null; this.mostrar(); },
  mostrar() {
    const b = $('#acordado'); if (!b) return;
    b.hidden = !('wakeLock' in navigator);
    const ativo = !!this.trava;
    b.classList.toggle('on', ativo); b.classList.toggle('off', !ativo);
    b.textContent = ativo ? '☀ Tela ligada' : (this.querido ? '☀ Manter tela ligada' : '☾ Tela pode apagar');
  },
};
$('#acordado').onclick = async () => {
  if (Acordado.trava) { ls.set('dash-tela-ligada', false); await Acordado.soltar(); }
  else { ls.set('dash-tela-ligada', true); await Acordado.pedir(); }
};
// o navegador solta a trava quando a aba some; ao voltar, pede de novo
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Acordado.pedir(); });
// alguns navegadores só liberam depois de um toque na página
addEventListener('pointerdown', e => { if (!Acordado.trava && !e.target.closest('#acordado')) Acordado.pedir(); }, { passive: true });
Acordado.pedir();

/* ---------- instalação (PWA) ---------- */
let pedidoInstalar = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; $('#instalar').hidden = false; });
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (ios && !instalado) $('#instalar').hidden = false;
$('#instalar').onclick = async () => {
  if (pedidoInstalar) { pedidoInstalar.prompt(); await pedidoInstalar.userChoice; pedidoInstalar = null; $('#instalar').hidden = true; }
  else $('#folha').hidden = false;
};
$('#folha-ok').onclick = () => { $('#folha').hidden = true; };
addEventListener('appinstalled', () => { $('#instalar').hidden = true; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
