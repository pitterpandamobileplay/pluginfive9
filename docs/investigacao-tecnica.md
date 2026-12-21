# Investigação técnica da tela de supervisão do Five9

Notas de como a tela **Supervisor de Escritorio Plus** do Five9 funciona por dentro. É a base do Vigía Five9.

- Investigação feita em 18/12/2026, **só com leitura**: nenhum estado de técnico foi alterado durante o estudo. A única exceção foi uma mudança manual feita por um coordenador, para gravar a chamada.
- Nomes de técnicos, IDs e nomes de filas foram trocados por marcadores como `{agentId}` e `tecnico.exemplo`.

> **Aviso:** tudo aqui é observação do comportamento interno da página, **não é uma API documentada pela Five9**. Uma atualização da Five9 pode mudar endereços, nomes e formatos. A versão estudada aparece no caminho dos arquivos: `supervisor.v13.0.592`.

---

## 1. Ambiente
| Item | Valor |
|---|---|
| Aplicação | Supervisor de Escritorio Plus v13.0.592 |
| URL depois do login | `https://app.<farm>.eu.five9.com/clients/supervisor/index.html?role=DomainSupervisor` |
| Tecnologia | Backbone 1.3 / Marionette, componentes React, jQuery 3.6, módulos AMD via RequireJS |
| API pública da Five9 | **Fechada para o cliente**, sem acesso externo. Por isso a solução trabalha dentro da página |

A tabela "Todos los técnicos" é feita de `div`s, sem `canvas` nem `iframe`. Com cerca de 50 técnicos logados, todas as linhas estão na página, sem rolagem virtual.

---

## 2. Modelo de dados em memória (fonte principal)
A página mantém em memória o estado de todos os técnicos e o atualiza por WebSocket. É a fonte mais estável: **não depende de colunas, filtros ou layout** do painel de cada coordenador.

```js
var root = require.s.contexts._.defined['root'];        // módulo AMD já carregado pela página
var S    = root.Supervisor(Five9.Context.SupervisorId);  // supervisor logado

S.Stats().get('AGENT_STATE').get('values');  // estado em tempo real de cada técnico
S.Agents().toJSON();                         // cadastro de cada técnico (canais, habilidades)
```

### 2.1 `AGENT_STATE`: estado em tempo real
Um item por técnico do domínio, inclusive os deslogados. Campos usados:

| Campo | Exemplo | Uso |
|---|---|---|
| `id` | `"{agentId}"` | chave do técnico |
| `state` | `READY`, `NOT_READY`, `ON_CALL`, `ACW`, `LOGGED_OUT` | `LOGGED_OUT` = fora do Five9. É o estado **de voz** |
| `presence.currentState.readyChannels` | `["CALL","CHAT","EMAIL","VOICE_MAIL"]` | **canais em que o técnico está Listo**. Vazio = No listo |
| `presence.currentState.notReadyReasonCode` | `"{reasonCodeId}"` ou `0` | motivo da pausa |
| `presence.changeTimestamp` | epoch ms | quando a presença mudou pela última vez |
| `reasonCodeSince` | epoch ms | início do motivo atual. **O Five9 pode reiniciar esse valor** sem trocar de motivo, por exemplo numa ligação durante a pausa |
| `stateSince`, `notReadyStateSince`, `loggedOutStateSince` | epoch ms | início de cada estado |
| `channelAvailability.{Voice,Voicemail,Chat,Email}.status` | `available`, `full`, `not-ready`, `not-enabled` | cor dos botões de carga na tabela |
| `channelAvailability.{Voice,Voicemail,Chat,Email,Total}.current` / `.max` | `1` / `2` | **interações em andamento** em cada canal e no total, e a capacidade |
| `currentChatsCount`, `currentEmailsCount`, `currentCasesCount`, `parkedCallsCount` | `0`, `1`… | contadores de chats, e-mails, casos e ligações estacionadas em andamento |
| `readyStateSince`, `onCallStateSince`, `afterCallWorkStateSince` | epoch ms | início de Listo, da ligação e do ACW |

Pontos importantes:
- **O estado (`state`) e a presença são coisas diferentes.** Um técnico só de Chat aparece com `state = NOT_READY` (voz) e `readyChannels = ["CHAT"]`, e a tabela mostra "Listo (Texto)". O que define Listo ou No listo é `readyChannels`.
- **Em ligação ou em ACW, o Correo de voz aparece `not-ready` em `channelAvailability`**, mesmo estando em `readyChannels`. Por isso as regras usam `readyChannels`, e não as cores da tabela.
- **Atendendo chat ou e-mail, o técnico continua `READY`.** Só a ligação muda o estado (`ON_CALL`, depois `ACW`). Para saber se um técnico em Listo está livre, é preciso olhar `channelAvailability.*.current` e os contadores `current*Count`. Medido em 2026-12-18: dos técnicos em `READY`, cerca de 1 em cada 5 estava com um chat aberto.
- `readyStateSince` não muda quando um chat termina sem o técnico sair de Listo. Para medir há quanto tempo ele está livre, o Vigía guarda a última leitura em que o viu ocupado.

### 2.2 `Agents()`: cadastro dos técnicos
| Campo | Exemplo | Uso |
|---|---|---|
| `userName` | `tecnico.exemplo@empresa` | nome exibido (parte antes do `@`) |
| `availableChannels` | `["CHAT","CALL","EMAIL","VOICE_MAIL"]` | **canais que o técnico tem cadastrados** |
| `enabledChannels` | `{"CHAT":{"capacity":2}, …}` | capacidade por canal |
| `skills` | `[{"id":"…","name":"COLA_…","level":1,"active":true}]` | habilidades (filas), prioridade (`level`, 1 = mais alta) e se estão ativas |
| `fullName`, `firstName`, `lastName` | — | nome completo, usado também pela busca |
| `agentGroups` | — | grupos do técnico (ainda não usado) |

Alguns técnicos têm só um canal cadastrado (por exemplo, só `CHAT`). Para eles, "Listo (Texto)" é o normal, não uma desconexão.

### 2.3 Nomes dos motivos de pausa
`GET /supsvcs/rs/svc/orgs/{tenantId}/reason_codes` devolve `[{ "id": "…", "name": "WC" }, …]`.

Motivos vistos neste domínio: WC, Gestión de Evidencias, Meal (= Comida), Cita Programada, Reunión, Supervisión, Interacciones Completas, Revision Tickets, Sistemas, Pausa activa, Gestión de Buzones, Break, Training, entre outros. Existe também o "Not Ready" do sistema (código `0`).

O `tenantId` está em `Five9.Context.TenantId`.

### 2.4 Atualização em tempo real
A página recebe as mudanças por WebSocket. Eventos que interessam:

| Evento | Conteúdo |
|---|---|
| `AgentReadyPresencesUpdate` / `agentsReadyPresences` | presenças, no formato mapa `agentId → letras`: `c`=CALL, `v`=VOICE_MAIL, `h`=CHAT, `e`=EMAIL, `s`=SOCIAL, `i`=VIDEO. Vazio = No listo, `o` = deslogado |
| `ActiveSkillsUpdated`, `AgentAddedToSkill`, `AgentRemovedFromSkill` | mudanças de habilidades |

Os modelos em memória (seção 2) já refletem esses eventos. O Vigía não precisa ouvir o WebSocket diretamente.

### 2.5 Estatísticas de campanhas e filas (usadas pelos acordos, 0.8.0)
Também chegam em tempo real em `S.Stats()`, cada item com o `id` da campanha, da fila ou do técnico:

| Tipo | Itens | Campos úteis |
|---|---|---|
| `INBOUND_CAMPAIGN_STATISTICS` | uma por campanha de entrada | `totalCallsCount` (Total de llamadas: recebidas), `handledCallsCount` (gestionadas: por técnicos ou regras do IVR), `abandonedCallsCount`, `connectedCallsCount`, `finishedInIVRSuccessCallsCount`, `rejectedCallsCount` |
| `ACD_STATUS` | uma por habilidade (fila) | `callsInQueue`, `callbacksInQueue`, `vivrCallsInQueue`, `voicemailsInQueue` (VM en Q), `voicemailsInProgress`, `voicemailsTotal`, `callsHandled`, `longestQueueTime`, `serviceLevel`, `speedOfAnswer`, `agentsLoggedIn`, `agentsActive`, `agentsInQueue`, `agentsOnCall`, `agentsNotReadyForCalls`, `agentsInVoicemailQueue`, contadores `cumulative*` e de abandono. `currentLongestQueueTime` tem unidade incerta e não é usado |
| `AGENT_STATISTIC` | uma por técnico | `inboundCallsCount`, `processedVoicemailCount`… somando **todas** as campanhas (não dá para separar por campanha) |
| `OUTBOUND_CAMPAIGN_STATISTICS`, `CAMPAIGN_STATE`, `USER_SESSION`, `STATIONS` | — | não usadas |

**Período dos contadores:** segue o filtro global do coordenador, `S.StatsFilterSettings()` (`GET …/supervisors/{id}/stats_filter_settings`):
- `range` = **"Intervalo de tiempo"** na tela: `ROLLING_HOUR` (Hora), `CURRENT_DAY` (Día, desde a meia-noite), `CURRENT_SHIFT` (Turno), `CURRENT_WEEK`, `CURRENT_MONTH`, `LIFETIME`.
- `rollingTimePeriod` = "Período de campaña" (5 min a 3 h, ou 24 h). Pelos números observados, **não** é o período das estatísticas de campanhas de entrada: com "5 min", o total das campanhas ficou próximo do total de chamadas de entrada dos técnicos na hora.
- `timeZoneID`: fuso do Five9 (ex.: `Europe/Madrid`), usado para o "Día".
- O filtro é do coordenador e vale para todas as estatísticas da tela dele. O Vigía só lê.
- **Onde fica na tela:** na barra do alto (`.super-header-command-bar`), ao lado do botão «Nueva vista», há um botão de menu com o título **«Configurar filtros globales»**. Ele tem dois itens: **«Ajustar los filtros...»**, que abre o quadro com o «Intervalo de tiempo», e «Predeterminadas». O rodapé (`.super-statusbar-container`) mostra o filtro atual, por exemplo "Filtros: Predeterminadas · Intervalo de tiempo: Hora · Período de campaña: 5 min".

**Filas sem técnico livre (0.9.0):** `ACD_STATUS.callsInQueue` diz quantas chamadas esperam em cada fila. O Vigía cruza isso com as habilidades **ativas** de cada técnico conectado (`Agents()`, seção 2.2) e com o estado de `AGENT_STATE`. Os campos `agentsInQueue`/`agentsActive` do Five9 não dizem quem está livre por canal, por isso não são usados para o aviso.

**Nomes:** os itens só têm `id`. Os nomes vêm de `GET /supsvcs/rs/svc/orgs/{tenantId}/campaigns` (`id`, `name`, `type` INBOUND/OUTBOUND/AUTODIAL, `state`, `skills`) e `GET …/orgs/{tenantId}/skills` (`id`, `name`). `Skills()` em memória só tem as habilidades do próprio supervisor.

---

## 3. Chamadas da página (sessão do coordenador logado)
As chamadas abaixo usam a sessão do navegador. Não há chave nem senha no código.

### 3.1 Leitura
| Chamada | Retorno |
|---|---|
| `GET /supsvcs/rs/svc/supervisors/{supervisorId}/agents` | cadastro dos técnicos (sem `skills`) |
| `GET /supsvcs/rs/svc/supervisors/{supervisorId}/agents/{agentId}` | cadastro de um técnico (sem `skills`) |
| `GET /supsvcs/rs/svc/orgs/{tenantId}/reason_codes` | motivos de pausa |
| `GET /supsvcs/rs/svc/orgs/{tenantId}/campaigns` | campanhas do domínio: `id`, `name`, `type`, `state`, `skills` |
| `GET /supsvcs/rs/svc/orgs/{tenantId}/skills` | habilidades (filas) do domínio: `id`, `name` |
| `GET …/agents/{agentId}/active_skills` | **não existe** (responde 435). As habilidades só estão no modelo em memória |

### 3.1.1 Correios de voz de uma fila (lista)
É o que a tela faz na aba de correios de voz de uma habilidade. O Five9 não oferece um GET simples: a lista é uma **"vista" de consulta** no servidor.
```
POST {host}/supervisors/{supervisorId}/skills/{skillId}/voicemail_views
{"limit": 100, "sortField": "CREATED", "ascending": false, "states": ["QUEUED", "ACCEPTED", "PROCESSED", "DELETED"]}
→ {"id": "{viewId}", "recordsTotal": N, "currentPage": 0, "records": [ … ]}

PUT    …/voicemail_views/{viewId}/next | /previous | (sem sufixo = recarregar)   → outra página
DELETE …/voicemail_views/{viewId}                                               → apaga a vista
```
- `{host}` = `Five9.Properties.getHost()` (`…/supsvcs/rs/svc`). Os cabeçalhos são os da página: `require('dataAdapter').API.addF9Headers(opções, método, url)` antes do `$.ajax`.
- Cada registro: `id`, `type` (`SKILL`), `state`, `number` (quem ligou), `campaignId`, `created` (ms), `userId` (técnico que pegou), `recordingsDuration` (ms), `recordings`, `comment`, `internal`.
- Estados (`S_SKILL_VOICEMAIL_STATES`): `QUEUED` En cola, `ACCEPTED` Aceptado, `PROCESSED` Procesada, `DELETED` Borrado.
- `sortField`: `CREATED`, `STATE`, `NUMBER`, `LENGTH`, `CAMPAIGN_FK`, `COMMENT`. Não há filtro por campanha: filtra-se pelo `campaignId` depois de ler.
- **Nenhum correio de voz é alterado.** Mudar estado ou mover usa outros endereços (`…/voicemails/change_state`, `…/voicemails/transfer`), que o Vigía não chama.
- Existe também `…/interactions/skills/{skillId}/subscribe` (itens em fila por WebSocket), não usado.

### 3.2 Religar canais ("Cambiar de estado")
**Confirmado ao gravar uma mudança manual feita pelo coordenador:**
```
PUT /supsvcs/rs/svc/supervisors/{supervisorId}/agents/{agentId}/presence
{"readyChannels": ["CALL", "VOICE_MAIL", "CHAT"]}
→ 200
```
- Os canais enviados devem ser os do cadastro do técnico (`availableChannels`). No exemplo gravado o técnico não tinha EMAIL, então "Texto" virou só `CHAT`.
- Se o pedido incluir um canal que o técnico não tem, o servidor recusa: "Attempt to set not permitted channels".
- `notReadyReasonCodeId` não é necessário para pôr em Listo.
- Canais possíveis: `CALL`, `VOICE_MAIL`, `CHAT`, `EMAIL`, `SOCIAL`, `VIDEO`. Na tela, "Texto" = `CHAT` + `EMAIL`.
- A própria página tem a função equivalente: `S.Agent(agentId).setPresence(dados, opções)`, que chama `this.performAction("presence", dados, "PUT", …)`. O Vigía (botão "🔌 Conectar" da ficha do técnico, 0.10.0) envia o mesmo PUT diretamente, com os cabeçalhos da página (`dataAdapter.API.addF9Headers`), para tratar a resposta e registrar o resultado.
- A resposta de sucesso vem com corpo vazio; o jQuery pode tratá-la como erro de leitura do JSON. Vale o código HTTP (2xx).
- O Vigía envia os canais que o técnico já tinha em `readyChannels` mais os que faltam, todos dentro de `availableChannels`.
- Existe uma variante mais nova no serviço `agent-sessions` (`POST …/agents/{id}/session:ready` com `{"channels":[…]}`). **Esta tela não a usa.**

### 3.3 Habilidades ("Ver/Editar habilidades")
Usado desde a 0.10.0 pelos botões "Activar" da ficha do técnico, só quando o coordenador clica. **O Vigía nunca desativa habilidades.** Gravado ao editar a prioridade de um técnico:
```
PUT /supsvcs/rs/svc/supervisors/{supervisorId}/agents/{agentId}
{"userName": "…", "skills": [{"id": "…", "level": 1, "active": true}, …]}
→ 204

PUT /supsvcs/rs/svc/supervisors/{supervisorId}/agents/{agentId}/active_skills
["{skillId}", "{skillId}", …]
→ 200
```
Função equivalente na página: `S.Agent(agentId).setSkillsState([...])`, que chama `performAction("active_skills", ids, "PUT", …)`.

**Como a própria tela ativa ou desativa uma habilidade** (lido no código da página, `agent-skills.setSkillState(skillId, ativo)`):
- monta a lista das habilidades do técnico com o novo valor só para a que mudou, pega os ids das que ficam ativas e chama `setSkillsState(ids)`;
- o corpo é a **lista completa das habilidades que devem ficar ativas**. Toda habilidade fora da lista é **desativada**;
- a resposta traz o array dos ids ativos, e a tela atualiza o modelo com `S.Agent(agentId).set("skills", …)`;
- a ação depende do sinalizador `SDP_NO_RESTRICT_SKILL_ACTIVATE_TEMP_VALUE` (`isSkillActiveFeatureEnabled()`), ligado neste domínio.

**O que o Vigía faz:** monta a lista com as habilidades **ativas agora** (do modelo mais recente) mais as que o coordenador pediu para ativar, envia o PUT e atualiza o modelo com a resposta, como a tela. Como a lista sempre parte das ativas, nenhuma é desligada. O pedido usa o usuário do coordenador: se ele não tiver a permissão no Five9, o servidor recusa e a ficha mostra o erro.

---

## 4. Leitura da tabela (alternativa, não usada)
Antes de achar o modelo em memória, a tabela foi estudada como fonte. Ficou registrado caso seja útil:
- Grade: `.f9-widget-grid`, cujo cabeçalho contém "TODOS LOS TECNICOS".
- Linha: `.f9-widget-grid-row[data-id="{agentId}"]`.
- Célula: `[data-column-id="…"]`, com o valor bruto em `[data-raw-value]`.
  - Colunas: `nameUsernameCombined`, `state`, `presenceLabel`, `stateSince`, `workloadVoice`, `workloadVoicemail`, `workloadChat`, `workloadEmail`.
- Menu de ações do técnico: `#AgentActionDropdown-{agentId}`.

**Por que não é usada:** depende das colunas e filtros que cada coordenador escolhe no painel.

---

## 5. Observações da operação (sem nomes)
- **Habilidades inativas:** numa leitura da manhã, cerca de 15 técnicos logados tinham habilidades desativadas. Algumas filas aparecem inativas em muitos técnicos ao mesmo tempo, o que indica uma decisão da supervisão. Por isso o Vigía nunca reativa habilidades sozinho: só avisa, e o coordenador decide na ficha do técnico.
- **Técnicos só de Chat:** alguns técnicos têm só `CHAT` cadastrado. Se isso está correto ainda está sendo verificado pela coordenação.
- **Filas compartilhadas:** cada fila de voz atende dezenas de campanhas (de 56 a 68 na leitura feita). Por isso o contador de correios de voz de uma fila não mede um cliente; é preciso ler a lista e filtrar pela campanha.
- **Campanhas sem fila direta:** algumas campanhas de entrada têm `skills` vazio; a fila é escolhida pelo IVR. Os correios de voz delas podem cair em filas diferentes.
- **Volume:** numa fila movimentada, os 100 correios de voz mais recentes cobriam cerca de 10 dias. A primeira página da vista basta para o dia.

## 6. Riscos
- **Depende da página:** uma atualização da Five9 pode mudar os módulos (`root`, `AGENT_STATE`), os campos ou os endereços.
- **Só funciona com a tela aberta:** a solução roda com a tela de supervisão aberta e logada.
- **Interfaces internas:** usar as interfaces internas da página não é uma API documentada. Validar com a TI e com o contrato da Five9.
