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
- **Rede:** a fase 1 lê os nomes das pausas (`GET …/reason_codes`) a cada 30 minutos. Com acordos configurados, também:
  - lê campanhas e habilidades (`GET …/campaigns`, `GET …/skills`) a cada 30 minutos;
  - lê a lista de correios de voz das filas com correio de voz pendente. O Five9 exige criar uma vista de consulta (`POST …/voicemail_views`), que o Vigía apaga logo depois (`DELETE`). Nenhum correio de voz é alterado. Veja [Acordos](#acordos-chamadas-e-correios-de-voz);
  - só quando o coordenador pede, lê uma vez cada fila do domínio para achar onde caem os correios de voz do acordo (`scanQueues()`).
- **Escritas: só pela ficha do técnico, com um clique do coordenador.** `PUT …/agents/{id}/presence` (conectar canais) e `PUT …/agents/{id}/active_skills` (ativar habilidades). Nada é enviado sozinho. Veja [Ficha do técnico](#ficha-do-técnico).
- **Dados guardados:** só no `localStorage` do navegador. Nada é enviado para fora. Os relatos do 📝 saem pelo programa de e-mail do coordenador, quando ele mesmo clica em Enviar.

## Ciclo de leitura
1. `five9()` localiza os modelos da página e espera eles carregarem.
2. `readSnapshot()` monta a situação de cada técnico: `ready`, `pause` ou `off`.
3. `checkPauseLimits()` marca as pausas acima do limite e avisa as que acabaram de passar.
4. `raiseEvents()` compara com a leitura anterior e gera avisos, som e histórico.
5. `checkQueues()` procura filas com chamadas esperando e nenhum técnico livre.
6. `religar()` (fase 2) registra a simulação, se estiver ligada. Não envia nada.
7. Acordos: `loadCatalog()`, `readAcuerdos()`, `maybePollVoicemails()`, `checkVoicemailTimers()` e `recordDays()` (histórico por dia).
8. `render()` atualiza o painel.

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

### Limite por tipo de pausa
- `PAUSE_LIMITS`: padrões (WC 10, Baño 10, Descanso 15, Pausa activa 10, Comida 60) somados a `limitesPausa` do `config.js`, que tem prioridade. 0 tira o limite. Ficam ordenados do nome mais longo para o mais curto, para "Pausa activa" ganhar de "Pausa".
- `pauseLimit(rid)` compara (com `norm()`) o nome em espanhol e o nome original do Five9 (`mem.reasonOrig`), por isso "Meal" cai em Comida.
- `checkPauseLimits()` marca `p.limit` e `p.over` em cada pausa. O aviso ⏱️ sai uma vez por pausa (`mem.pauseOverAlerted[id] = p.key`, que muda com o motivo ou o início), com som `long`, animação e barra.
- Pausas que já passavam do limite na primeira leitura são marcadas sem aviso.
- Na lista: classe `over` (linha vermelha), detalhe "⏱️ +N min" e o grupo de filtro `OVER_GROUP` ("Sobre el límite"). No histórico: classe `h-over`.

### Filas sem técnico livre
- `checkQueues()` monta, para cada habilidade, a equipe conectada com ela **ativa** (`skills[].active !== false`): em pausa, ocupados (ligação, ACW ou interação), sem `CALL` em `readyChannels`, e livres.
- Uma fila entra quando `ACD_STATUS.callsInQueue > 0`, há equipe conectada e nenhum livre, por pelo menos `CFG.queueGraceMs` (30 s). Filas sem ninguém conectado com a habilidade ficam de fora: não são da equipe desse coordenador naquele momento.
- O aviso 📞 sai uma vez por episódio (`mem.queueAlerted[id] = desde`), com som `queue`. O episódio acaba quando a fila esvazia ou alguém fica livre.

### Habilidades inativas
- Lista os técnicos logados com alguma `skills[].active === false`.
- Avisa quando aparece uma habilidade inativa que não estava na leitura anterior.
- O Vigía nunca altera habilidades sozinho. O coordenador pode ativá-las pela [ficha do técnico](#ficha-do-técnico); nada é desativado.

### Acordos: chamadas e correios de voz
Opcional, ligado pela configuração do pacote (`acuerdos` em `config.js`). Serve para acompanhar um cliente cujo contrato pede, por exemplo, retorno dos correios de voz em menos de 10 minutos. **O nome do cliente e o texto das campanhas nunca ficam no código nem no GitHub.**

- **Configuração:** `{ nombre, campanas, colas?, avisoMin = 8, limiteMin = 10 }`.
  - `campanas`: texto (ou lista) contido no nome das campanhas do acordo, sem diferenciar maiúsculas nem acentos.
  - `colas`: texto do nome das filas onde caem os correios de voz do acordo. Opcional; veja abaixo.
- **Catálogo** (`loadCatalog()`): campanhas e habilidades do domínio, a cada 30 min. As campanhas do acordo são as que contêm o texto configurado.
- **Chamadas** (`readAcuerdos()`): soma, nas campanhas `INBOUND` do acordo, `totalCallsCount` (recebidas), `handledCallsCount` (gestionadas) e `abandonedCallsCount` de `INBOUND_CAMPAIGN_STATISTICS`.
  - O período é o "Intervalo de tiempo" do coordenador (`StatsFilterSettings.range`). O painel mostra o período ao lado dos números.
  - Fora de `CURRENT_DAY`, uma dica pede «Día» nos filtros do Five9. **O Vigía não muda o filtro**, que é preferência do coordenador e vale para toda a tela dele.
- **Correios de voz** (`maybePollVoicemails()`): as filas são compartilhadas por dezenas de campanhas, então é preciso ler a lista e filtrar pelo `campaignId`.
  - **Quando lê:**
    - ao abrir, as filas de `colas` e as filas onde já houve correio de voz do acordo hoje (`vigiaFive9.vm.*`);
    - quando muda o contador `voicemailsInQueue + voicemailsInProgress` de alguma fila (`ACD_STATUS`), no máximo a cada 10 s;
    - a cada 30 s enquanto houver fila com correio de voz pendente ou correio de voz do acordo em aberto.
  - Sem nada pendente, não há nenhuma chamada.
  - **Como lê** (`readSkillVoicemails()`): `POST …/voicemail_views` com os 100 mais recentes de todos os estados, depois `DELETE` da vista. As filas são lidas uma de cada vez.
  - **Junção** (`mergeVoicemails()`): só os de hoje (meia-noite no fuso do Five9, `timeZoneID`). Um correio de voz aberto que some da lista da fila vira "Fuera de la cola" (passado a outra fila ou a um técnico).
- **Avisos** (`vmEvent()`):
  | Momento | Aviso | Som |
  |---|---|---|
  | Correio de voz novo (depois da primeira leitura) | 📼 "Nuevo buzón de voz …", animação e barra | três tons subindo (`vm`) |
  | `avisoMin` sem ser processado | ⏰ "… esperando N min · quedan M min" | quatro bipes (`urgent`) |
  | `limiteMin` sem ser processado | 🚨 "… sin devolver desde hace N min" | quatro bipes |
  | Processado ou apagado | ✅/🗑️ com quem e em quanto tempo | não |

  Os avisos de prazo valem uma vez por correio de voz em cada carga da página. Correios de voz já atrasados ao abrir o painel também avisam.
- **Painel:** seção "Acuerdo {nombre}: llamadas y buzones de voz" no topo, com:
  - linha das chamadas;
  - dica do período;
  - resumo ("Buzones de voz hoy: N · M pendientes · K de P devueltos a tiempo");
  - um correio de voz por linha, com os abertos primeiro, do mais antigo para o mais novo. O tempo de espera fica verde até 5 min, amarelo até `avisoMin`, vermelho depois e piscando a partir de `limiteMin`.
  - A pílula azul do cabeçalho conta os pendentes e some quando não há nenhum.
- **"A tiempo"** só conta correios de voz que o painel viu abertos e depois processados: o Five9 não informa a hora do processamento.
- **Sem `colas`**, um correio de voz que chegou e foi processado antes de o painel abrir não aparece. A linha vazia diz "ninguno desde las HH:MM".
- **Filas aprendidas** (`learnQueue()`): toda fila onde aparece um correio de voz do acordo fica guardada em `vigiaFive9.vmColas.*` e passa a ser lida ao abrir, como as de `colas`. Com alguma fila conhecida, `vm.fullDay` fica ligado e o painel mostra o dia completo.
- **Busca das filas** (`scanQueues()`, linha 🔎 clicável ou `__vigiaFive9.buscarColas()`): lê uma vez, uma de cada vez, todas as filas de `ACD_STATUS` com `readSkillVoicemails()` e aprende as que têm correios de voz do acordo. Só aparece quando não há nenhuma fila conhecida.
- **Histórico por dia** (`recordDays()`): por data (fuso do Five9) e acordo, guarda em `vigiaFive9.dias.*`, por `CFG.dayHistoryDays` (90) dias:
  - chamadas recebidas, gestionadas e abandonadas, **só quando o período é `CURRENT_DAY`** (sobrescreve a cada leitura);
  - correios de voz do dia (o maior valor visto);
  - medidos, devolvidos a tempo e minutos até processar, da leitura que mediu mais correios de voz.

  Sem telefones. A linha "📅 Días anteriores" mostra o último dia e, na dica, os 7 últimos.
- **Fusos:** o "hoje" segue o fuso do Five9. As horas exibidas seguem o relógio do computador do coordenador.
- **Privacidade:** os telefones só aparecem na tela, como no próprio Five9. Não vão para o `localStorage` nem para o relato do 📝, que leva só números. No CSV do informe saem parciais (`maskPhone()`: 3 primeiros + `****` + 2 últimos).

### Ficha do técnico
Clicar num técnico abre a ficha (`openAgentCard(id, rowKey)`), um quadro `.fbk.agc` que cobre o painel, como o do 📝. Abri-la fecha o 📝 e o informe, e vice-versa.

- **Dados** (`agentView(id)`): o nome, o estado (`describeAgent()`), `kind` (`off`, `ready` ou `pause`, este quando `readyChannels` está vazio), se está em ligação ou ACW, os canais vigiados dentro de `availableChannels` (cada um conectado ou não) e as habilidades de `S.Agent(id).get('skills')` (`{id, name, level, active}`).
- **Redesenho** (`renderAgentCard()`): a cada ciclo, só quando muda a assinatura (estado, canais, habilidades, pedido em andamento, mensagem, confirmação, visto).
- **🔌 Conectar canais** (`activateChannels()`):
  - bloqueado (`channelBlock()`) com o técnico desconectado, em pausa (para não tirá-lo da pausa) ou em ligação/ACW; a ficha mostra o motivo;
  - envia `PUT …/supervisors/{sid}/agents/{id}/presence` com `readyChannels` = os que já tinha (dentro de `availableChannels`) + os que faltam, a mesma troca do menu "Cambiar de estado". A resposta de sucesso vem sem corpo; `apiAjax()` trata qualquer 2xx como sucesso.
- **Ativar habilidades** (`activateSkills(id, ids)`): o botão "Activar" de cada inativa, ou "🧩 Activar todas las inactivas" com confirmação (`mem.ag.confirmAll`).
  - Envia `PUT …/supervisors/{sid}/agents/{id}/active_skills` com a **lista completa** das habilidades que devem ficar ativas (as ativas de agora + as novas). O que fica fora da lista é desativado, então ela é sempre montada a partir do estado mais recente e nunca tira nenhuma.
  - A resposta traz os ids ativos. Como a própria tela do Five9 faz, o modelo da página é atualizado (`S.Agent(id).set('skills', …)`), e o painel mostra a mudança sem esperar a próxima leitura.
- **Um pedido por vez** (`mem.ag.pending`): os botões ficam desligados enquanto ele não volta.
- **Resultado** (`agentAction()`): a ficha mostra "✅ …" ou "⚠️ No se pudo: … Revisa en Five9 si tienes permiso…". O sucesso também gera um aviso (🔌 ou 🧩).
- **Registro:** cada pedido vira uma entrada `{at, id, name, kind: 'canales'|'habilidades', manual: true, channels|skills, result: 'ok'|'error', error?}` no registro do dia (`addRelLog()`), mostrada na seção "Cambios hechos hoy desde el panel" (`relRows()`, `changeText()`) e no CSV `vigia-cambios`.
- **Demonstração:** `demo('ficha')` cria o técnico `demo` (`mem.demoAgent`). Os botões dele simulam o sucesso localmente e não entram no registro.
- **"Visto":** com a ficha aberta a partir de uma linha (`rowKey`), o botão 👁️ alterna `mem.seen[rowKey]`.

### Fase 2: simulação de religar canais
Só existe com `religarCanales: true` no `config.js` (`RELIGAR`). A escolha de cada coordenador fica em `ui.religar`: ausente = Apagado, `sim` = Simulación (`relMode()`). **O modo automático foi retirado na 0.10.0.**

- **Simulação:** cada técnico da lista "En Listo con canal desconectado" (já passados os 15 s) gera uma entrada `{result: 'sim'}` por episódio. Não repete se a última entrada do técnico for uma simulação com os mesmos canais há menos de `CFG.relWindowMs` (30 min). Assim, recarregar a página não duplica.
- **Interface:** a seção passa a se chamar "Cambios desde el panel y simulación (hoy)" e sempre aparece, com a barra `.relbar` (Apagado e Simulación; `updateRelBar()`, `setRelMode()`). O título do painel ganha 🧪.
- Entradas antigas do automático (versões até a 0.9.0) continuam legíveis no registro do dia.

### Informe del día
- O link "📊 Informe del día (Excel)" do rodapé abre o quadro `.rep` (`buildDayReport()`, `openDayReport()`), com o resumo (`reportSummary()`) e um botão por arquivo.
- `reportData(tipo)` monta as linhas: `pausas` (histórico do dia + pausas em andamento, `pauseRows()`), `buzones`, `dias` e `cambios` (aceita também o nome antigo `religados`).
- `downloadReport(tipo)` grava CSV com BOM UTF-8, separador `;` e vírgula decimal (`csvNum()`), para o Excel em espanhol abrir direto. O download sai por um link temporário (`Blob`) criado na página principal do Five9, mesmo com o painel na janela flutuante. O nome é `vigia-{tipo}-{data}.csv`.
- `__vigiaFive9.informe(tipo)` devolve as linhas; sem tipo, o resumo.

## Interface
- O painel fica num **Shadow DOM** (`#vigia-five9-host`), para que o CSS do Five9 e o da extensão não se misturem.
- **Todos os textos da interface estão em espanhol.** Os comentários do código seguem em português.
- Seções: acordo (só com acordos configurados, no topo), filas sem técnico livre, canais, disponíveis, pausas, pausas encerradas hoje, habilidades e mudanças do dia (`cambios`; sem a simulação no pacote, `hideEmpty` a esconde quando está vazia). Cada uma mostra o total ao lado do título e pode ser recolhida. As pílulas do cabeçalho do acordo e das filas (`hideZero`) só aparecem quando há algo.
- Linhas com `onClick` (por exemplo, a busca de filas) executam a ação.
- Clicar num técnico (linha de qualquer seção ou resultado `.res` da busca) abre a [ficha](#ficha-do-técnico). Linhas sem técnico conhecido continuam alternando "visto". O "visto" (`mem.seen`) vale só na memória da aba e agora se marca pelo botão da ficha.
- Passar o mouse sobre o nome de um técnico mostra as habilidades dele (`skillsTip()`): ativas e inativas, com a prioridade.
- O cabeçalho encolhe o título antes dos botões. A dica do título diz que o Vigía só avisa e só muda algo pela ficha; com a simulação ligada, o título ganha 🧪.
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
  - **correio de voz novo de um acordo** (`vm`): três tons subindo;
  - **prazo do correio de voz** (`urgent`): quatro bipes agudos;
  - **pausa acima do limite** (`long`): dois tons descendo, mais graves;
  - **fila sem técnico livre** (`queue`): três bipes iguais.
- Toca em "entró en pausa", "cambió de pausa", nos avisos de correio de voz dos acordos, na pausa acima do limite e na fila sem técnico livre, com no máximo um som a cada 1,5 s.
- O navegador só libera o som depois da primeira interação com a página. O Vigía retoma o áudio a cada clique.

## Armazenamento local
| Chave em `localStorage` | Conteúdo |
|---|---|
| `vigiaFive9.ui.v1` | preferências: minimizado, animações, seções recolhidas, filtros, mudo, tamanho e estado da janela própria, simulação da fase 2 (`religar`: ausente ou `sim`) |
| `vigiaFive9.hist.{supervisorId}.{AAAA-MM-DD}` | pausas encerradas do dia, até 1000. Dias anteriores são apagados |
| `vigiaFive9.forcePopup` | `1` força a janela comum em vez da flutuante. Serve para testes |
| `vigiaFive9.vm.{supervisorId}.{meia-noite}.{acordos}` | só os ids das filas onde apareceu correio de voz de um acordo hoje, para reconstruir a lista ao recarregar. Dias anteriores são apagados |
| `vigiaFive9.vmColas.{supervisorId}.{acordos}` | ids das filas aprendidas de cada acordo (valem para todos os dias) |
| `vigiaFive9.dias.{supervisorId}.{acordos}` | totais por dia e acordo, 90 dias, sem telefones |
| `vigiaFive9.religados.{supervisorId}.{AAAA-MM-DD}` | mudanças do dia feitas pela ficha (`manual: true`, canais ou habilidades, resultado) e simulações da fase 2, até 500. Dias anteriores são apagados. O nome da chave ficou o mesmo das versões anteriores |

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
| `catalogRefreshMs` | 1 800 000 | recarga das campanhas e habilidades (acordos) |
| `vmPollMs` | 30000 | releitura das filas com correio de voz pendente |
| `vmMinGapMs` | 10000 | intervalo mínimo entre leituras quando os contadores mudam |
| `vmViewLimit` | 100 | correios de voz mais recentes lidos por fila |
| `vmWarnColorMin` | 5 | minutos em que o tempo de espera fica amarelo |
| `dayHistoryDays` | 90 | dias guardados no histórico dos acordos |
| `queueGraceMs` | 30000 | fila com chamada esperando e sem técnico livre: tempo antes de avisar |
| `relWindowMs` | 30 min | simulação: não repete a mesma queda do mesmo técnico nesse intervalo |
| `relLogMax` | 500 | entradas do registro de mudanças do dia |

## Configuração do pacote (`config.js`)
- `extensao/config.js` define `window.__vigiaFive9Config` e é carregado antes do `vigia.js`. Campos:
  - `feedbackEmail`: quem recebe os relatos do 📝;
  - `acuerdos`: os acordos acompanhados (veja [Acordos](#acordos-chamadas-e-correios-de-voz));
  - `limitesPausa`: `{ "nome da pausa": minutos }`, somados aos padrões (veja [Limite por tipo de pausa](#limite-por-tipo-de-pausa));
  - `religarCanales`: `true` inclui a [simulação da fase 2](#fase-2-simulação-de-religar-canais). Qualquer outro valor a deixa fora. A ficha do técnico não depende dessa opção.
- O `config.js` do pacote é o próprio `config.local.json` (JSON também é JavaScript), com um comentário no topo.
- **No GitHub ele fica vazio de propósito.** O e-mail e os acordos reais (nome do cliente, texto das campanhas e das filas) ficam em `config.local.json`, na raiz do projeto, ignorado pelo git (`*.local.*`).
- `ferramentas/empacotar.ps1` copia `manifest.json`, `vigia.js` e `LEEME.md` para `dist\vigia-five9\` (sempre a mesma pasta), gera ali o `config.js` com essa configuração e monta `dist\vigia-five9-{versão}.zip`. A pasta `dist/` também é ignorada pelo git.
- `ferramentas/injetar-vigia.ps1` aplica o `config.local.json` da mesma forma na injeção de teste.

## Diagnóstico
No console do navegador (F12), na aba da tela de supervisão:
```js
__vigiaFive9.status()      // versão, áudio, animações, janela, filtros, erros, acordos, correios de voz, filas conhecidas,
                           // dias guardados, limites, pausas acima do limite, filas sem técnicos,
                           // mudanças do dia pela ficha (cambiosHoy), ficha aberta, simulação…
__vigiaFive9.demo('WC')    // mostra aviso, animação e som de uma pausa ("tecnico.demo"); demo('Listo') mostra 🎉
__vigiaFive9.demo('buzon') // correio de voz de demonstração no 1º acordo (600 000 000), com aviso do prazo em ~20 s; some em 2 min
__vigiaFive9.demo('limite') // aviso de pausa acima do limite; demo('cola') fila sem técnico livre
__vigiaFive9.demo('ficha') // ficha de um técnico de demonstração; os botões não enviam nada ao Five9
__vigiaFive9.ficha('{id}') // abre a ficha de um técnico pelo id
__vigiaFive9.buscarColas() // procura as filas dos correios de voz dos acordos (só leitura)
__vigiaFive9.informe('pausas') // linhas do CSV ('pausas', 'buzones', 'dias', 'cambios'); sem argumento, o resumo do dia
__vigiaFive9.stop()        // desliga o Vigía nesta aba (até recarregar)
```
