// Lê os feeds RSS de cada pasta e grava data/feeds.json com as 3 notícias mais recentes de cada uma.
import { XMLParser } from 'fast-xml-parser';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';

const SAIDA = process.argv[2] || 'data/feeds.json';
const POR_PASTA = 3;

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t', removeNSPrefix: false });
const lista = v => v == null ? [] : Array.isArray(v) ? v : [v];
const texto = v => v == null ? '' : typeof v === 'object' ? (v['#t'] ?? v['#text'] ?? '') + '' : v + '';
const limpar = h => texto(h).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
const corta = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
function imagemDe(it) {
  const m = lista(it['media:content']).concat(lista(it['media:thumbnail'])).concat(lista(it['media:group']?.['media:content']));
  for (const x of m) if (x?.['@url'] && !/\.(mp3|mp4)(\?|$)/i.test(x['@url'])) return x['@url'];
  for (const e of lista(it.enclosure)) if (/^image\//.test(e?.['@type'] || '') || /\.(jpe?g|png|webp)(\?|$)/i.test(e?.['@url'] || '')) return e['@url'];
  for (const l of lista(it.link)) if (l?.['@rel'] === 'enclosure' && /^image\//.test(l['@type'] || '')) return l['@href'];
  const html = texto(it['content:encoded']) + texto(it.description) + texto(it.content) + texto(it.summary);
  const g = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return g ? g[1].replace(/&amp;/g, '&') : '';
}
function linkDe(it) {
  if (typeof it.link === 'string') return it.link;
  for (const l of lista(it.link)) { if (typeof l === 'string') return l; if (!l['@rel'] || l['@rel'] === 'alternate') return l['@href']; }
  return texto(it.guid);
}
// Fonte das pastas: o arquivo feeds.opml (exportado do leitor de RSS) ou, se existir, o secret INOREADER_FEEDS
// ("Nome|endereço RSS da pasta", uma por linha).
const LINHAS = (process.env.INOREADER_FEEDS || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
let config = [];
if (LINHAS.length) {
  config = LINHAS.map((l, n) => { const p = l.split('|').map(s => s.trim()); const url = p.pop(); return { nome: p[0] || '', feeds: [{ url, titulo: '' }] }; });
} else if (existsSync(process.argv[3] || 'feeds.opml')) {
  const op = xml.parse(readFileSync(process.argv[3] || 'feeds.opml', 'utf8'));
  for (const pasta of lista(op.opml?.body?.outline)) {
    const filhos = lista(pasta.outline).filter(o => o['@xmlUrl']);
    if (!filhos.length) continue;
    const vistos = new Set();
    config.push({ nome: pasta['@title'] || pasta['@text'], feeds: filhos.filter(o => !vistos.has(o['@xmlUrl'].replace(/^https?:\/\/|\/$/g, '')) && vistos.add(o['@xmlUrl'].replace(/^https?:\/\/|\/$/g, '')))
      .map(o => ({ url: o['@xmlUrl'], titulo: o['@title'] || o['@text'] || '' })) });
  }
}
if (!config.length) { console.log('Sem feeds.opml nem INOREADER_FEEDS: notícias não geradas.'); process.exit(0); }

async function lerFeed(url, tituloFeed) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; dashboard-pessoal RSS)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const doc = xml.parse(await r.text());
    const canal = doc.rss?.channel || doc['rdf:RDF']?.channel || doc.feed || {};
    const brutos = lista(doc.rss?.channel?.item || doc['rdf:RDF']?.item || doc.feed?.entry);
    const nomeFeed = tituloFeed || limpar(canal.title);
    return { nomeCanal: limpar(canal.title), itens: brutos.map(it => {
      const data = texto(it.pubDate || it.published || it.updated || it['dc:date']);
      const fonte = tituloFeed ? tituloFeed : (limpar(it.source) || limpar(it['dc:creator']) || nomeFeed);
      return {
        titulo: limpar(it.title), link: linkDe(it), fonte: corta(fonte, 50),
        data: data && !isNaN(Date.parse(data)) ? new Date(data).toISOString() : '',
        resumo: corta(limpar(it['content:encoded'] || it.description || it.summary || it.content), 700),
        imagem: imagemDe(it),
      };
    }).filter(x => x.titulo && x.data && Date.parse(x.data) <= Date.now() + 36e5) };
  } finally { clearTimeout(t); }
}

const pastas = [];
let falhas = 0, total = 0;
for (const p of config) {
  const res = await Promise.allSettled(p.feeds.map(f => lerFeed(f.url, LINHAS.length ? '' : f.titulo)));
  res.forEach((r, k) => { total++; if (r.status === 'rejected') { falhas++; console.error(`  ${p.nome} · ${p.feeds[k].titulo || p.feeds[k].url}: ${r.reason?.message || r.reason}`); } });
  const todos = res.filter(r => r.status === 'fulfilled').flatMap(r => r.value.itens).sort((a, b) => b.data.localeCompare(a.data));
  // as 3 mais recentes, no máximo uma por site (quando a pasta tem vários sites)
  const itens = [], usados = new Set();
  for (const x of todos) { if (itens.length >= POR_PASTA) break; if (p.feeds.length > 1 && usados.has(x.fonte)) continue; usados.add(x.fonte); itens.push(x); }
  for (const x of todos) { if (itens.length >= POR_PASTA) break; if (!itens.includes(x)) itens.push(x); }
  itens.sort((a, b) => b.data.localeCompare(a.data));
  const nome = p.nome || res.find(r => r.status === 'fulfilled')?.value.nomeCanal?.replace(/^.*?:\s*/, '') || 'Pasta';
  pastas.push({ nome, itens });
  console.log(`${nome}: ${itens.length} notícias (de ${p.feeds.length} feeds).`);
}
if (falhas === total) { console.error('Nenhum feed pôde ser lido.'); process.exit(1); }
mkdirSync(SAIDA.replace(/\/[^/]*$/, '') || '.', { recursive: true });
writeFileSync(SAIDA, JSON.stringify({ geradoEm: new Date().toISOString(), pastas }));
console.log(`${pastas.length} pastas gravadas em ${SAIDA}.`);
