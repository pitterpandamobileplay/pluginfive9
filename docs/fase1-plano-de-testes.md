# Vigía Five9, fase 1: plano de testes

Versão da extensão: **0.8.0**. Como instalar: [extensao/LEIAME.md](../extensao/LEIAME.md).

**Como preencher:** marque ✅ quando passar e ❌ quando falhar, e anote em **Observação** o que viu. Para os testes de canais, pausas e habilidades, combine antes com **um técnico de teste** que possa mudar de estado quando você pedir.

**Textos esperados:** o painel está em espanhol, então os textos entre aspas abaixo estão em espanhol, como aparecem na tela.

**Lembrete:** a fase 1 só avisa. Se algo mudar no Five9 por causa do Vigía, isso é um defeito grave (teste G3).

## A. Instalação e login
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| A1 | Instalar no Edge ou Chrome | Seguir o LEIAME e abrir a tela de supervisão | O painel "Vigía Five9" aparece no canto inferior direito em até 10 s | | |
| A2 | Instalar no Firefox | Carregar como extensão temporária | O painel aparece | | |
| A3 | Login próprio | Cada coordenador entra com o seu usuário e senha | O painel não pede nada e mostra só os técnicos que esse usuário supervisiona | | |
| A4 | Recarregar a página | Apertar F5 na tela de supervisão | O painel volta sozinho | | |

## B. Painel
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| B1 | Minimizar | Clicar em — (ou no título "Vigía Five9") | Fica só a barra com os totais; o botão vira ▢. Clicar em ▢ restaura | | |
| B2 | Recolher seção | Clicar no nome de uma seção | A lista some e o total continua ao lado do nome | | |
| B3 | Marcar como visto | Clicar num técnico | A linha fica apagada; um novo clique desfaz | | |
| B4 | Total de logados | Comparar o rodapé "… técnicos conectados" com "Todos los técnicos" | Os números batem | | |
| B5 | Tudo em espanhol | Olhar seções, botões (passar o mouse), avisos e rodapé | Nenhum texto em português ou inglês. Pausas cadastradas em inglês aparecem traduzidas (Meal → Comida, Not Ready → No listo) | | |
| B6 | Nome original da pausa | Passar o mouse sobre uma pausa "Comida" | A dica mostra `en Five9: "Meal"` | | |
| B7 | Escolhas guardadas | Minimizar, desligar ✨ e 🔔, apertar F5 | O painel volta minimizado, sem animações e sem som | | |
| B8 | Filtrar pausas | Abrir "En pausa" e clicar numa pausa da fileira de botões (ex.: 🍔 Comida) | Só aparecem técnicos nessa pausa; o total da seção mostra "N de M"; o número do cabeçalho continua com o total. Clicar de novo, ou em "Todas", volta a mostrar todos | | |
| B9 | Filtrar habilidades | Abrir "Con habilidades inactivas" e escolher uma habilidade em "Filtrar:" | Só aparecem técnicos com essa habilidade inativa, e a escolha não se perde sozinha com as atualizações. O ✕ tira o filtro | | |
| B10 | Filtro com pausa vazia | Filtrar por uma pausa e esperar o último técnico sair dela | O botão continua com "· 0" e a lista diz "Ningún técnico con este filtro ahora" | | |
| B11 | Avisos com filtro | Com o filtro em Comida, um técnico entra em WC | O aviso, a animação e o som do WC aparecem normalmente | | |
| B12 | Habilidades na dica | Passar o mouse sobre o nome de um técnico em qualquer seção | Aparecem as habilidades ativas e inativas, com a prioridade | | |
| B13 | Cabeçalho cabe | Estreitar o painel ou a janela própria | Todos os botões (📝 ✨ 🔔 — ⧉) continuam visíveis; o título encolhe antes | | |

## B2. Disponíveis e busca
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| L1 | Total de disponíveis | Comparar a pílula verde com a grade do Five9: técnicos em Listo, sem interação e com todos os canais | Os números batem | | |
| L2 | Chat não é disponível | Um técnico em Listo recebe um chat | Ele sai de "Listos y disponibles" em poucos segundos e volta quando o chat termina, com o tempo livre recomeçando do zero | | |
| L3 | Ligação | Um técnico disponível atende uma ligação | Sai da lista durante a ligação e o ACW, e volta depois | | |
| L4 | Canal faltando | Um técnico disponível desliga um canal | Sai de "disponibles" e aparece em "En Listo con canal desconectado" | | |
| L5 | Só Chat | Um técnico que só tem Chat cadastrado, em "Listo (Texto)" e sem chat aberto | Aparece como disponível | | |
| L6 | Rodapé | Ler o rodapé | "N técnicos conectados: X disponibles, Y atendiendo, Z en pausa", coerente com as seções | | |
| L7 | Buscar por nome | Digitar parte do nome de um técnico, com ou sem acento | Aparece o técnico com o estado, o tempo e todas as habilidades (inativas riscadas, P1/P2 = prioridade) | | |
| L8 | Buscar desconectado | Buscar um técnico que não está logado | Aparece com ⚫ "Desconectado" e as habilidades | | |
| L9 | Buscar por habilidade | Digitar parte do nome de uma fila (ex.: "castellano") | Aparecem os técnicos que a têm, com ela destacada e riscada onde está inativa; "+N habilidades más" mostra o resto | | |
| L10 | Busca estável | Digitar e esperar 10 s | O texto e o cursor continuam no campo; os resultados se atualizam | | |
| L11 | Apagar | Apertar Esc ou clicar em ✕ | A busca e os resultados somem | | |
| L12 | Sem atalhos do Five9 | Digitar letras e números na busca | Nada muda na tela do Five9 | | |

## C. Canais
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| C1 | Desligar um canal | O técnico, em Listo, desliga Texto ou Voz | Em cerca de 15 s ele aparece em "En Listo con canal desconectado", com o canal certo, um aviso vermelho "🔌 … está en Listo sin: …" e a animação 🔌 | | |
| C2 | Religar | O técnico religa o canal | Ele sai da lista | | |
| C3 | Sem alarme falso | Ver técnicos que só têm Chat, ou que não têm e-mail | Não aparecem na lista | | |
| C4 | Em ligação | Técnico com todos os canais e em ligação | O Correo de voz não gera alarme | | |

## D. Pausas
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| D1 | Entrar em pausa | O técnico entra em WC | Aparece em "En pausa" com 💩 pulando na linha; aviso amarelo "💩 … entró en pausa: WC"; animação grande "¡Al baño!" e **som de "plop"** | | |
| D2 | Trocar de pausa | Depois de 1 a 2 min, o técnico troca de WC para Comida (Meal) | Aviso "🍔 … cambió de pausa: WC (tempo) → Comida" com animação 🍔 "¡A comer!" e **som**. Em "Pausas finalizadas hoy" aparece WC → Comida com a duração | | |
| D3 | Voltar para Listo | O técnico volta para Listo | Aviso "🎉 … volvió a Listo después de (tempo) en Comida", animação 🎉 "¡De vuelta!", sem som, e a linha no histórico | | |
| D4 | Desconectar em pausa | O técnico sai do Five9 durante uma pausa | Aviso "👋 … se desconectó después de …" e linha no histórico com "→ Desconectado" | | |
| D5 | Tempo correto | Comparar o tempo da pausa com a coluna "Tempo" do Five9 | Diferença de poucos segundos. Se o Five9 reiniciar o contador no mesmo motivo, o Vigía mostra o tempo total; passe o mouse para ver | | |
| D6 | Silenciar | Clicar em 🔔 e repetir D1 | Sem som; um novo clique religa | | |
| D7 | Som em segundo plano | Deixar o Five9 em outra aba e repetir D1 | O som toca | | |
| D8 | Histórico guardado | Apertar F5 depois de D2 e D3 | O histórico continua lá. No dia seguinte começa vazio | | |
| D9 | Emoji de cada pausa | Ver a seção "En pausa" com técnicos em pausas diferentes | Cada pausa com o seu emoji (🔍 Evidencias, 📅 Cita, 🍔 Comida, 👥 Reunión…); pausas sem emoji próprio aparecem com ⏸️ | | |
| D10 | Desligar animações | Clicar em ✨ (vira 💤) e repetir D1 | Emojis parados e sem animação grande; aviso e som continuam. Clicar em 💤 religa | | |
| D11 | Aviso com o painel minimizado | Minimizar o painel e repetir D1 | Sem animação grande; "💩 nome" pisca na barra no lugar do título por alguns segundos | | |
| D12 | Várias pausas juntas | Dois ou três técnicos entram em pausa quase ao mesmo tempo | As animações aparecem uma depois da outra, sem se sobrepor, e cada técnico tem o seu aviso | | |

## E. Habilidades
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| E1 | Desativar | Desativar uma habilidade do técnico de teste | Ele aparece em "Con habilidades inactivas", com aviso roxo "🧩 …: habilidad(es) desactivada(s) — …" | | |
| E2 | Reativar | Reativar a habilidade | Ele sai da lista, ou a lista dele diminui | | |
| E3 | Só aviso | Observar por alguns minutos | O Vigía não reativa nada sozinho | | |

## F. Janela própria
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| F1 | Sobre todas as janelas (Edge ou Chrome) | Clicar em ⧉ e depois abrir Excel ou Outlook por cima | A janela do Vigía continua visível por cima | | |
| F2 | Tamanho | Mover e redimensionar, fechar e abrir de novo | A janela reabre com o último tamanho | | |
| F3 | Voltar | Clicar em ↩ | O painel volta para a página | | |
| F4 | Recarregar com a janela aberta | Apertar F5 no Five9 | A janela fecha; aparece "Reabrir ventana" e o ⧉ pisca; um clique reabre | | |
| F5 | Firefox | Clicar em ⧉ | Abre uma janela separada (sem ficar por cima) | | |
| F6 | Sempre atualizado | Minimizar o navegador por 10 min com a janela aberta | O horário "actualizado" no rodapé continua avançando | | |
| F7 | Minimizar a janela | Na janela própria, clicar em — | A janela encolhe até ficar só a barra, continua por cima das outras e mostra os totais | | |
| F8 | Restaurar a janela | Clicar em ▢ | A janela volta ao tamanho de antes | | |
| F9 | Animação na janela | Com a janela aberta e restaurada, repetir D1 com as seções recolhidas e depois abertas | Com espaço vazio, a animação aparece no meio dele (abaixo da lista, acima dos avisos); com a lista ocupando a janela, no meio da área visível. Nunca fica atrás dos avisos | | |

## G. Estabilidade
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| G1 | Turno inteiro | Deixar o Vigía aberto durante um turno | O navegador e o Five9 não ficam lentos e o painel não para | | |
| G2 | Vários coordenadores | Dois ou mais coordenadores usando ao mesmo tempo | Cada um vê o seu painel, sem interferência | | |
| G3 | Nada muda no Five9 | Comparar o Five9 com e sem o Vigía | O Vigía não muda estado, canal nem habilidade de ninguém | | |

## H. Falhas e sugestões (📝)
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| H1 | Abrir | Clicar em 📝 no cabeçalho e, depois, no link do rodapé "¿Algo falla o tienes una idea?…" | Abre o quadro "📝 Enviar un fallo o una sugerencia" sobre o painel, com "🐞 Algo falla" escolhido. Com o painel minimizado, ele é restaurado antes | | |
| H2 | Botões desligados | Abrir sem escrever nada | "Copiar texto" e "✉️ Enviar por correo" ficam desligados até haver 3 letras | | |
| H3 | Dados técnicos | Ler o quadro cinza | Versão, navegador, modo do painel e totais do Five9. **Nenhum nome de técnico.** Desmarcar a caixa esconde o quadro e tira os dados do relato | | |
| H4 | Destinatário | Ler o texto abaixo dos dados | "Se abrirá tu correo con el mensaje listo para {e-mail do pacote}" | | |
| H5 | Enviar por e-mail | Escrever um teste e clicar em "✉️ Enviar por correo" | O e-mail abre com destinatário, assunto "[Vigía Five9] Fallo: …" e o texto com os dados técnicos. O Five9 não mostra aviso de saída. Na primeira vez o navegador pode perguntar se pode abrir o Outlook | | |
| H6 | Enviar da janela própria | Repetir H5 com o painel na janela flutuante | Mesmo resultado | | |
| H7 | Copiar | Clicar em "Copiar texto" e colar num e-mail ou no Teams | Cola "Para:", "Asunto:" e o relato completo | | |
| H8 | Sugestão | Escolher "💡 Tengo una idea" e enviar | O assunto fica "[Vigía Five9] Sugerencia: …" | | |
| H9 | Rascunho | Escrever, fechar com Esc ou "Cerrar" e abrir de novo | O texto continua lá. Depois de enviar ou copiar e fechar, o quadro abre vazio | | |
| H10 | Sem atalhos do Five9 | Escrever letras e números no quadro | Nada muda na tela do Five9 | | |

## I. Acordos: chamadas e correios de voz
Só com um pacote que traga acordos (`acuerdos` em `config.local.json`).

| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| I1 | Seção | Abrir o painel | "Acuerdo {nome}: llamadas y buzones de voz" é a primeira seção. Sem acordos no pacote, ela não aparece | | |
| I2 | Chamadas | Comparar a linha 📞 Llamadas com "Estadísticas de campaña" do Five9 (mesmas campanhas, mesmo filtro) | Recebidas = soma de "Total de llamadas"; gestionadas e abandonadas também batem. O período aparece ao lado | | |
| I3 | Dica do período | Com o filtro em "Hora", ler a seção. Depois mudar para Filtros → Intervalo de tiempo → «Día» | Com "Hora", aparece a dica para escolher «Día». Com «Día», a dica some e os números passam a ser do dia | | |
| I4 | Sem correios de voz | Num momento sem correios de voz do acordo | 📭 "ninguno hoy" ou "ninguno desde las HH:MM". A pílula azul não aparece no cabeçalho | | |
| I5 | Demonstração | No console (F12): `__vigiaFive9.demo('buzon')` | Pílula azul "1", linha 600 000 000 amarela (7 min), aviso 📼, animação e três tons subindo | | |
| I6 | Aviso dos 8 min | Esperar uns 20 s depois de I5 | A linha fica vermelha e treme; aviso ⏰ "quedan 2 min para los 10" com quatro bipes. Some depois de 2 min | | |
| I7 | Correio de voz real | Quando chegar um correio de voz do acordo, com o painel aberto | Em até 30 s: aviso 📼, linha com telefone, fila e tempo de espera. A pílula azul conta 1 | | |
| I8 | Prazo real | Deixar um correio de voz real pendente | Aos 8 min o aviso ⏰, aos 10 min o aviso 🚨, e a linha pisca | | |
| I9 | Processado | Um técnico processa o correio de voz | Aviso ✅ com quem processou e em quanto tempo; a linha vai para baixo, apagada. O resumo conta "devueltos a tiempo" | | |
| I10 | Recarregar | Recarregar o Five9 depois de I7 | O correio de voz do dia continua na lista | | |
| I11 | Nada muda no Five9 | Conferir o correio de voz na tela de correios de voz do Five9 | O Vigía não aceita, move nem apaga correios de voz | | |
| I12 | Som desligado | 🔕 e repetir I5 | Aviso e animação aparecem, sem som | | |

## Problemas encontrados
| Data/hora | Coordenador | Navegador | Teste | O que aconteceu | Print? |
|---|---|---|---|---|---|
| | | | | | |

## Limitações conhecidas (não são defeitos)
- **A janela sobre todas as janelas existe só no Edge, Chrome, Opera e Brave.** No Firefox ela é uma janela separada comum.
- **Depois de recarregar a página é preciso um clique para reabrir a janela.** É uma regra do navegador.
- **O som só funciona depois do primeiro clique na página do Five9.** Também é uma regra do navegador.
- **O histórico de pausas é de cada computador** e cobre só o período em que a tela de supervisão esteve aberta.
- **Com o painel minimizado não há animação grande**, só o aviso piscando na barra. Não cabe na barra.
- **O navegador pode impor uma altura mínima** à janela minimizada, um pouco maior que a barra.
- **Acordos:** as chamadas são o total das campanhas, sem divisão por técnico. Sem `colas` configuradas, correios de voz que chegaram e foram processados antes de abrir o painel não aparecem. "Devueltos a tiempo" conta só os que o painel viu pendentes.
