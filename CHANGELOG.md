# Changelog

Versões da extensão Vigía Five9 (`extensao/`).

## [0.10.0] - 2026-12-21
### Adicionado
- **Ficha do técnico:** clicar num técnico em qualquer lista do painel, ou num resultado da busca, abre a ficha dele. A ficha mostra o estado, os canais do cadastro (✅ conectado, ❌ desconectado) e todas as habilidades, com as inativas primeiro.
  - **🔌 Conectar {canais}:** conecta no Five9 os canais que faltam a quem está em Listo. É o mesmo pedido de "Cambiar de estado" (`PUT …/agents/{id}/presence`), com os canais que o técnico já tinha mais os que faltam, só dentro do cadastro dele.
    - Em pausa, o botão não aparece, para não tirar o técnico da pausa.
    - Também não aparece em ligação, em ACW ou desconectado; a ficha explica o motivo.
  - **Activar** em cada habilidade inativa, e **🧩 Activar todas las inactivas**, que pede confirmação. É o mesmo pedido de "Ver/Editar habilidades" (`PUT …/agents/{id}/active_skills`), com a lista das habilidades que ficam ativas: as de agora mais as novas. **Nenhuma habilidade é desativada.**
  - Antes de enviar, o Vigía confere de novo o estado e as habilidades mais recentes da página. O resultado aparece na ficha e num aviso.
  - **👁️ Marcar como visto** passou para a ficha, porque o clique na linha agora abre a ficha.
  - `__vigiaFive9.demo('ficha')` abre a ficha de um técnico de demonstração, cujos botões não enviam nada ao Five9. `__vigiaFive9.ficha(id)` abre a ficha de um técnico pelo id.
- **"Cambios hechos hoy desde el panel":** seção com cada mudança feita pela ficha (quem, o quê, hora e resultado). Só aparece quando há alguma. Também vai para o 📊 informe, no arquivo `vigia-cambios-{data}.csv`, e conta no relato do 📝 (só números).

### Removido
- **Modo 🔁 Automático da fase 2.** O Vigía não muda mais nada sozinho no Five9. Com `religarCanales: true`, sobra só a 🧪 Simulación, que registra a quem religaria os canais sem enviar nada. Um modo Automático guardado de versões anteriores passa a valer Apagado.

### Alterado
- O clique numa linha de técnico abre a ficha, em vez de marcar como visto.
- A seção da fase 2 virou "Cambios desde el panel y simulación (hoy)" quando a simulação está no pacote.
- O arquivo do informe `vigia-religados` virou `vigia-cambios`, com as colunas Acción e "Canales o habilidades". `informe('religados')` continua funcionando.
- `status()` traz `cambiosHoy`, `fichaAbierta` e `simulacion` no lugar de `religar`. A API não tem mais `phase`.

## [0.9.0] - 2026-12-21
### Adicionado
- **Limite de tempo por tipo de pausa.** Padrões: WC 10 min, Baño 10, Descanso 15, Pausa activa 10, Comida 60. A configuração do pacote (`limitesPausa`) muda ou acrescenta limites; 0 tira o limite daquele tipo.
  - Quem passa do limite fica em vermelho em "En pausa", com "⏱️ +N min" e um filtro "⏱️ Sobre el límite".
  - Um aviso ⏱️ por pausa, com som próprio, quando o técnico cruza o limite. As pausas que já estavam acima do limite ao abrir o painel são marcadas sem aviso.
  - As pausas encerradas acima do limite ficam destacadas em "Pausas finalizadas hoy".
- **Filas com chamadas esperando e sem técnico livre** ("Llamadas en cola sin técnicos libres"): uma fila com chamadas na espera há 30 s, com técnicos conectados à habilidade e nenhum deles livre. Mostra quantos estão atendendo, em pausa ou sem a Voz. Um aviso 📞 por episódio, com som próprio.
- **📊 Informe del día (Excel)**, no rodapé: resumo do dia e quatro arquivos CSV (abrem no Excel, com `;` e vírgula decimal):
  - pausas do dia, com duração, limite e minutos acima do limite;
  - correios de voz dos acordos, com o **telefone parcial** (3 primeiros e 2 últimos dígitos);
  - resumo dos acordos por dia;
  - canais religados (fase 2).
- **Histórico por dia dos acordos:** chamadas, correios de voz e quantos foram devolvidos a tempo ficam guardados no navegador por 90 dias, sem telefones. A linha "📅 Días anteriores" mostra os últimos dias.
  - As chamadas só entram no histórico quando o filtro do Five9 está em «Día», para não misturar períodos.
- **Busca das filas dos correios de voz:** quando o acordo não tem `colas` configuradas, a linha 🔎 "Aún no se sabe en qué colas caen los buzones de voz del acuerdo. Pulsa aquí para buscarlas" lê as filas uma a uma (só leitura) e guarda as que têm correios de voz do acordo. A partir daí, o painel mostra o dia completo, inclusive os já processados. Também por `__vigiaFive9.buscarColas()`.
- **Fase 2, religar canais (opcional e desligada por padrão).** Só aparece com `religarCanales: true` na configuração do pacote; cada coordenador escolhe no painel:
  - ⏹ **Apagado** (padrão);
  - 🧪 **Simulación:** registra a quem religaria, sem mudar nada no Five9;
  - 🔁 **Automático:** pede confirmação e religa os canais do cadastro de quem está em Listo sem eles.
    - Espera até 20 s aleatórios: com vários coordenadores, normalmente só um age.
    - Não age em ligação ou ACW (espera terminar), em pausa nem desconectado.
    - Faz no máximo 3 tentativas em 30 min por técnico, com 2 min entre elas; depois só avisa.

  A seção "Canales religados hoy (fase 2)" lista cada ação e o resultado. Habilidades continuam intocadas.
- `__vigiaFive9.demo('limite' | 'cola' | 'religar')` e `__vigiaFive9.informe(tipo)`. `status()` mostra os limites, as pausas acima do limite, as filas sem técnicos, as filas conhecidas dos acordos, os dias guardados e o modo da fase 2.

### Alterado
- A dica do filtro do dia agora mostra o caminho exato no Five9: «Configurar filtros globales» (ao lado de «Nueva vista») → «Ajustar los filtros...» → Intervalo de tiempo: «Día».
- **O pacote fica sempre na mesma pasta, `dist\vigia-five9`.** Para atualizar, basta substituir os arquivos e clicar em ↻ (Recargar). O `.zip` continua com a versão no nome.
- `empacotar.ps1` confere `limitesPausa` e `religarCanales` e mostra no fim se a fase 2 está incluída.
- O relato do 📝 leva também as pausas acima do limite, as filas sem técnicos e o modo da fase 2.

## [0.8.0] - 2026-12-21
### Adicionado
- **Acordos acompanhados:** seção opcional no topo do painel, "Acuerdo {nome}: llamadas y buzones de voz", para clientes com prazo de retorno dos correios de voz. Os acordos ficam na configuração do pacote (`acuerdos` em `config.local.json`). **O nome do cliente e das campanhas nunca vão para o GitHub.**
  - **Chamadas de entrada:** recebidas, gestionadas e abandonadas nas campanhas de entrada do acordo, somadas. O objetivo é cruzar com os tickets gerados.
    - O período é o do filtro "Intervalo de tiempo" do Five9 e aparece ao lado dos números.
    - Fora de «Día», uma dica explica como escolher o dia todo. O Vigía não muda o filtro.
  - **Correios de voz do dia:** um por linha, com telefone, fila, estado, hora de chegada, tempo de espera e quem processou.
    - O tempo de espera fica verde, depois amarelo (5 min) e vermelho (8 min). A partir de 10 min, pisca.
    - Uma pílula azul no cabeçalho conta os pendentes.
    - O resumo mostra quantos chegaram, quantos estão pendentes e quantos foram devolvidos a tempo.
  - **Avisos dos correios de voz:**
    - 📼 correio de voz novo, com animação e som próprio;
    - ⏰ aos 8 min, "quedan 2 min";
    - 🚨 aos 10 min, sem retorno;
    - ✅ quando um técnico processa, com o tempo que levou.

    Os minutos são configuráveis por acordo (`avisoMin`, `limiteMin`).
  - Como as filas são compartilhadas por muitas campanhas, o Vigía lê a lista de correios de voz das filas que têm algum pendente e filtra pelas campanhas do acordo. Para ler a lista, o Five9 exige criar uma "vista" de consulta, que o Vigía apaga em seguida. **Nenhum correio de voz é alterado.**
  - `colas` (opcional): filas onde caem os correios de voz do acordo. Com elas, o painel mostra também os processados antes de ser aberto.
- `__vigiaFive9.demo('buzon')` mostra um correio de voz de demonstração (600 000 000), com o aviso do prazo em uns 20 segundos.
- `__vigiaFive9.status()` mostra os acordos (campanhas, chamadas, período) e os correios de voz (do dia, pendentes, filas vigiadas, última leitura).
- O relato do 📝 leva os totais dos acordos, sem nomes nem telefones.

### Alterado
- `ferramentas/empacotar.ps1` leva para o pacote toda a configuração de `config.local.json`, inclusive os acordos, e confere cada acordo.

## [0.7.0] - 2026-12-18
### Adicionado
- **Botão 📝 para relatar falhas e sugerir melhorias**, no cabeçalho e no link do rodapé "¿Algo falla o tienes una idea? Envíanos un comentario".
  - O coordenador escolhe "🐞 Algo falla" ou "💡 Tengo una idea" e escreve o texto.
  - **✉️ Enviar por correo** abre o programa de e-mail do coordenador com destinatário, assunto ("[Vigía Five9] Fallo: …") e texto prontos. Nada é enviado sem ele clicar em Enviar no próprio e-mail.
  - **Copiar texto** copia o relato completo, para colar num e-mail ou no Teams.
  - O relato leva **dados técnicos**: versão, navegador, modo do painel, totais do Five9 e os últimos erros do Vigía. **Nenhum nome de técnico.** O coordenador vê esses dados antes e pode desmarcar.
  - O texto fica guardado ao fechar o quadro e é apagado depois de enviado ou copiado.
- **`extensao/config.js`**: configuração do pacote. No GitHub fica vazio; o e-mail que recebe os relatos vem de `config.local.json`, que fica só no computador de quem gera o pacote.
- **`ferramentas/empacotar.ps1`**: gera em `dist\` a pasta e o `.zip` para distribuir ao time, com o `config.js` preenchido e o guia em espanhol.
- **`extensao/LEEME.md`**: guia de instalação e uso em espanhol, para supervisão e coordenação.
- `__vigiaFive9.status()` mostra se o destinatário do feedback está configurado e quantos erros recentes houve.
- `ferramentas/injetar-vigia.ps1` aplica o `config.local.json` na injeção de teste, como no pacote.

## [0.6.1] - 2026-12-18
### Alterado
- **Posição da animação grande.** Na janela própria ela não fica mais colada no cabeçalho, em cima das seções.
  - Com espaço vazio, aparece no meio dele: abaixo da lista e acima dos avisos de baixo. Ela acompanha quando há mais avisos na tela.
  - Com a lista ocupando a janela toda, aparece no meio da área visível.
  - No painel dentro da página, aparece no meio do painel.

## [0.6.0] - 2026-12-18
### Adicionado
- Seção **"Listos y disponibles"**, com o total numa pílula verde no cabeçalho.
  - Lista os técnicos em Listo, sem nenhuma interação em andamento e com todos os canais.
  - Mostra desde quando cada um está livre e há quanto tempo, com quem está livre há mais tempo no topo.
  - Atendendo chat ou e-mail o técnico continua `READY` para o Five9. Por isso o Vigía olha também os contadores de interações (`channelAvailability.*.current`, `currentChatsCount`…).
  - Técnicos só de Chat (estado de voz `NOT_READY`) também contam.
- **Busca de técnico ou habilidade** no topo do painel, sem diferenciar maiúsculas nem acentos.
  - Por nome: mostra o estado atual com o tempo e todas as habilidades, com as inativas riscadas e a prioridade (P1, P2…).
  - Por habilidade: mostra quem a tem, com ela destacada e riscada onde está inativa, e "+N habilidades más" para ver o resto.
  - Esc ou ✕ apaga. As teclas não acionam atalhos da página do Five9.
- **Habilidades na dica do nome:** passar o mouse sobre o nome de um técnico em qualquer seção mostra as habilidades ativas e inativas, com a prioridade.
- Rodapé com o resumo: "N técnicos conectados: X disponibles, Y atendiendo, Z en pausa".

### Alterado
- Cabeçalho mais compacto, para os botões não saírem da janela com a pílula nova. "fase 1 · solo avisa" passou para a dica do título.

## [0.5.0] - 2026-12-18
### Adicionado
- **Filtro por tipo de pausa** na seção "En pausa": uma fileira de botões com cada pausa e quantos técnicos estão nela (Todas · 20 | 🔍 Gestión de Evidencias · 6 | 🍔 Comida · 5…). Um clique mostra só aquela pausa; outro clique, ou "Todas", tira o filtro.
- **Filtro por habilidade** na seção "Con habilidades inactivas": lista suspensa com cada habilidade e quantos técnicos a têm inativa. Mostra só esses técnicos; o ✕ tira o filtro.
- Com filtro ativo, o total da seção mostra "6 de 20". Os totais do cabeçalho, os avisos e os sons continuam considerando todos os técnicos.
- O filtro escolhido fica guardado no navegador. Se ninguém estiver no grupo escolhido, o botão continua visível com 0, para poder tirar o filtro.
- `__vigiaFive9.status()` mostra os filtros ativos.

## [0.4.0] - 2026-12-18
### Adicionado
- **Minimizar** com o botão — / ▢, além do clique no título.
  - Na janela própria, a janela também encolhe até a barra do título e volta ao tamanho anterior ao restaurar.
  - Minimizado, cada aviso novo pisca na barra (emoji e técnico) no lugar do título.
- **Animações:**
  - Cada tipo de pausa tem um emoji animado na linha do técnico: 💩 WC, 🍔 Comida, ☕ Break, 📅 Cita, 🔍 Evidencias…
  - Ao entrar ou trocar de pausa, aparece uma animação grande com o emoji, o técnico e uma frase.
  - O WC tem 💩 pulando, 💨 e 🧻 voando, "¡Al baño!" e um som de "plop".
  - A volta para Listo tem 🎉 "¡De vuelta!".
- Botão **✨ / 💤** para ligar ou desligar as animações. Com a opção do sistema de reduzir movimento, os emojis das linhas ficam parados.
- `__vigiaFive9.demo('WC')` mostra a animação, o aviso e o som de qualquer pausa sem esperar um técnico.

### Alterado
- **Toda a interface em espanhol:** seções, avisos, botões, dicas e rodapé.
  - Os motivos de pausa que o Five9 traz em inglês aparecem traduzidos: Meal → Comida, Break → Descanso, Not Ready → No listo, Training → Formación, End Shift → Fin de turno…
  - O nome original fica na dica da linha.
- Nome da extensão: **Vigía Five9**.
- Botões do cabeçalho com classes fixas (`b-anim`, `b-sound`, `b-min`, `b-float`). `ferramentas/injetar-vigia.ps1` usa `b-float`.

## [0.3.1] - 2026-12-18
### Corrigido
- Pausa com o contador reiniciado pelo Five9 sem troca de motivo (por exemplo, ligação durante a pausa) não gera mais "mudou de pausa: X → X". O tempo conta desde o início real da pausa, e o tooltip avisa quando o Five9 reiniciou o contador.

## [0.3.0] - 2026-12-18
### Adicionado
- Seção **"Pausas encerradas hoje"**: duração de cada pausa e o que veio depois (outra pausa, Listo ou Desconectado). Fica guardada no navegador durante o dia.
- Avisos com a duração da pausa anterior:
  - "mudou de pausa: WC (4:12) → Meal"
  - "voltou para Listo depois de…"
  - "desconectou depois de…"
- Navegadores sem janela flutuante (Firefox) ganham uma janela separada comum.
- Aviso **"Reabrir janela"** e botão ⧉ piscando quando a janela própria fecha porque a página recarregou.
- `manifest.json` com `browser_specific_settings` para o Firefox 128+.
- `__vigiaFive9.status()` e `__vigiaFive9.stop()` para diagnóstico.

## [0.2.1] - 2026-12-18
### Corrigido
- O tempo de "canal desligado" passa a contar desde a mudança real registrada pelo Five9 (`presence.changeTimestamp`), e não desde que o painel percebeu.

## [0.2.0] - 2026-12-18
### Adicionado
- Janela flutuante sobre todas as janelas (Document Picture-in-Picture).
- Som ao entrar em pausa, com botão para silenciar.
- Total de técnicos ao lado do título de cada seção.
- Leitura também por eventos de mudança do modelo, além do intervalo fixo.

## [0.1.0] - 2026-12-18
### Adicionado
- Primeira versão, só de leitura: painel com técnicos em Listo com canal desligado, em pausa e com habilidades inativas, mais avisos flutuantes.
