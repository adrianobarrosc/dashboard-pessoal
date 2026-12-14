// Lê o feed RSS público de cada canal do YouTube listado em canais.json e grava data/videos.json
// com os vídeos dos últimos 30 dias (sem Shorts), até 6 por canal.
import { XMLParser } from 'fast-xml-parser';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SAIDA = process.argv[2] || 'data/videos.json';
const DIAS = 30, POR_CANAL = 6, PARALELO = 8;
const { canais } = JSON.parse(readFileSync('canais.json', 'utf8'));
const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t' });
const lista = v => v == null ? [] : Array.isArray(v) ? v : [v];
const txt = v => v == null ? '' : typeof v === 'object' ? String(v['#t'] ?? '') : String(v);
const corta = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
const limite = Date.now() - DIAS * 864e5;

async function lerCanal(c) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${c.id}`, { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (dashboard-pessoal)' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const doc = xml.parse(await r.text());
    return lista(doc.feed?.entry).map(e => {
      const link = lista(e.link).map(l => l['@href']).find(Boolean) || '';
      const g = e['media:group'] || {};
      const views = +(g['media:community']?.['media:statistics']?.['@views'] || 0);
      return {
        id: txt(e['yt:videoId']), titulo: txt(e.title), canal: c.nome, canalId: c.id, prioridade: c.prioridade,
        data: txt(e.published), descricao: corta(txt(g['media:description']).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim(), 400),
        views, shorts: /\/shorts\//.test(link),
      };
    }).filter(v => v.id && !v.shorts && Date.parse(v.data) >= limite).slice(0, POR_CANAL).map(({ shorts, ...v }) => v);
  } finally { clearTimeout(t); }
}

const videos = []; let ok = 0, falhas = 0;
for (let i = 0; i < canais.length; i += PARALELO) {
  const lote = canais.slice(i, i + PARALELO);
  const res = await Promise.allSettled(lote.map(lerCanal));
  res.forEach((r, k) => { if (r.status === 'fulfilled') { ok++; videos.push(...r.value); } else { falhas++; console.error(`  ✗ ${lote[k].nome}: ${r.reason?.message || r.reason}`); } });
}
if (!ok) { console.error('Nenhum canal pôde ser lido.'); process.exit(1); }
videos.sort((a, b) => b.data.localeCompare(a.data));
mkdirSync(SAIDA.replace(/\/[^/]*$/, '') || '.', { recursive: true });
writeFileSync(SAIDA, JSON.stringify({ geradoEm: new Date().toISOString(), videos }));
console.log(`${videos.length} vídeos de ${ok} canais (${falhas} canais com falha) gravados em ${SAIDA}.`);
