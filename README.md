# Meu Dashboard

Painel pessoal instalável (PWA) com dois grandes blocos em vidro líquido.

**Site:** https://adrianobarrosc.github.io/dashboard-pessoal/

| Bloco | Aba | Tempo na tela | De onde vem |
|---|---|---|---|
| Esquerda | **Calendário** | 2 min | feriados nacionais, de PE e do Recife; dias com compromisso |
| Esquerda | **Tempo** | 2 min | Open-Meteo, BigDataCloud |
| Esquerda | **Agenda e resumo do dia** | 1 min | Google Agenda (iCal) e resumo do dia, ambos cifrados |
| Esquerda | **Luz e protocolos** | 30 s | sol do dia (Open-Meteo) e rotina |
| Direita | **Notícias** e podcasts | 10 s por notícia | `data/feeds.json`, `Noticias/data/hoje.json`, `podcasts.json` |
| Direita | **Inspiração** | 30 s | `inspiracao.json`, `Inspiracao/data/hoje.json` |
| Direita | **Homilia** | 20 s | `Homilia/data/hoje.json` |
| Direita | **Entretenimento** | 10 s por título | `Sessao/data.json` |
| Direita | **Novidades** | 30 s | JSON publicado por cada página |

O tempo de cada aba fica em `data-dur` (milissegundos), no `index.html`. Quando um áudio começa a tocar, a alternância do bloco da direita para e só volta quando o áudio termina (há um botão **retomar** para liberar antes). Só um áudio toca por vez.

O podcast de notícias vem dos feeds de `podcasts.json`, em ordem: **123 Segundos** e, se o feed dele falhar ou ficar 7 dias sem episódio, **Resumão Diário** do g1. Quando o primeiro volta, reassume sozinho.

## Instalar como app

Abra o site no Chrome/Edge/Samsung Internet e toque em **⬇ Instalar app**. No iPhone: Safari → Compartilhar → Adicionar à Tela de Início.

## Configuração (uma vez só)

1. **Pages:** Settings → Pages → *Source*: **GitHub Actions**.
2. **Agenda** (opcional, mas sem ela a aba Agenda e resumo só mostra estas instruções): Settings → Secrets and variables → Actions → New repository secret:
   - `AGENDA_ICS` — o *Endereço secreto no formato iCal* de cada agenda, **um por linha**. No Google Agenda (computador): ⚙ Configurações → clique na agenda (à esquerda) → *Integrar agenda* → *Endereço secreto no formato iCal*. Para dar nome e cor: `Pessoal|#7fd4ff|https://calendar.google.com/...basic.ics`. A agenda "Todoist" também pode entrar.
   - `AGENDA_SENHA` — uma senha sua.
3. Actions → **Publicar dashboard** → **Run workflow**. Depois disso roda sozinho a cada 10 minutos.
4. Na primeira abertura, a aba Agenda e resumo pede a senha; ela fica só naquele aparelho (botão *bloquear* esquece).

### Por que a agenda é cifrada

O repositório e o site são públicos. A automação lê o iCal no GitHub (o endereço secreto nunca vai para o site) e publica `data/agenda.json` cifrado com AES-256-GCM, com chave derivada da `AGENDA_SENHA` (PBKDF2-SHA256, 250 mil iterações). Sem a senha, o arquivo não revela nada.

## Limites do navegador

- A localização do tempo usa o GPS do aparelho (pede permissão); sem permissão, usa Recife.

## Arquivos

`index.html`, `styles.css`, `app.js` (a página) · `sw.js` (uso sem internet) · `scripts/agenda.mjs` (leitura e cifragem da agenda) · `.github/workflows/publicar.yml` (publicação a cada push e a cada 30 min).
