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
    </div>
    <div class="cal-mes">
      <div class="titulo"><button data-m="-1" aria-label="Mês anterior">‹</button>
        <span>${mesAno(base)}</span>
        <button data-m="1" aria-label="Próximo mês">›</button></div>
      <div class="cal-g">${cel}</div>
    </div></div>`;
  $('#s-cal').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { calDesloc += +b.dataset.m; renderCal(); });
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
      '&hourly=temperature_2m,precipitation_probability,weather_code,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=auto&forecast_days=5';
    const t = await pegarJSON(u, false);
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
   Q1 · Rede e velocidade
   ========================================================= */
const CF = 'https://speed.cloudflare.com';
let redeInfo = null, medindo = false;
function tipoConexao() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!navigator.onLine) return { nome: 'Sem conexão', ico: '⛔', off: true, c };
  const t = c?.type;
  const nome = t === 'wifi' ? 'Wi-Fi' : t === 'cellular' ? 'Dados móveis' : t === 'ethernet' ? 'Cabo (Ethernet)' : 'Conectado';
  const ico = t === 'cellular' ? '📶' : t === 'ethernet' ? '🔌' : '🛜';
  return { nome, ico, c, celular: t === 'cellular' };
}
async function identificarRede() {
  try {
    const r = await pegarJSON('https://ipwho.is/?lang=pt-BR', true);
    if (r.success === false) throw new Error(r.message);
    redeInfo = { isp: r.connection?.isp || r.connection?.org, org: r.connection?.org, asn: r.connection?.asn, ip: r.ip, local: [r.city, r.region_code].filter(Boolean).join(' · ') };
  } catch {
    try {
      const r = await pegarJSON('https://ipapi.co/json/', true);
      redeInfo = { isp: r.org, asn: r.asn, ip: r.ip, local: [r.city, r.region_code].filter(Boolean).join(' · ') };
    } catch { redeInfo = { isp: null }; }
  }
  renderRede();
}
function arco(frac) {
  const L = 282.7; // comprimento do arco (r=60, 270°)
  return `<svg viewBox="0 0 160 140" aria-hidden="true">
    <defs><linearGradient id="gv" x1="0" x2="1"><stop offset="0" style="stop-color:var(--ok)"/><stop offset=".55" style="stop-color:var(--realce)"/><stop offset="1" style="stop-color:var(--rosa)"/></linearGradient></defs>
    <path d="M37.6 122.4 A60 60 0 1 1 122.4 122.4" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="11" stroke-linecap="round"/>
    <path d="M37.6 122.4 A60 60 0 1 1 122.4 122.4" fill="none" stroke="url(#gv)" stroke-width="11" stroke-linecap="round"
      stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - Math.max(0.001, Math.min(1, frac)))}" style="transition:stroke-dashoffset .4s"/>
  </svg>`;
}
const escala = v => Math.log10(1 + v) / Math.log10(1001); // 0–1000 Mbps em escala log
function renderRede(vivo) {
  const t = tipoConexao(), v = vivo || ls.get('dash-vel');
  const c = t.c;
  const det = [];
  if (redeInfo?.ip) det.push(`IP público <b>${esc(redeInfo.ip)}</b>`);
  if (redeInfo?.asn) det.push(`ASN <b>${esc(redeInfo.asn)}</b>`);
  if (redeInfo?.local) det.push(`Saída em <b>${esc(redeInfo.local)}</b>`);
  if (c?.effectiveType) det.push(`Qualidade estimada <b>${c.effectiveType.toUpperCase()}</b>${c.rtt ? ` · ${c.rtt} ms` : ''}`);
  const down = v?.down, quando = v?.quando ? `Medido às ${hhmm(new Date(v.quando))}` : 'Ainda não medido';
  $('#s-rede').innerHTML = `<div class="rede">
    <div class="rede-id">
      <span class="tipo ${t.off ? 'off' : ''}">${t.ico} ${esc(t.nome)}</span>
      <div class="isp">${esc(redeInfo?.isp || (redeInfo ? 'Provedor não identificado' : 'Identificando a rede…'))}</div>
      <div class="det">${det.join('<br>')}</div>
    </div>
    <div class="medidor">
      ${arco(down ? escala(down) : 0)}
      <div class="val">${down ? (down >= 100 ? Math.round(down) : down.toFixed(1)) : '—'}</div>
      <div class="un">Mbps · download</div>
      <div class="linha"><span>Upload <b>${v?.up ? (v.up >= 100 ? Math.round(v.up) : v.up.toFixed(1)) + ' Mbps' : '—'}</b></span><span>Latência <b>${v?.ping ? Math.round(v.ping) + ' ms' : '—'}</b></span></div>
      <button class="botao" id="testar" ${medindo || t.off ? 'disabled' : ''}>${medindo ? (vivo?.fase || 'Medindo…') : '⚡ Testar velocidade'}</button>
      <span class="quando">${medindo ? 'Teste em andamento' : quando}</span>
    </div></div>`;
  const b = $('#testar'); if (b) b.onclick = () => medirVelocidade();
}
async function medirVelocidade() {
  if (medindo || !navigator.onLine) return;
  medindo = true;
  const t = tipoConexao();
  const bytes = t.celular ? 5e6 : 25e6;
  const r = { down: 0, up: 0, ping: 0, fase: 'Latência…' };
  renderRede(r);
  try {
    const pings = [];
    for (let k = 0; k < 6; k++) {
      const t0 = performance.now();
      await fetch(`${CF}/__down?bytes=0&r=${Math.random()}`, { cache: 'no-store' });
      pings.push(performance.now() - t0);
    }
    r.ping = pings.sort((a, b) => a - b)[1];
    r.fase = 'Download…'; renderRede(r);
    const resp = await fetch(`${CF}/__down?bytes=${bytes}&r=${Math.random()}`, { cache: 'no-store' });
    const leitor = resp.body.getReader();
    let lido = 0, t0 = performance.now(), ult = 0;
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      lido += value.length;
      const dt = (performance.now() - t0) / 1000;
      if (dt > 0.25 && performance.now() - ult > 250) { r.down = lido * 8 / dt / 1e6; ult = performance.now(); renderRede(r); }
      if (dt > 10) { leitor.cancel(); break; }
    }
    r.down = lido * 8 / ((performance.now() - t0) / 1000) / 1e6;
    r.fase = 'Upload…'; renderRede(r);
    try {
      const corpo = new Blob([new Uint8Array(t.celular ? 1e6 : 4e6)], { type: 'text/plain' });
      const u0 = performance.now();
      await fetch(`${CF}/__up?r=${Math.random()}`, { method: 'POST', body: corpo, cache: 'no-store' });
      r.up = corpo.size * 8 / ((performance.now() - u0) / 1000) / 1e6;
    } catch {}
    ls.set('dash-vel', { down: r.down, up: r.up, ping: r.ping, quando: Date.now() });
  } catch {
    const c = tipoConexao().c;
    if (c?.downlink) ls.set('dash-vel', { down: c.downlink, up: 0, ping: c.rtt || 0, quando: Date.now(), estimado: true });
  }
  medindo = false;
  renderRede();
}
function aoMostrarRede() {
  const v = ls.get('dash-vel'), t = tipoConexao();
  const velho = !v || Date.now() - v.quando > 15 * 60e3;
  if (velho && !t.celular && !t.c?.saveData) setTimeout(medirVelocidade, 600);
}
['online', 'offline'].forEach(e => addEventListener(e, () => { renderRede(); identificarRede(); }));
(navigator.connection || {}).addEventListener?.('change', () => { renderRede(); identificarRede(); });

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
const Q2_LINKS = [['https://calendar.google.com/calendar/r/day', 'Abrir agenda ↗'], ['https://claude.ai/', 'Abrir resumo ↗'], ['', '']];

/* =========================================================
   Q2 · Inspiração: alterna citação e dica (produtividade → tecnologia → saúde);
   o conteúdo de cada tipo muda a cada hora
   ========================================================= */
let inspiracao = null;
const CAT = { produtividade: '⚡ Produtividade', tecnologia: '💻 Tecnologia', saude: '🌿 Saúde' };
const CATS = Object.keys(CAT);
async function carregarInspiracao() {
  try { inspiracao = await pegarJSON('inspiracao.json', false); } catch { inspiracao = null; }
  mostrarInspiracao(false);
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
      <span class="autor">${esc(c.a)}</span>`;
  } else {
    const cat = CATS[Math.floor(n / 2) % CATS.length];
    const d = daHora(inspiracao.dicas[cat], 2 + CATS.indexOf(cat));
    el.innerHTML = `<span class="tipo">${CAT[cat]} · dica da hora</span>
      <h3>${esc(d.t)}</h3>
      ${d.k ? `<div class="kbd">${d.k.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : ''}
      <p>${esc(d.d)}</p>
      ${d.f ? `<span class="fonte">${esc(d.f)}</span>` : ''}`;
  }
}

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
  { id: 'spot-g1', uri: 'spotify:show:7fzhxpt0RgWaLFYydsv2b4', nome: 'Resumão Diário — G1' },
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
  nt.itens = nt.pastas.flatMap((p, pi) => p.itens.slice(0, 3).map(x => ({ ...x, pasta: p.nome, pi })));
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
  encaixar($('#not-giro'));
  mostrarNoticia(qd?.i === 0 ? Math.min(nt.i, nt.itens.length - 1) : 0, qd?.i !== 0);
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
   Início
   ========================================================= */
const q1 = new Giro($('#q1'), i => {
  $('#q1-rot').textContent = ['Hoje', 'Previsão do tempo', 'Conexão'][i];
  if (i === 2) aoMostrarRede();
});
const q2 = new Giro($('#q2'), i => {
  $('#q2-link').href = Q2_LINKS[i][0]; $('#q2-link').textContent = Q2_LINKS[i][1];
  if (i === 1 && ultimoResumo) renderResumo(ultimoResumo);
  if (i === 2) mostrarInspiracao();
  $('#q2-link').hidden = !Q2_LINKS[i][0];
  requestAnimationFrame(() => encaixar($('#q2')));
});
const LINKS = [['https://www.inoreader.com/', 'Abrir Inoreader ↗'], [HOMILIA, 'Abrir a Homilia ↗'], [SESSAO, 'Abrir a Sessão ↗']];
const qd = new Giro($('#qd'), i => {
  $('#qd').classList.toggle('ent', i === 2);
  $('#qd-link').href = LINKS[i][0]; $('#qd-link').textContent = LINKS[i][1];
  i === 0 ? mostrarNoticia(0) : clearTimeout(nt.t);
  i === 2 ? mostrarSessao(0) : clearTimeout(ss.t);
  requestAnimationFrame(() => encaixar($('#qd')));
});

relogio(); setInterval(relogio, 1000);
ajustarPodcasts();
renderCal(); renderRede();
carregarTempo(); identificarRede();
carregarAgenda(); carregarResumo(); carregarInspiracao(); carregarSessao(); carregarFeeds(); carregarPodcastDia(); carregarHomilia(); carregarSpotify();

let diaAtual = chaveDia(new Date());
setInterval(() => {
  const d = chaveDia(new Date());
  if (d !== diaAtual) { diaAtual = d; calDesloc = 0; renderCal(); carregarHomilia(); }
  if (agenda) renderAgenda();
}, 60e3);
setInterval(carregarTempo, 20 * 60e3);
setInterval(carregarAgenda, 10 * 60e3);
setInterval(carregarResumo, 15 * 60e3);
setInterval(carregarSessao, 60 * 60e3);
setInterval(carregarFeeds, 5 * 60e3);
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
    b.textContent = ativo ? '☀ Tela ligada' : (this.querido ? '☀ Tela ligada (toque para ativar)' : '☾ Tela pode apagar');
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
