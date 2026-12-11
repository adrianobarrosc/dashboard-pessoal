# Meu Dashboard

Painel pessoal instalável (PWA) com quatro quadrantes em vidro líquido.

**Site:** https://adrianobarrosc.github.io/dashboard-pessoal/

| Quadrante | O que mostra | De onde vem |
|---|---|---|
| 1 · superior esquerdo | Alterna **calendário** (dia de hoje marcado, feriados nacionais, de PE e do Recife), **previsão do tempo** da sua localização e **rede** (tipo de conexão, provedor, IP e teste de velocidade) | Open-Meteo, BigDataCloud, ipwho.is, Cloudflare Speed Test |
| 2 · inferior esquerdo | **Agenda do dia** (e de amanhã, quando o dia acaba) | Google Agenda, pelo endereço secreto iCal |
| 3 · superior direito | Slides dos **recém-adicionados** na Sessão (últimos 30 dias) | `Sessao/data.json` |
| 4 · inferior direito | Alterna **principais notícias**, **podcasts** (podcast do dia + Resumão Diário G1 + 123 Segundos BandNews) e **Homilia** com áudio | `Noticias/data/hoje.json`, Spotify, `Homilia/data/hoje.json` |

Quando qualquer áudio do quadrante 4 começa a tocar, a alternância desse quadrante para e só volta quando o áudio termina (há um botão **retomar** para liberar antes). Só um áudio toca por vez.

## Instalar como app

Abra o site no Chrome/Edge/Samsung Internet e toque em **⬇ Instalar app**. No iPhone: Safari → Compartilhar → Adicionar à Tela de Início.

## Configuração (uma vez só)

1. **Pages:** Settings → Pages → *Source*: **GitHub Actions**.
2. **Agenda** (opcional, mas sem ela o quadrante 2 só mostra estas instruções): Settings → Secrets and variables → Actions → New repository secret:
   - `AGENDA_ICS` — o *Endereço secreto no formato iCal* de cada agenda, **um por linha**. No Google Agenda (computador): ⚙ Configurações → clique na agenda (à esquerda) → *Integrar agenda* → *Endereço secreto no formato iCal*. Para dar nome e cor: `Pessoal|#7fd4ff|https://calendar.google.com/...basic.ics`. A agenda "Todoist" também pode entrar.
   - `AGENDA_SENHA` — uma senha sua.
3. Actions → **Publicar dashboard** → **Run workflow**. Depois disso roda sozinho a cada 30 minutos.
4. Na primeira abertura, o quadrante 2 pede a senha; ela fica só naquele aparelho (botão *bloquear* esquece).

### Por que a agenda é cifrada

O repositório e o site são públicos. A automação lê o iCal no GitHub (o endereço secreto nunca vai para o site) e publica `data/agenda.json` cifrado com AES-256-GCM, com chave derivada da `AGENDA_SENHA` (PBKDF2-SHA256, 250 mil iterações). Sem a senha, o arquivo não revela nada.

## Limites do navegador

- O **nome da rede Wi-Fi (SSID)** não é acessível a páginas web em nenhum navegador. O quadrante mostra o tipo de conexão (Wi-Fi / dados móveis / cabo, quando o navegador informa — Chrome no Android informa; Safari e Chrome no Mac, não), o provedor de internet e o IP público.
- O teste de velocidade roda sozinho a cada 15 minutos no máximo, só fora dos dados móveis; em dados móveis, só pelo botão.
- A localização do tempo usa o GPS do aparelho (pede permissão); sem permissão, usa Recife.

## Arquivos

`index.html`, `styles.css`, `app.js` (a página) · `sw.js` (uso sem internet) · `scripts/agenda.mjs` (leitura e cifragem da agenda) · `.github/workflows/publicar.yml` (publicação a cada push e a cada 30 min).
