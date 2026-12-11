// Usado pela tarefa agendada do resumo diário: cifra o resumo (JSON) com a CHAVE PÚBLICA do repositório.
// Só quem tem a chave privada (secret RESUMO_CHAVE do GitHub) consegue abrir.
// Uso: node scripts/resumo-cifrar.mjs /tmp/resumo.json   → grava data/resumo.enc.json
import { publicEncrypt, randomBytes, createCipheriv, constants } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const entrada = process.argv[2];
if (!entrada) { console.error('Uso: node scripts/resumo-cifrar.mjs <resumo.json>'); process.exit(1); }
const claro = readFileSync(entrada, 'utf8');
const r = JSON.parse(claro);
for (const k of ['data', 'titulo']) if (!r[k]) { console.error(`Campo obrigatório ausente: ${k}`); process.exit(1); }
const pub = readFileSync(new URL('./resumo-publica.pem', import.meta.url), 'utf8');
const chave = randomBytes(32), iv = randomBytes(12);
const c = createCipheriv('aes-256-gcm', chave, iv);
const dados = Buffer.concat([c.update(JSON.stringify(r), 'utf8'), c.final(), c.getAuthTag()]);
const embrulho = publicEncrypt({ key: pub, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, chave);
mkdirSync('data', { recursive: true });
writeFileSync('data/resumo.enc.json', JSON.stringify({ v: 1, alg: 'RSA-OAEP-256+AES-256-GCM', chave: embrulho.toString('base64'), iv: iv.toString('base64'), dados: dados.toString('base64') }));
console.log(`Resumo de ${r.data} cifrado em data/resumo.enc.json.`);
