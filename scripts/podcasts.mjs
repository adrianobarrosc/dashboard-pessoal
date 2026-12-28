// Lê os feeds de podcasts.json, em ordem de preferência, e grava data/podcast.json com o episódio mais novo.
// O primeiro da lista é o titular. Se o feed dele falhar ou ficar "dias_sem_episodio" dias sem episódio,
// entra o seguinte; quando o titular voltar, ele reassume sozinho.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';

const SAIDA = process.argv[2] || 'data/podcast.json';
const cfg = JSON.parse(readFileSync(process.argv[3] || 'podcasts.json', 'utf8'));
const LIMITE = (cfg.dias_sem_episodio || 7) * 864e5;

const texto = t => (t || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const campo = (x, tag) => texto(x.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'))?.[1]);
const atributo = (x, tag, a) => texto(x.match(new RegExp(`<${tag}\\s[^>]*?\\b${a}=["']([^"']+)["']`, 'i'))?.[1]);
const segundos = d => !d ? 0 : d.split(':').reduce((s, n) => s * 60 + (+n || 0), 0);
const https = u => u.replace(/^http:/, 'https:');

async function baixar(url) {
  for (let t = 1; ; t++) {                                 // três tentativas: uma falha passageira não troca o podcast
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; dashboard-pessoal RSS)', accept: 'application/rss+xml, application/xml, */*' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } catch (e) { if (t === 3) throw e; await new Promise(ok => setTimeout(ok, 3000 * t)); }
  }
}
async function ultimo(p) {
  const xml = await baixar(p.feed);
  const canal = xml.split(/<item[\s>]/i)[0];
  const eps = (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []).map(x => ({
    titulo: campo(x, 'title'), data: new Date(campo(x, 'pubDate')), audio: https(atributo(x, 'enclosure', 'url')),
    tipo: atributo(x, 'enclosure', 'type'), duracao: segundos(campo(x, 'itunes:duration')), capa: https(atributo(x, 'itunes:image', 'href')),
  })).filter(e => e.titulo && /^https:/.test(e.audio) && /^audio\//.test(e.tipo || 'audio/') && !isNaN(e.data) && e.data <= Date.now() + 36e5)
    .sort((a, b) => b.data - a.data);
  if (!eps.length) throw new Error('feed sem episódios');
  const e = eps[0];
  return { nome: p.nome, autor: p.autor, spotify: p.spotify, titulo: e.titulo, data: e.data.toISOString(), audio: e.audio, duracao: e.duracao, capa: e.capa || https(atributo(canal, 'itunes:image', 'href')) };
}

const lidos = [];
let escolhido = null;
for (const p of cfg.podcasts) {
  try {
    const e = await ultimo(p); lidos.push(e);
    const recente = Date.now() - Date.parse(e.data) < LIMITE;
    console.log(`  ${recente ? '✓' : '…'} ${p.nome}: "${e.titulo}" (${e.data})${recente ? '' : ' — sem episódio recente'}`);
    if (recente) { escolhido = e; break; }
  } catch (e) { console.error(`  ✗ ${p.nome}: ${e.message}`); }
}
escolhido ||= lidos.sort((a, b) => b.data.localeCompare(a.data))[0];
if (!escolhido) { console.error('Nenhum podcast pôde ser lido.'); process.exit(1); }
mkdirSync(SAIDA.replace(/\/[^/]*$/, '') || '.', { recursive: true });
writeFileSync(SAIDA, JSON.stringify({ geradoEm: new Date().toISOString(), ...escolhido }));
console.log(`Podcast no dashboard: ${escolhido.nome}.`);
