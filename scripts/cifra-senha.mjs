// Cifra um texto com a senha do dashboard (mesmo formato que a página abre): AES-256-GCM + PBKDF2-SHA256.
import { createHash, pbkdf2Sync, randomBytes, createCipheriv } from 'node:crypto';
export function cifrarComSenha(texto, senha) {
  const ITER = 250000;
  const sal = createHash('sha256').update('dashboard-pessoal/agenda').digest().subarray(0, 16);
  const chave = pbkdf2Sync(senha, sal, ITER, 32, 'sha256');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', chave, iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final(), c.getAuthTag()]);
  return { v: 1, alg: 'AES-GCM/PBKDF2-SHA256', iter: ITER, sal: sal.toString('base64'), iv: iv.toString('base64'), dados: dados.toString('base64') };
}
