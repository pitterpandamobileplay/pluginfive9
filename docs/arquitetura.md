# Arquitetura do Vigía Five9

Como a extensão funciona por dentro. Para os detalhes da tela do Five9, veja [investigacao-tecnica.md](investigacao-tecnica.md).

## Visão geral
```
┌──────────────── navegador do coordenador (login próprio no Five9) ────────────────┐
│                                                                                   │
│  Tela de supervisão do Five9                     Vigía Five9 (extensao/vigia.js)  │
│  ┌───────────────────────────┐   lê a cada 3 s   ┌──────────────────────────────┐ │
│  │ modelos em memória        │ ────────────────► │ regras: canais, pausas,      │ │
│  │  AGENT_STATE (tempo real) │   + eventos de    │ habilidades, histórico       │ │
│  │  Agents (cadastro)        │     mudança       └──────────────┬───────────────┘ │
│  └─────────────▲─────────────┘                                  │                 │
│                │ WebSocket do Five9                             ▼                 │
│                │                                 painel · avisos · som            │
│                │                                 (na página ou numa janela própria)│
└────────────────┼──────────────────────────────────────────────────────────────────┘
                 │
           servidores Five9
```

- **Onde roda:** content script com `"world": "MAIN"`. Ele roda no mesmo contexto JavaScript da página do Five9, o que dá acesso a `require(...)` e a `window.Five9`. Isso não seria possível no "mundo isolado" padrão das extensões.
- **Endereços em que é ativado:** `https://*.five9.com/clients/supervisor/*`.
- **Sessão:** usa a sessão de quem fez o login. Não há senha, token nem chave no código.
- **Arquivos carregados:** `config.js` (configuração do pacote, define `window.__vigiaFive9Config`) e depois `vigia.js`, na ordem do `manifest.json`.
- **Rede:** a fase 1 só faz uma chamada própria, `GET …/reason_codes`, para os nomes das pausas, a cada 30 minutos.
- **Dados guardados:** só no `localStorage` do navegador. Nada é enviado para fora. Os relatos do 📝 saem pelo programa de e-mail do coordenador, quando ele mesmo clica em Enviar.

## Ciclo de leitura
1. `five9()` localiza os modelos da página e espera eles carregarem.
2. `readSnapshot()` monta a situação de cada técnico: `ready`, `pause` ou `off`.
3. `raiseEvents()` compara com a leitura anterior e gera avisos, som e histórico.
4. `render()` atualiza o painel.

A leitura roda a cada 3 s (`CFG.pollMs`) e também logo depois de cada evento `change` do modelo `AGENT_STATE`.

Com a janela própria aberta, os relógios passam a rodar **nela**. Como fica visível, o navegador não reduz a frequência dos relógios, o que manteria o painel em dia mesmo com o Five9 minimizado.

A primeira leitura serve de base e não gera avisos. Os avisos só começam depois que os nomes das pausas foram carregados.

## Regras
### Em Listo com canal desligado
- O técnico está Listo: `readyChannels` não está vazio.
- Canais esperados = `availableChannels` do cadastro ∩ {`CALL`, `VOICE_MAIL`, `CHAT`, `EMAIL`}.
- **Alerta:** algum canal esperado está fora de `readyChannels` há pelo menos `CFG.channelGraceMs` (15 s).
- O tempo exibido conta desde `presence.changeTimestamp`, o momento real da mudança.
- Não usa as cores da tabela, porque em ligação o Correo de voz aparece como `not-ready`.

### Listos y disponibles
- **Disponível:** está Listo (`readyChannels` não vazio), **sem nenhuma interação** e **sem canal faltando**.
- **Sem interação:** estado diferente de `ON_CALL` e `ACW`, e `interactions(v).total === 0`. A função soma `channelAvailability.*.current` com `currentChatsCount`, `currentEmailsCount`, `currentCasesCount` e `parkedCallsCount`. Atendendo chat ou e-mail o técnico continua `READY`, por isso o estado sozinho não basta.
- **Não exige `state === READY`:** técnico só de Chat fica `NOT_READY` (estado de voz) mesmo em "Listo (Texto)".
- **Livre desde** (`mem.freeSince`): o maior entre `readyStateSince`, `presence.changeTimestamp` e a última leitura em que o técnico estava ocupado (`mem.lastBusyAt`). O último cobre o fim de um chat, que não muda `readyStateSince`.
- Não gera aviso nem som: é só informação. O total aparece na pílula verde e no rodapé, que também conta quantos estão atendendo.

### Pausas
- **Pausa:** `readyChannels` vazio e o técnico logado. O motivo vem de `notReadyReasonCode`, com o nome dado por `reason_codes`.
- **Início da pausa:** `reasonCodeSince`. Se o Five9 reiniciar esse valor **sem trocar de motivo**, o Vigía mantém o início original em `mem.pauseOrigin`. Assim o tempo é o total, e escolher a mesma pausa de novo não zera o relógio.
- **Eventos:**

| Mudança | Aviso | Som | Histórico |
|---|---|---|---|
| Entrou em pausa | "{emoji} … entró en pausa: X" | sim | – |
| Trocou de pausa | "{emoji} … cambió de pausa: X (duração) → Y" | sim | X → Y |
| Voltou para Listo | "🎉 … volvió a Listo después de (duração) en X" | não | X → Listo |
| Saiu do Five9 | "👋 … se desconectó después de (duração) en X" | não | X → Desconectado |

- **Nomes das pausas:** vêm de `reason_codes`. Os que o Five9 traz em inglês (padrões do sistema) passam por `REASON_ES` e aparecem em espanhol. O original fica em `mem.reasonOrig` e aparece na dica da linha.

- **Fim da pausa:** início da próxima pausa, `changeTimestamp` (Listo) ou `loggedOutStateSince` (saída). Se o valor for inválido, usa o momento da leitura.

### Habilidades inativas
- Lista os técnicos logados com alguma `skills[].active === false`.
- Avisa quando aparece uma habilidade inativa que não estava na leitura anterior.
- **Nunca altera habilidades.** É decisão da supervisão.

## Interface
- O painel fica num **Shadow DOM** (`#vigia-five9-host`), para que o CSS do Five9 e o da extensão não se misturem.
- **Todos os textos da interface estão em espanhol.** Os comentários do código seguem em português.
- Seções: canais, disponíveis, pausas, pausas encerradas hoje e habilidades. Cada uma mostra o total ao lado do título e pode ser recolhida.
- Clicar num técnico o marca como "visto". A marcação vale só na memória da aba.
- Passar o mouse sobre o nome de um técnico mostra as habilidades dele (`skillsTip()`): ativas e inativas, com a prioridade.
- O cabeçalho encolhe o título antes dos botões. "fase 1: solo avisa" fica na dica do título.
- Botões do cabeçalho, com classes fixas para testes automatizados:

  | Botão | Classe | Função |
  |---|---|---|
  | 📝 | `b-feedback` | abre o quadro de falhas e sugestões (`openFeedback()`) |
  | ✨ / 💤 | `b-anim` | liga ou desliga as animações (`ui.noAnim`) |
  | 🔔 / 🔕 | `b-sound` | liga ou desliga o som (`ui.mute`) |
  | — / ▢ | `b-min` | minimiza ou restaura (`ui.min`); clicar no título faz o mesmo |
  | ⧉ / ↩ | `b-float` | abre ou fecha a janela própria |

### Busca
- A caixa (`.search`) é fixa no topo do corpo do painel e é criada uma vez só. Assim não perde o foco nem o texto nas leituras de 3 s.
- Procura em todos os técnicos de `Agents()`, inclusive os desconectados. Compara sem maiúsculas nem acentos (`norm()`):
  - com o nome (`userName`, `fullName`, `firstName` + `lastName`): mostra **todas** as habilidades;
  - com o nome das habilidades: mostra só as que bateram, destacadas, mais um botão "+N habilidades más" (`mem.expanded`).
- O estado de cada resultado vem de `describeAgent()`: disponível, atendendo (com o que está atendendo), em ligação, ACW, sem canal, em pausa ou desconectado, com o tempo.
- Mostra no máximo 25 resultados. A busca responde na hora com a última leitura (`mem.lastSnap`) e é refeita a cada leitura.
- As teclas digitadas não passam para a página do Five9 (`stopPropagation`), para não acionar atalhos dela. **Esc** apaga.
- O texto da busca não é guardado: some ao recarregar.

### Filtros
- As seções com `filter` em `SECTIONS` têm uma barra fixa (`.filters`) entre o título e a lista:
  - **En pausa** (`chips`): um botão por tipo de pausa, agrupado pelo nome em espanhol. Motivos diferentes com o mesmo nome no Five9 (por exemplo, dois "Meal") viram um grupo só.
  - **Con habilidades inactivas** (`select`): lista suspensa por nome de habilidade.
- Cada linha traz em `groups` os grupos a que pertence. `filterRows()` conta os grupos, ordena do maior para o menor e devolve só as linhas do grupo escolhido.
- `updateFilterBar()` só refaz a barra quando a assinatura (grupos, números, escolha) muda. Assim a lista suspensa não fecha sozinha a cada leitura de 3 s.
- A escolha fica em `ui.filtro_pausa` e `ui.filtro_habilidad`. Ela afeta só a lista e o total da seção ("6 de 20"). As pílulas do cabeçalho, os avisos, as animações e os sons usam sempre todos os técnicos.
- A barra some quando há menos de dois grupos e nenhum filtro escolhido.

### Minimizar
- A classe `.min` esconde o corpo e deixa só a barra com os totais.
- Na janela própria, `fitFloatWindow()` redimensiona a janela (`resizeTo`) para a altura da barra mais a moldura. Ao restaurar, volta para `ui.floatH`. A altura minimizada nunca é gravada como tamanho da janela.
- Minimizado, a animação grande não aparece. `ticker()` mostra o emoji e o técnico piscando na barra, no lugar do título, por `CFG.tickerMs`.

### Animações
- `PAUSE_STYLES` liga cada pausa, por expressão regular sobre o nome, a um emoji, uma animação de linha (`bounce`, `wiggle`, `pulse`, `float`, `shake`), uma frase e os emojis do "confete". Pausas sem estilo usam ⏸️.
- `burst()` põe numa fila (máximo `CFG.burstQueueMax`) a animação grande: emoji de 64 px, legenda e 8 partículas com direção aleatória. Cada uma dura `CFG.burstMs`; elas saem uma de cada vez.
- A camada `.burst` não recebe cliques. `positionBurst()` escolhe a altura a cada animação:
  - **janela própria:** no meio do espaço vazio entre o rodapé e o primeiro aviso de baixo. Se a lista ocupar a janela toda (menos de 150 px livres), no meio da área visível entre o cabeçalho e os avisos;
  - **página:** no meio do painel.
- `resetBurst()` limpa a fila e cancela o relógio ao minimizar, ao trocar de janela e em `stop()`.
- `.panel.still` (✨ desligado) e `prefers-reduced-motion` param as animações das linhas.

### Janela própria (botão ⧉)
| Navegador | Mecanismo | Fica sobre todas as janelas? |
|---|---|---|
| Edge, Chrome, Opera, Brave | [Document Picture-in-Picture](https://developer.chrome.com/docs/web-platform/document-picture-in-picture) | **sim** |
| Firefox e outros | `window.open` (pop-up comum) | não |

- O mesmo elemento do painel é **movido** para a janela própria (`attachFloat`) e devolvido ao fechar (`onFloatClosed`). Não há duas cópias.
- O navegador exige um clique para abrir a janela. **Depois de recarregar a página**, ela não reabre sozinha: o painel mostra "Reabrir ventana" e o ⧉ pisca. O estado fica em `ui.floatWanted`.
- Na saída da página (`beforeunload` / `pagehide`), `mem.unloading` evita marcar que a janela foi fechada pelo coordenador.

### Falhas e sugestões (botão 📝)
- O quadro `.fbk` cobre o painel e é criado uma vez só (`buildFeedback()`), como a busca. Abre pelo 📝 ou pelo link do rodapé (`.flink`). Se o painel estiver minimizado, ele é restaurado antes. `.panel.fb-open` garante altura mínima de 440 px.
- Tipos: "🐞 Algo falla" ou "💡 Tengo una idea" (`mem.fbType`). Os botões de envio ficam desligados até haver 3 letras.
- As teclas do quadro não passam para a página do Five9 (`isolateKeys()`). **Esc** fecha.
- **Relato** (`buildReport()`): assunto `[Vigía Five9] Fallo: {primeira linha, até 60 letras}`, o tipo, o texto e, com a caixa marcada, os dados técnicos.
- **Dados técnicos** (`diagnostics()`), sempre visíveis no quadro antes do envio:
  - versão, data e hora, navegador e sistema (`browserName()`);
  - modo e tamanho do painel, som, animações e se há filtro;
  - totais da última leitura (conectados, disponíveis, atendendo, em pausa, sem canal, com habilidades inativas) e pausas encerradas hoje;
  - as últimas 5 mensagens de erro do ciclo (`mem.errors`, gravadas por `safeTick()`).

  **Nenhum nome de técnico, usuário ou ID.**
- **✉️ Enviar por correo** (`sendFeedback(true)`):
  - monta `mailto:{feedbackEmail}?subject=…&body=…`, com quebras de linha `\r\n`;
  - abre o link por um `iframe` invisível e temporário (`openMail()`). A página do Five9 tem um aviso de saída (`beforeunload`), e abrir o `mailto:` na própria página poderia mostrá-lo;
  - também copia o texto. Se o link passar de 1900 caracteres, limite de alguns programas de e-mail, o corpo vira só "pégalo aquí con Ctrl+V".
- **Copiar texto** (`sendFeedback(false)`): copia o relato com "Para:" e "Asunto:". Usa `execCommand('copy')` e `navigator.clipboard`, porque cada um falha em situações diferentes (janela própria, permissões).
- Depois de enviado ou copiado (`mem.fbDone`), o texto é apagado ao fechar o quadro. Fechado antes disso, fica guardado na memória da aba.
- **Destinatário:** `feedbackEmail` de `window.__vigiaFive9Config`, validado. Vazio ou inválido, o e-mail abre sem destinatário e o quadro avisa.

### Som
- Web Audio API, sem arquivo de áudio (`tone()`):
  - **padrão:** dois tons curtos;
  - **WC:** "plop… plop", dois tons que descem rápido.
- Toca em "entró en pausa" e "cambió de pausa", com no máximo um som a cada 1,5 s.
- O navegador só libera o som depois da primeira interação com a página. O Vigía retoma o áudio a cada clique.

## Armazenamento local
| Chave em `localStorage` | Conteúdo |
|---|---|
| `vigiaFive9.ui.v1` | preferências: minimizado, animações, seções recolhidas, filtros, mudo, tamanho e estado da janela própria |
| `vigiaFive9.hist.{supervisorId}.{AAAA-MM-DD}` | pausas encerradas do dia, até 1000. Dias anteriores são apagados |
| `vigiaFive9.forcePopup` | `1` força a janela comum em vez da flutuante. Serve para testes |

## Configuração (`CFG` em `vigia.js`)
| Parâmetro | Padrão | Significado |
|---|---|---|
| `pollMs` | 3000 | intervalo de leitura |
| `channelGraceMs` | 15000 | tolerância antes de avisar sobre um canal desligado |
| `toastMs` | 15000 | duração de cada aviso |
| `soundGapMs` | 1500 | intervalo mínimo entre sons |
| `reasonRefreshMs` | 1 800 000 | recarga dos nomes das pausas |
| `historyMax` / `historyShow` | 1000 / 150 | histórico guardado / exibido |
| `floatSize` | 420 × 560 | tamanho inicial da janela própria |
| `burstMs` | 2600 | duração de cada animação grande |
| `burstQueueMax` | 4 | animações grandes em espera |
| `tickerMs` | 8000 | tempo do aviso piscando na barra minimizada |
| `monitoredChannels` | CALL, VOICE_MAIL, CHAT, EMAIL | canais vigiados |

## Configuração do pacote (`config.js`)
- `extensao/config.js` define `window.__vigiaFive9Config` e é carregado antes do `vigia.js`. Hoje tem um campo: `feedbackEmail`, quem recebe os relatos do 📝.
- **No GitHub ele fica vazio de propósito.** O e-mail real fica em `config.local.json`, na raiz do projeto, ignorado pelo git (`*.local.*`).
- `ferramentas/empacotar.ps1` copia `manifest.json`, `vigia.js` e `LEEME.md` para `dist\vigia-five9-{versão}\`, gera ali o `config.js` com o e-mail e monta o `.zip`. A pasta `dist/` também é ignorada pelo git.
- `ferramentas/injetar-vigia.ps1` aplica o `config.local.json` da mesma forma na injeção de teste.

## Diagnóstico
No console do navegador (F12), na aba da tela de supervisão:
```js
__vigiaFive9.status()      // versão, áudio, animações, minimizado, janela própria, histórico, filtros, feedback configurado, erros…
__vigiaFive9.demo('WC')    // mostra aviso, animação e som de uma pausa ("tecnico.demo"); demo('Listo') mostra 🎉
__vigiaFive9.stop()        // desliga o Vigía nesta aba (até recarregar)
```
