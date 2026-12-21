# Vigía Five9, fase 1: plano de testes

Versão da extensão: **0.10.0**. Como instalar: [extensao/LEIAME.md](../extensao/LEIAME.md).

**Como preencher:** marque ✅ quando passar e ❌ quando falhar, e anote em **Observação** o que viu. Para os testes de canais, pausas e habilidades, combine antes com **um técnico de teste** que possa mudar de estado quando você pedir.

**Textos esperados:** o painel está em espanhol, então os textos entre aspas abaixo estão em espanhol, como aparecem na tela.

**Lembrete:** sozinho, o Vigía só avisa. Ele só pode mudar algo no Five9 quando o coordenador aperta um botão na ficha de um técnico (seção M). Qualquer outra mudança causada pelo Vigía, inclusive com a 🧪 Simulación ligada, é um defeito grave (testes G3 e N2). **Os testes da seção M mudam o Five9 de verdade:** faça-os só com o técnico de teste combinado.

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
| B3 | Marcar como visto | Clicar num técnico, depois em "👁️ Marcar como visto" na ficha | A linha fica apagada; "👁️ Quitar «visto»" desfaz | | |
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
| E3 | Sem ação sozinho | Observar por alguns minutos sem abrir a ficha | O Vigía não reativa nada sozinho | | |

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
| G3 | Nada muda sozinho no Five9 | Comparar o Five9 com e sem o Vigía, sem usar os botões da ficha | O Vigía não muda estado, canal nem habilidade de ninguém | | |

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
| I3 | Dica do período | Com o filtro em "Hora", ler a seção. Depois, no Five9: «Configurar filtros globales» (ao lado de «Nueva vista») → «Ajustar los filtros...» → Intervalo de tiempo: «Día» | Com "Hora", aparece a dica com esse caminho. Com «Día», a dica some e os números passam a ser do dia | | |
| I4 | Sem correios de voz | Num momento sem correios de voz do acordo | 📭 "ninguno hoy" ou "ninguno desde las HH:MM". A pílula azul não aparece no cabeçalho | | |
| I5 | Demonstração | No console (F12): `__vigiaFive9.demo('buzon')` | Pílula azul "1", linha 600 000 000 amarela (7 min), aviso 📼, animação e três tons subindo | | |
| I6 | Aviso dos 8 min | Esperar uns 20 s depois de I5 | A linha fica vermelha e treme; aviso ⏰ "quedan 2 min para los 10" com quatro bipes. Some depois de 2 min | | |
| I7 | Correio de voz real | Quando chegar um correio de voz do acordo, com o painel aberto | Em até 30 s: aviso 📼, linha com telefone, fila e tempo de espera. A pílula azul conta 1 | | |
| I8 | Prazo real | Deixar um correio de voz real pendente | Aos 8 min o aviso ⏰, aos 10 min o aviso 🚨, e a linha pisca | | |
| I9 | Processado | Um técnico processa o correio de voz | Aviso ✅ com quem processou e em quanto tempo; a linha vai para baixo, apagada. O resumo conta "devueltos a tiempo" | | |
| I10 | Recarregar | Recarregar o Five9 depois de I7 | O correio de voz do dia continua na lista | | |
| I11 | Nada muda no Five9 | Conferir o correio de voz na tela de correios de voz do Five9 | O Vigía não aceita, move nem apaga correios de voz | | |
| I12 | Som desligado | 🔕 e repetir I5 | Aviso e animação aparecem, sem som | | |
| I13 | Filas conhecidas | Com `colas` no pacote, passar o mouse sobre a linha 📼 Buzones de voz | A dica lista "Colas del acuerdo: …". Os correios de voz processados antes de abrir o painel também aparecem | | |
| I14 | Busca das filas | Pacote sem `colas`, num navegador que nunca buscou: clicar na linha 🔎 "Pulsa aquí para buscarlas" | A linha mostra "Buscando las colas… N de M" e termina em 1–2 min. Se achar, aviso com o nome das filas e a dica de I13 passa a listá-las | | |
| I15 | Dias anteriores | No dia seguinte a um dia com o filtro em «Día» | Linha "📅 Días anteriores" com o resumo do último dia; a dica mostra até 7 dias, sem telefones | | |

## J. Limite de tempo por tipo de pausa
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| J1 | Demonstração | No console: `__vigiaFive9.demo('limite')` | Aviso ⏱️ "tecnico.demo lleva 12 min en WC (límite: 10 min)", animação e som de dois tons descendo | | |
| J2 | Limite real | Técnico de teste em WC por mais de 10 min | Ao passar de 10 min: aviso ⏱️ uma vez, com som. Em "En pausa", a linha fica vermelha com "⏱️ +N min" e aparece o botão "⏱️ Sobre el límite" | | |
| J3 | Filtro | Clicar em "⏱️ Sobre el límite" | Só os técnicos acima do limite | | |
| J4 | Sem repetir | Continuar em WC depois de J2 | Nenhum aviso novo da mesma pausa | | |
| J5 | Abrir já acima | Recarregar o Five9 com alguém acima do limite | A linha fica vermelha, sem aviso | | |
| J6 | Pausa encerrada | O técnico de J2 volta para Listo | Em "Pausas finalizadas hoy", a pausa aparece em vermelho; a dica diz quantos minutos passou | | |
| J7 | Nome em inglês | Técnico em "Meal" (Comida) | Vale o limite de Comida (60 min); a dica da linha mostra o limite | | |
| J8 | Limites do pacote | Pacote com `limitesPausa` (ex.: `{"Reunión": 60}`) | Reunión passa a ter limite. `__vigiaFive9.status().limitesPausa` lista todos | | |

## K. Filas sem técnico livre
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| K1 | Demonstração | `__vigiaFive9.demo('cola')` | Aviso 📞 "COLA_DEMO: 2 llamadas esperando y ningún técnico libre (…)", animação e três bipes | | |
| K2 | Normal | Abrir o painel num momento tranquilo | "Llamadas en cola sin técnicos libres" diz "Ninguno"; nenhuma pílula laranja no cabeçalho | | |
| K3 | Caso real | Uma fila com chamada esperando 30 s e todos os técnicos dela ocupados ou em pausa | Linha com a fila, as chamadas e "N conectados con la habilidad: X atendiendo, Y en pausa"; aviso 📞 uma vez; pílula laranja no cabeçalho | | |
| K4 | Fim | Um técnico da fila fica livre ou a fila esvazia | A linha some | | |

## L. Informe del día
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| L1 | Abrir | Clicar em "📊 Informe del día (Excel)" no rodapé | Quadro com o resumo do dia e os botões de download | | |
| L2 | Pausas | Baixar o arquivo de pausas e abrir no Excel | Abre com colunas separadas e acentos corretos; uma linha por pausa, com limite e minutos acima | | |
| L3 | Correios de voz | Baixar o arquivo de correios de voz | Telefones parciais (ex.: `600****00`), nunca o número completo | | |
| L4 | Na janela flutuante | Repetir L2 com o painel na janela ⧉ | O download funciona | | |
| L5 | Mudanças do dia | Depois dos testes da seção M, baixar "⬇️ Cambios hechos hoy desde el panel" | Uma linha por mudança: técnico, ação (Conectar canales / Activar habilidades), canais ou habilidades, resultado e erro | | |

## M. Ficha do técnico
M1 a M4 só olham. **M5 a M11 mudam o Five9 de verdade:** use só o técnico de teste combinado e confira o resultado na tela do Five9.

| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| M1 | Demonstração | No console: `__vigiaFive9.demo('ficha')` | Ficha de "tecnico.demo" com canais ✅/❌, 4 habilidades (2 inativas) e a dica "los botones no cambian nada en Five9". Os botões funcionam só na ficha | | |
| M2 | Abrir pela lista | Clicar num técnico em qualquer seção | Ficha com o estado e "desde las HH:MM", os canais do cadastro (✅/❌) e as habilidades, inativas primeiro, com a prioridade | | |
| M3 | Abrir pela busca | Buscar um técnico em 🔎 e clicar no resultado | Abre a mesma ficha (sem o botão de "visto") | | |
| M4 | Fechar | ✕, "Cerrar" ou clique fora da ficha | A ficha fecha; o painel continua normal | | |
| M5 | Conectar canais | Técnico de teste em Listo tira o Correo de voz; abrir a ficha e clicar em "🔌 Conectar Correo de voz" | O canal volta no Five9; a ficha mostra "✅ Canales conectados: …"; aviso 🔌; linha em "Cambios hechos hoy desde el panel" | | |
| M6 | Em pausa | Técnico de teste em pausa; abrir a ficha | Não aparece o botão "Conectar"; a ficha explica que o Vigía não muda os canais em pausa. A pausa continua | | |
| M7 | Em ligação | Técnico de teste em ligação, sem algum canal | Não aparece o botão "Conectar"; a ficha pede para esperar a ligação terminar | | |
| M8 | Ativar uma habilidade | Desativar uma habilidade do técnico de teste no Five9; na ficha, clicar em "Activar" ao lado dela | A habilidade volta a ficar ativa no Five9 ("Ver/Editar habilidades"); **as outras não mudam**; aviso 🧩 | | |
| M9 | Ativar todas | Desativar duas habilidades; clicar em "🧩 Activar todas las inactivas (2)" | Pede "✔ Sí, activar todas"; "Cancelar" não muda nada. Confirmando, as duas voltam e nenhuma outra muda | | |
| M10 | Sem permissão | Com um usuário sem permissão de mudar habilidades (se houver) | A ficha mostra "⚠️ No se pudo: …" e a linha de erro aparece em "Cambios hechos hoy desde el panel". Nada muda no Five9 | | |
| M11 | Dois coordenadores | Dois coordenadores abrem a ficha do mesmo técnico; um ativa uma habilidade | A ficha do outro passa a mostrá-la ativa em poucos segundos | | |

## N. Simulação da fase 2 (só com um pacote com `religarCanales: true`)
| # | Teste | Como fazer | Esperado | ✅/❌ | Observação |
|---|---|---|---|---|---|
| N1 | Aparece desligada | Abrir o painel | Seção "Cambios desde el panel y simulación (hoy)" no fim, com ⏹ Apagado escolhido e só os botões Apagado e Simulación | | |
| N2 | Simulación | Escolher 🧪 Simulación; técnico de teste tira um canal | Depois de 15 s: linha "simulación: se religarían" na seção. **O canal continua desligado no Five9** | | |
| N3 | Sem repetir | F5 depois de N2, com o canal ainda desligado | Nenhuma linha nova de simulação para o mesmo técnico e canais | | |
| N4 | Pacote sem a opção | Pacote sem `religarCanales` | A seção só aparece quando houver alguma mudança feita pela ficha, e sem os botões da simulação | | |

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
- **Acordos:** as chamadas são o total das campanhas, sem divisão por técnico. Sem `colas` configuradas e antes da busca de filas, correios de voz que chegaram e foram processados antes de abrir o painel não aparecem. "Devueltos a tiempo" conta só os que o painel viu pendentes.
- **Informe del día:** só tem o que o painel daquele computador viu. O histórico por dia dos acordos também é de cada navegador.
