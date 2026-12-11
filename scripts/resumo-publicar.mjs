// Na automação do GitHub: abre data/resumo.enc.json com a chave privada (secret RESUMO_CHAVE)
// e grava a versão para o site, cifrada com a senha do dashboard (secret AGENDA_SENHA).
import { privateDecrypt, createDecipheriv, constants } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { cifrarComSenha } from './cifra-senha.mjs';
const [, , entrada = 'data/resumo.enc.json', saida = '_site/data/resumo.json'] = process.argv;
const PRIV = (process.env.RESUMO_CHAVE || '').trim(), SENHA = process.env.AGENDA_SENHA || '';
if (!existsSync(entrada)) { console.log('Ainda não há resumo cifrado no repositório.'); process.exit(0); }
if (!PRIV || !SENHA) { console.log('RESUMO_CHAVE ou AGENDA_SENHA ausentes: resumo não publicado.'); process.exit(0); }
const e = JSON.parse(readFileSync(entrada, 'utf8'));
const chave = privateDecrypt({ key: PRIV, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(e.chave, 'base64'));
const buf = Buffer.from(e.dados, 'base64');
const d = createDecipheriv('aes-256-gcm', chave, Buffer.from(e.iv, 'base64'));
d.setAuthTag(buf.subarray(buf.length - 16));
const claro = Buffer.concat([d.update(buf.subarray(0, buf.length - 16)), d.final()]).toString('utf8');
mkdirSync(saida.replace(/\/[^/]*$/, ''), { recursive: true });
writeFileSync(saida, JSON.stringify(cifrarComSenha(claro, SENHA)));
console.log(`Resumo de ${JSON.parse(claro).data} publicado (cifrado com a senha).`);
