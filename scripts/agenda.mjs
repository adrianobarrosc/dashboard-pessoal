// Lê as agendas do Google (endereço secreto iCal), expande os eventos de ontem até daqui a 14 dias
// e grava data/agenda.json CIFRADO (AES-256-GCM, chave derivada da senha com PBKDF2-SHA256).
// Variáveis: AGENDA_ICS (um endereço por linha; opcional "Nome|endereço" ou "Nome|#cor|endereço")
//            AGENDA_SENHA (a senha digitada no dashboard)
import IcalExpander from 'ical-expander';
import { createHash, pbkdf2Sync, randomBytes, createCipheriv } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';

const ICS = (process.env.AGENDA_ICS || '').split(/\r?\n|\s*;\s*/).map(s => s.trim()).filter(Boolean);
const SENHA = process.env.AGENDA_SENHA || '';
const SAIDA = process.argv[2] || 'data/agenda.json';
if (!ICS.length || !SENHA) { console.log('AGENDA_ICS ou AGENDA_SENHA ausentes: agenda não gerada.'); process.exit(0); }

const CORES = ['#9ec3d8', '#d6a3a8', '#9fd3b4', '#d9bf8c', '#b9a8d6', '#d8ab8a'];
const agora = new Date();
const de = new Date(agora); de.setDate(de.getDate() - 1); de.setHours(0, 0, 0, 0);
const ate = new Date(agora); ate.setDate(ate.getDate() + 15);

const dataSo = t => `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
const eventos = [];
let falhas = 0;
for (const [n, linha] of ICS.entries()) {
  const partes = linha.split('|').map(s => s.trim());
  const url = partes.pop();
  const cor = partes.find(p => p.startsWith('#')) || CORES[n % CORES.length];
  let nome = partes.find(p => !p.startsWith('#')) || '';
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const texto = await r.text();
    if (!nome) nome = (texto.match(/^X-WR-CALNAME:(.*)$/m) || [])[1]?.trim() || '';
    const exp = new IcalExpander({ ics: texto, maxIterations: 2000, skipInvalidDates: true });
    const { events, occurrences } = exp.between(de, ate);
    const add = (ev, ini, fim) => {
      if ((ev.component.getFirstPropertyValue('status') || '').toUpperCase() === 'CANCELLED') return;
      const diaInteiro = ini.isDate;
      eventos.push({
        titulo: ev.summary || '(sem título)',
        local: ev.location || '',
        diaInteiro,
        ini: diaInteiro ? dataSo(ini) : ini.toJSDate().toISOString(),
        fim: diaInteiro ? dataSo(fim || ini) : (fim ? fim.toJSDate() : ini.toJSDate()).toISOString(),
        agenda: ICS.length > 1 ? nome : '',
        cor,
      });
    };
    for (const ev of events) add(ev, ev.startDate, ev.endDate);
    for (const o of occurrences) add(o.item, o.startDate, o.endDate);
    console.log(`Agenda ${n + 1}${nome ? ' (' + nome + ')' : ''}: ${events.length + occurrences.length} eventos no período.`);
  } catch (e) { falhas++; console.error(`Agenda ${n + 1}: ${e.message}`); }
}
if (falhas === ICS.length) { console.error('Nenhuma agenda pôde ser lida.'); process.exit(1); }
// corrige dia inteiro de um dia só sem DTEND
for (const e of eventos) if (e.diaInteiro && e.fim <= e.ini) { const d = new Date(e.ini + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + 1); e.fim = d.toISOString().slice(0, 10); }
eventos.sort((a, b) => a.ini.localeCompare(b.ini));

const claro = JSON.stringify({ geradoEm: agora.toISOString(), eventos });
const ITER = 250000;
const sal = createHash('sha256').update('dashboard-pessoal/agenda').digest().subarray(0, 16);
const chave = pbkdf2Sync(SENHA, sal, ITER, 32, 'sha256');
const iv = randomBytes(12);
const c = createCipheriv('aes-256-gcm', chave, iv);
const dados = Buffer.concat([c.update(claro, 'utf8'), c.final(), c.getAuthTag()]);
mkdirSync(SAIDA.replace(/\/[^/]*$/, '') || '.', { recursive: true });
writeFileSync(SAIDA, JSON.stringify({ v: 1, alg: 'AES-GCM/PBKDF2-SHA256', iter: ITER, sal: sal.toString('base64'), iv: iv.toString('base64'), dados: dados.toString('base64') }));
console.log(`${eventos.length} eventos gravados (cifrados) em ${SAIDA}.`);
