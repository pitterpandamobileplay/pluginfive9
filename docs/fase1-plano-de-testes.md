# Vigia Five9, fase 1: plano de testes

Versão da extensão: **0.3.1**. Como instalar: [extensao/LEIAME.md](../extensao/LEIAME.md).

**Como preencher:** marque ✅ quando passar e ❌ quando falhar, e anote em **Observação** o que viu. Para os testes de canais, pausas e habilidades, combine antes com **um técnico de teste** que possa mudar de estado quando você pedir.

**Lembrete:** a fase 1 só avisa. Se algo mudar no Five9 por causa do Vigia, isso é um defeito grave (teste G3).

## A. Instalação e login
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| A1 | Instalar no Edge ou Chrome | Seguir o LEIAME e abrir a tela de supervisão | O painel "Vigia Five9" aparece no canto inferior direito em até 10 s | | |
| A2 | Instalar no Firefox | Carregar como extensão temporária | O painel aparece | | |
| A3 | Login próprio | Cada coordenador entra com o seu usuário e senha | O painel não pede nada e mostra só os técnicos que esse usuário supervisiona | | |
| A4 | Recarregar a página | Apertar F5 na tela de supervisão | O painel volta sozinho | | |

## B. Painel
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| B1 | Minimizar | Clicar no título "Vigia Five9" | O painel fecha e abre, e os números continuam visíveis | | |
| B2 | Recolher seção | Clicar no nome de uma seção | A lista some e o total continua ao lado do nome | | |
| B3 | Marcar como visto | Clicar num técnico | A linha fica apagada; um novo clique desfaz | | |
| B4 | Total de logados | Comparar o rodapé com "Todos los técnicos" | Os números batem | | |

## C. Canais
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| C1 | Desligar um canal | O técnico, em Listo, desliga Texto ou Voz | Em cerca de 15 s ele aparece em "Em Listo com canal desligado", com o canal certo e um aviso vermelho | | |
| C2 | Religar | O técnico religa o canal | Ele sai da lista | | |
| C3 | Sem alarme falso | Ver técnicos que só têm Chat, ou que não têm e-mail | Não aparecem na lista | | |
| C4 | Em ligação | Técnico com todos os canais e em ligação | O Correo de voz não gera alarme | | |

## D. Pausas
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| D1 | Entrar em pausa | O técnico entra em WC | Aparece em "Em pausa", com aviso amarelo e **som** | | |
| D2 | Trocar de pausa | Depois de 1 a 2 min, o técnico troca de WC para Comida (Meal) | Aviso "mudou de pausa: WC (tempo) → Meal" com **som**. Em "Pausas encerradas hoje" aparece WC → Meal com a duração | | |
| D3 | Voltar para Listo | O técnico volta para Listo | Aviso "voltou para Listo depois de (tempo) em Meal", sem som, e a linha no histórico | | |
| D4 | Desconectar em pausa | O técnico sai do Five9 durante uma pausa | Linha no histórico com "→ Desconectado" | | |
| D5 | Tempo correto | Comparar o tempo da pausa com a coluna "Tempo" do Five9 | Diferença de poucos segundos. Se o Five9 reiniciar o contador no mesmo motivo, o Vigia mostra o tempo total; passe o mouse para ver | | |
| D6 | Silenciar | Clicar em 🔔 e repetir D1 | Sem som; um novo clique religa | | |
| D7 | Som em segundo plano | Deixar o Five9 em outra aba e repetir D1 | O som toca | | |
| D8 | Histórico guardado | Apertar F5 depois de D2 e D3 | O histórico continua lá. No dia seguinte começa vazio | | |

## E. Habilidades
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| E1 | Desativar | Desativar uma habilidade do técnico de teste | Ele aparece em "Com habilidades inativas", com aviso roxo | | |
| E2 | Reativar | Reativar a habilidade | Ele sai da lista, ou a lista dele diminui | | |
| E3 | Só aviso | Observar por alguns minutos | O Vigia não reativa nada sozinho | | |

## F. Janela própria
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| F1 | Sobre todas as janelas (Edge ou Chrome) | Clicar em ⧉ e depois abrir Excel ou Outlook por cima | A janela do Vigia continua visível por cima | | |
| F2 | Tamanho | Mover e redimensionar, fechar e abrir de novo | A janela reabre com o último tamanho | | |
| F3 | Voltar | Clicar em ↩ | O painel volta para a página | | |
| F4 | Recarregar com a janela aberta | Apertar F5 no Five9 | A janela fecha; aparece "Reabrir janela" e o ⧉ pisca; um clique reabre | | |
| F5 | Firefox | Clicar em ⧉ | Abre uma janela separada (sem ficar por cima) | | |
| F6 | Sempre atualizado | Minimizar o navegador por 10 min com a janela aberta | O horário "atualizado" no rodapé continua avançando | | |

## G. Estabilidade
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| G1 | Turno inteiro | Deixar o Vigia aberto durante um turno | O navegador e o Five9 não ficam lentos e o painel não para | | |
| G2 | Vários coordenadores | Dois ou mais coordenadores usando ao mesmo tempo | Cada um vê o seu painel, sem interferência | | |
| G3 | Nada muda no Five9 | Comparar o Five9 com e sem o Vigia | O Vigia não muda estado, canal nem habilidade de ninguém | | |

## Problemas encontrados
| Data/hora | Coordenador | Navegador | Teste | O que aconteceu | Print? |
|---|---|---|---|---|---|
| | | | | | |

## Limitações conhecidas (não são defeitos)
- **A janela sobre todas as janelas existe só no Edge, Chrome, Opera e Brave.** No Firefox ela é uma janela separada comum.
- **Depois de recarregar a página é preciso um clique para reabrir a janela.** É uma regra do navegador.
- **O som só funciona depois do primeiro clique na página do Five9.** Também é uma regra do navegador.
- **O histórico de pausas é de cada computador** e cobre só o período em que a tela de supervisão esteve aberta.
