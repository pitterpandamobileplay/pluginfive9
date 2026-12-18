# Arquitetura do Vigia Five9

Como a extensão funciona por dentro. Para os detalhes da tela do Five9, veja [investigacao-tecnica.md](investigacao-tecnica.md).

## Visão geral
```
┌──────────────── navegador do coordenador (login próprio no Five9) ────────────────┐
│                                                                                   │
│  Tela de supervisão do Five9                     Vigia Five9 (extensao/vigia.js)  │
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
- **Rede:** a fase 1 só faz uma chamada própria, `GET …/reason_codes`, para os nomes das pausas, a cada 30 minutos.
- **Dados guardados:** só no `localStorage` do navegador. Nada é enviado para fora.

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

### Pausas
- **Pausa:** `readyChannels` vazio e o técnico logado. O motivo vem de `notReadyReasonCode`, com o nome dado por `reason_codes`.
- **Início da pausa:** `reasonCodeSince`. Se o Five9 reiniciar esse valor **sem trocar de motivo**, o Vigia mantém o início original em `mem.pauseOrigin`. Assim o tempo é o total, e escolher a mesma pausa de novo não zera o relógio.
- **Eventos:**

| Mudança | Aviso | Som | Histórico |
|---|---|---|---|
| Entrou em pausa | "entrou em pausa: X" | sim | – |
| Trocou de pausa | "mudou de pausa: X (duração) → Y" | sim | X → Y |
| Voltou para Listo | "voltou para Listo depois de (duração) em X" | não | X → Listo |
| Saiu do Five9 | "desconectou depois de (duração) em X" | não | X → Desconectado |

- **Fim da pausa:** início da próxima pausa, `changeTimestamp` (Listo) ou `loggedOutStateSince` (saída). Se o valor for inválido, usa o momento da leitura.

### Habilidades inativas
- Lista os técnicos logados com alguma `skills[].active === false`.
- Avisa quando aparece uma habilidade inativa que não estava na leitura anterior.
- **Nunca altera habilidades.** É decisão da supervisão.

## Interface
- O painel fica num **Shadow DOM** (`#vigia-five9-host`), para que o CSS do Five9 e o da extensão não se misturem.
- Seções: canais, pausas, pausas encerradas hoje e habilidades. Cada uma mostra o total ao lado do título e pode ser recolhida.
- Clicar num técnico o marca como "visto". A marcação vale só na memória da aba.

### Janela própria (botão ⧉)
| Navegador | Mecanismo | Fica sobre todas as janelas? |
|---|---|---|
| Edge, Chrome, Opera, Brave | [Document Picture-in-Picture](https://developer.chrome.com/docs/web-platform/document-picture-in-picture) | **sim** |
| Firefox e outros | `window.open` (pop-up comum) | não |

- O mesmo elemento do painel é **movido** para a janela própria (`attachFloat`) e devolvido ao fechar (`onFloatClosed`). Não há duas cópias.
- O navegador exige um clique para abrir a janela. **Depois de recarregar a página**, ela não reabre sozinha: o painel mostra "Reabrir janela" e o ⧉ pisca. O estado fica em `ui.floatWanted`.
- Na saída da página (`beforeunload` / `pagehide`), `mem.unloading` evita marcar que a janela foi fechada pelo coordenador.

### Som
- Web Audio API: dois tons curtos, sem arquivo de áudio.
- Toca em "entrou em pausa" e "mudou de pausa", com no máximo um som a cada 1,5 s.
- O navegador só libera o som depois da primeira interação com a página. O Vigia retoma o áudio a cada clique.

## Armazenamento local
| Chave em `localStorage` | Conteúdo |
|---|---|
| `vigiaFive9.ui.v1` | preferências: minimizado, seções recolhidas, mudo, tamanho e estado da janela própria |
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
| `monitoredChannels` | CALL, VOICE_MAIL, CHAT, EMAIL | canais vigiados |

## Diagnóstico
No console do navegador (F12), na aba da tela de supervisão:
```js
__vigiaFive9.status()  // versão, áudio, janela própria, histórico…
__vigiaFive9.stop()    // desliga o Vigia nesta aba (até recarregar)
```
