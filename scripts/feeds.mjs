// Lê os feeds RSS de cada pasta e grava data/feeds.json com as 3 notícias mais recentes de cada uma.
import { XMLParser } from 'fast-xml-parser';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';

const SAIDA = process.argv[2] || 'data/feeds.json';
const POR_PASTA = 3;

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t', removeNSPrefix: false });
const lista = v => v == null ? [] : Array.isArray(v) ? v : [v];
const texto = v => v == null ? '' : typeof v === 'object' ? (v['#t'] ?? v['#text'] ?? '') + '' : v + '';
// entidades HTML nomeadas mais comuns em português (os feeds às vezes vêm com o HTML escapado duas vezes)
const ENT = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»',
  ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', ordm: 'º', ordf: 'ª', deg: '°', euro: '€', copy: '©', reg: '®', trade: '™',
  aacute: 'á', Aacute: 'Á', agrave: 'à', Agrave: 'À', acirc: 'â', Acirc: 'Â', atilde: 'ã', Atilde: 'Ã', auml: 'ä',
  eacute: 'é', Eacute: 'É', egrave: 'è', ecirc: 'ê', Ecirc: 'Ê', iacute: 'í', Iacute: 'Í', icirc: 'î',
  oacute: 'ó', Oacute: 'Ó', ocirc: 'ô', Ocirc: 'Ô', otilde: 'õ', Otilde: 'Õ', ouml: 'ö',
  uacute: 'ú', Uacute: 'Ú', ucirc: 'û', uuml: 'ü', Uuml: 'Ü', ccedil: 'ç', Ccedil: 'Ç', ntilde: 'ñ', Ntilde: 'Ñ' };
const entidades = t => {
  for (let i = 0; i < 3 && /&(#x?[0-9a-f]+|[a-z]+);/i.test(t); i++)
    t = t.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
         .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
         .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
  return t;
};
const limpar = h => entidades(entidades(texto(h)).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
  .replace(/\s+/g, ' ').trim();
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
// Fonte das pastas, nesta ordem: fontes.json (pastas → sites, cada site com endereços RSS em ordem de preferência),
// o secret INOREADER_FEEDS ("Nome|endereço RSS da pasta", uma por linha) ou feeds.opml.
const LINHAS = (process.env.INOREADER_FEEDS || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
let config = [];
if (existsSync('fontes.json')) {
  config = JSON.parse(readFileSync('fontes.json', 'utf8')).pastas.map(p => ({ nome: p.nome, feeds: p.sites.map(x => ({ titulo: x.nome, urls: x.urls || [], dominio: x.dominio })) }));
} else if (LINHAS.length) {
  config = LINHAS.map(l => { const p = l.split('|').map(s => s.trim()); const url = p.pop(); return { nome: p[0] || '', feeds: [{ urls: [url], titulo: '' }] }; });
} else if (existsSync(process.argv[3] || 'feeds.opml')) {
  const op = xml.parse(readFileSync(process.argv[3] || 'feeds.opml', 'utf8'));
  for (const pasta of lista(op.opml?.body?.outline)) {
    const filhos = lista(pasta.outline).filter(o => o['@xmlUrl']);
    if (filhos.length) config.push({ nome: pasta['@title'] || pasta['@text'], feeds: filhos.map(o => ({ urls: [o['@xmlUrl']], titulo: o['@title'] || o['@text'] || '' })) });
  }
}
if (!config.length) { console.log('Sem fontes configuradas: notícias não geradas.'); process.exit(0); }

const xmlBruto = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#t', processEntities: false });
function analisar(txt) { try { return xml.parse(txt); } catch { return xmlBruto.parse(txt); } }
const googleNews = dom => `https://news.google.com/rss/search?q=${encodeURIComponent('site:' + dom + ' when:3d')}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;

async function lerFeed(url, tituloFeed, eGoogle = false) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (compatible; dashboard-pessoal RSS)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const doc = analisar(await r.text());
    const canal = doc.rss?.channel || doc['rdf:RDF']?.channel || doc.feed || {};
    const brutos = lista(doc.rss?.channel?.item || doc['rdf:RDF']?.item || doc.feed?.entry);
    const nomeFeed = tituloFeed || limpar(canal.title);
    const itens = brutos.map(it => {
      const data = texto(it.pubDate || it.published || it.updated || it['dc:date']);
      const fonte = tituloFeed ? tituloFeed : (limpar(it.source) || limpar(it['dc:creator']) || nomeFeed);
      let titulo = limpar(it.title);
      if (eGoogle) titulo = titulo.replace(/\s+-\s+[^-]+$/, '');          // tira o " - Nome do site" do Google Notícias
      return {
        titulo, link: linkDe(it), fonte: corta(fonte, 50),
        data: data && !isNaN(Date.parse(data)) ? new Date(data).toISOString() : '',
        resumo: eGoogle ? '' : corta(limpar(it['content:encoded'] || it.description || it.summary || it.content), 700),
        imagem: eGoogle ? '' : imagemDe(it),
      };
    }).filter(x => x.titulo && x.data && Date.parse(x.data) <= Date.now() + 36e5);
    if (!itens.length) throw new Error('feed sem notícias');
    return { nomeCanal: limpar(canal.title), itens };
  } finally { clearTimeout(t); }
}
// tenta os endereços do site em ordem; se nenhum funcionar, usa o Google Notícias restrito ao domínio
async function lerSite(f) {
  const erros = [];
  for (const u of f.urls) { try { const r = await lerFeed(u, f.titulo); r.via = u; return r; } catch (e) { erros.push(`${u} → ${e.message}`); } }
  if (f.dominio) { try { const r = await lerFeed(googleNews(f.dominio), f.titulo, true); r.via = 'Google Notícias'; return r; } catch (e) { erros.push(`Google Notícias → ${e.message}`); } }
  throw new Error(erros.join(' | '));
}

const pastas = [];
let falhas = 0, total = 0;
for (const p of config) {
  const res = await Promise.allSettled(p.feeds.map(f => lerSite(f)));
  res.forEach((r, k) => { total++; const nome = p.feeds[k].titulo || p.feeds[k].urls[0]; if (r.status === 'rejected') { falhas++; console.error(`  ✗ ${p.nome} · ${nome}: ${r.reason?.message || r.reason}`); } else console.log(`  ✓ ${p.nome} · ${nome} (${r.value.itens.length}) via ${r.value.via}`); });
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
