# Vigía Five9

Extensão de navegador para a tela de supervisão do Five9 (Supervisor de Escritorio Plus). Ela mostra um painel no canto inferior direito da página e avisa o coordenador sobre os técnicos. **Todos os textos do painel aparecem em espanhol.**

**Cada coordenador usa o seu próprio usuário e senha do Five9.** A extensão não pede, não vê e não guarda senha: ela funciona dentro da sessão de quem fez o login. O painel mostra os técnicos que esse usuário pode supervisionar.

**Sozinho, o Vigía não altera nada no Five9.** Ele só lê os dados que a tela de supervisão já tem. Só muda algo quando o coordenador aperta um botão na [ficha de um técnico](#ficha-do-técnico): conectar os canais que faltam ou ativar habilidades inativas.

## O que o painel mostra
| Seção (como aparece no painel) | Conteúdo |
|---|---|
| **Acuerdo …: llamadas y buzones de voz** | Só quando o pacote tem acordos configurados. Mostra as chamadas de entrada e os correios de voz do dia das campanhas de um cliente. Veja [Acordos](#acordos-chamadas-e-correios-de-voz). |
| **Llamadas en cola sin técnicos libres** | Filas com chamadas esperando há 30 s ou mais, com técnicos conectados à habilidade e **nenhum livre**. Mostra quantas chamadas esperam e quantos técnicos estão atendendo, em pausa ou sem a Voz. Normalmente diz "Ninguno". Veja [Filas sem técnico livre](#filas-sem-técnico-livre). |
| **En Listo con canal desconectado** | Técnico em Listo com algum canal do seu cadastro desligado (Voz, Correo de voz, Chat ou Correo electrónico) há mais de 15 segundos. Mostra há quanto tempo o canal está desligado. Canais que o técnico não tem cadastrados são ignorados. |
| **Listos y disponibles** | Técnicos em Listo, **sem nenhuma interação em andamento** (ligação, ACW, chat, e-mail, caso ou correio de voz) e **com todos os canais** do seu cadastro. Mostra desde quando estão livres e há quanto tempo, com quem está livre há mais tempo no topo. O total fica na pílula verde do cabeçalho. |
| **En pausa** | Técnicos em No listo, com o motivo, um emoji animado do tipo de pausa e o tempo na pausa. Se o Five9 reiniciar o contador sem o técnico trocar de motivo (por exemplo, numa ligação durante a pausa), o Vigía continua contando desde o início. Quem passa do [limite do tipo de pausa](#limite-de-tempo-por-tipo-de-pausa) fica em vermelho, com "⏱️ +N min". |
| **Pausas finalizadas hoy** | Cada pausa que terminou, com a duração e o que veio depois (outra pausa, Listo ou Desconectado). Passe o mouse para ver o horário de início e de fim. As que passaram do limite ficam em vermelho. |
| **Con habilidades inactivas** | Técnicos logados com habilidades desativadas. O Vigía avisa; para reativar, clique no técnico e use a [ficha](#ficha-do-técnico). |
| **Cambios hechos hoy desde el panel** | O que este coordenador mudou hoje pela ficha dos técnicos: canais conectados, habilidades ativadas e erros. Some quando não há nada. Com a [simulação da fase 2](#fase-2-simulação-de-religar-canais-opcional) no pacote, chama-se **"Cambios desde el panel y simulación (hoy)"** e traz os botões da simulação. |

**Por que "disponível" não é o mesmo que "Listo".** Atendendo um chat ou um e-mail, o técnico continua em Listo para o Five9. Por isso o Vigía olha também quantas interações cada técnico tem abertas: só conta como disponível quem não tem nenhuma. O rodapé resume: "50 técnicos conectados: 23 disponibles, 7 atendiendo, 20 en pausa".

**Nomes das pausas.** Alguns motivos estão cadastrados em inglês no Five9 (Meal, Break, Not Ready, Training, End Shift…). O painel os mostra em espanhol: Comida, Descanso, No listo, Formación, Fin de turno… Passe o mouse sobre a pausa para ver o nome original do Five9 (`en Five9: "Meal"`).

Avisos que aparecem sobre o painel:
- **"entró en pausa"** ou **"cambió de pausa"**, com o tempo da pausa anterior. Estes dois **tocam um som**.
- **"volvió a Listo"** ou **"se desconectó"**, com o tempo que ficou na pausa.
- **Canal desconectado** e **habilidad desactivada**.
- **⏱️ pausa acima do limite** ("lleva 11 min en WC (límite: 10 min)") e **📞 fila com chamadas esperando e nenhum técnico livre**, cada um com som próprio.
- Depois de um botão da ficha: **🔌 Canales conectados** ou **🧩 Habilidad activada**.
- Com acordos: **📼 nuevo buzón de voz**, **⏰ aos 8 minutos** e **🚨 aos 10 minutos** sem retorno, todos com som, e **✅ processado**.

## Acordos: chamadas e correios de voz
Alguns clientes pedem que os correios de voz sejam devolvidos em poucos minutos, e a coordenação precisa cruzar as chamadas recebidas com os tickets gerados. Para isso, o pacote pode trazer **acordos**: cada um junta as campanhas de um cliente pelo nome. A seção **"Acuerdo {nome}: llamadas y buzones de voz"** aparece então no topo do painel.

**Chamadas de entrada.** A linha **📞 Llamadas** soma as campanhas de entrada do acordo: **recebidas** ("Total de llamadas" do Five9), **gestionadas** (por técnicos ou pelas regras do IVR) e **abandonadas**. Passe o mouse para ver também as conectadas e as encerradas no IVR.
- O período é o mesmo do Five9: o filtro **Intervalo de tiempo** de quem está logado. Ao lado dos números aparece qual é (Hora, Día, Turno…).
- Para ver o **dia todo**: no Five9, botão **«Configurar filtros globales»** (ao lado de **«Nueva vista»**, no alto da tela) → **«Ajustar los filtros...»** → **Intervalo de tiempo: «Día»**. Enquanto não for «Día», o painel mostra essa dica. O Vigía não muda o filtro, porque ele vale para toda a tela do coordenador.

**Correios de voz.** Cada correio de voz do dia do acordo aparece numa linha, com o telefone, a fila, a hora em que chegou e o estado: En cola, Aceptado (um técnico pegou), Procesado ou Borrado.
- Os pendentes ficam no topo, do mais antigo para o mais novo, com o tempo de espera: 🟢 até 5 min, 🟡 até 8 min, 🔴 depois de 8 min e 🔴 piscando a partir de 10 min.
- Os processados mostram ✅, quem processou e em quanto tempo, quando o painel viu o processamento.
- **Fuera de la cola:** o correio de voz saiu da fila sem ser processado ali (foi passado a outra fila ou a um técnico).
- O resumo diz, por exemplo, "Buzones de voz hoy: 4 · 1 pendiente · 3 de 3 devueltos a tiempo".
- A pílula azul do cabeçalho conta os pendentes e some quando não há nenhum.
- Avisos, com som: **📼** quando chega um correio de voz novo (três tons subindo), **⏰** aos 8 minutos ("quedan 2 min") e **🚨** aos 10 minutos (quatro bipes). Os minutos podem mudar por acordo.

**📅 Días anteriores.** Os totais de cada dia ficam guardados no navegador por 90 dias, sem telefones: chamadas recebidas, gestionadas e abandonadas, correios de voz, quantos foram medidos e devolvidos a tempo, e o tempo médio até processar. A linha mostra o último dia; passe o mouse para ver os últimos 7. O 📊 Informe del día baixa todos. As chamadas só entram no histórico quando o filtro está em «Día», para não misturar períodos.

**Buscar as filas dos correios de voz.** Sem `colas` no pacote, o painel não sabe de antemão onde caem os correios de voz do acordo e mostra a linha 🔎 "Aún no se sabe en qué colas caen los buzones de voz del acuerdo. Pulsa aquí para buscarlas".
- Um clique lê as filas uma a uma (uns 140 pedidos, 1–2 min, só leitura) e guarda neste navegador as que têm correios de voz do acordo. Daí em diante, o painel mostra o dia completo.
- Também funciona pelo console: `__vigiaFive9.buscarColas()`.
- Para todo o time, o melhor é pôr a fila encontrada em `colas` no pacote. Passe o mouse sobre a linha dos correios de voz para ver o nome dela.

**Ver sem esperar um correio de voz:** no console (F12), `__vigiaFive9.demo('buzon')` mostra um correio de voz de demonstração (600 000 000). Ele fica vermelho em uns 20 segundos, com o aviso ⏰, e some em 2 minutos. Não muda nada no Five9.

**Como o Vigía encontra os correios de voz.** Cada fila do Five9 recebe correios de voz de dezenas de campanhas. Quando o contador de correios de voz pendentes de uma fila muda, o Vigía lê a lista dos últimos 100 dessa fila e fica só com os das campanhas do acordo. Para ler a lista, o Five9 exige criar uma "vista" de consulta, que o Vigía apaga em seguida. **Nenhum correio de voz é aceito, movido ou apagado.**

## Limite de tempo por tipo de pausa
| Pausa | Limite padrão |
|---|---|
| WC, Baño | 10 min |
| Pausa activa | 10 min |
| Descanso | 15 min |
| Comida | 60 min |

O tipo é reconhecido pelo nome em espanhol ou pelo nome original do Five9 (Meal = Comida, Break = Descanso), sem diferenciar maiúsculas nem acentos. Os outros motivos não têm limite. O pacote pode mudar ou acrescentar limites com `limitesPausa`; 0 tira o limite.

- Quem passa do limite fica em vermelho em "En pausa", com **⏱️ +N min** e o botão de filtro **⏱️ Sobre el límite**.
- O aviso **⏱️** sai uma vez por pausa, com um som de dois tons descendo. Se o técnico troca de pausa, a conta recomeça.
- Ao abrir o painel, quem já estava acima do limite fica em vermelho, sem aviso.
- Em "Pausas finalizadas hoy", as pausas que passaram do limite ficam marcadas, e o 📊 informe mostra quantos minutos passaram.

## Filas sem técnico livre
A cada ciclo, o Vigía cruza as filas do Five9 (chamadas na espera) com as habilidades ativas dos técnicos conectados. Uma fila entra na seção **"Llamadas en cola sin técnicos libres"** quando:
- tem chamadas esperando há **30 segundos** ou mais;
- tem técnicos conectados com essa habilidade ativa;
- **nenhum** desses técnicos está livre (em Listo com a Voz, sem interação).

A linha mostra quantas chamadas esperam e como estão os técnicos (atendendo, em pausa, sem a Voz). O aviso **📞**, com três bipes, sai uma vez por episódio. Filas sem nenhum técnico conectado não entram: é outra situação (fora de horário, por exemplo).

## 📊 Informe del día (Excel)
O link **"📊 Informe del día (Excel)"** no rodapé abre um resumo do dia: pausas por tipo, pausas acima do limite, acordos e filas. Os botões baixam arquivos `.csv` que abrem direto no Excel, com separador `;`, vírgula decimal e acentos corretos:

| Arquivo | Conteúdo |
|---|---|
| `vigia-pausas-{data}.csv` | Cada pausa do dia vista pelo painel: técnico, tipo, data, início, fim, duração, minutos, limite, minutos acima do limite e o que veio depois |
| `vigia-buzones-{data}.csv` | Cada correio de voz do dia dos acordos: acordo, data, chegada, **telefone parcial** (3 primeiros e 2 últimos dígitos), fila, estado, quem processou, quando, minutos até processar, se foi a tempo |
| `vigia-dias-{data}.csv` | Os totais de cada dia guardado, por acordo |
| `vigia-cambios-{data}.csv` | Cada mudança do dia feita pela ficha (canais conectados, habilidades ativadas, erros) e, com a fase 2, as simulações |

- Os arquivos levam nomes de técnicos: são relatórios internos.
- O informe só tem o que **este** painel viu. Se a tela foi aberta no meio da manhã, as pausas anteriores não estão.
- Pelo console, `__vigiaFive9.informe('pausas')` devolve as mesmas linhas, sem baixar.

## Ficha do técnico
Clique num técnico em **qualquer seção** do painel ou num resultado da **🔎 busca**. A ficha cobre o painel e mostra:
- o estado atual, com o emoji, e **desde que horas**;
- os **canais** do cadastro dele: ✅ conectado, ❌ desconectado;
- **todas as habilidades**, com a prioridade (P1, P2…): primeiro as inativas, depois as ativas.

E traz os botões:

| Botão | O que faz no Five9 |
|---|---|
| **🔌 Conectar …** (os canais que faltam) | A mesma troca do menu "Cambiar de estado": envia os canais que o técnico já tem mais os que faltam, só entre os do cadastro dele. Só aparece com o técnico em **Listo** e fora de ligação. Em pausa, a ficha explica que o Vigía não muda os canais, para não tirá-lo da pausa. |
| **Activar** (ao lado de cada habilidade inativa) | Ativa essa habilidade, como "Ver/Editar habilidades". As outras não mudam. |
| **🧩 Activar todas las inactivas (N)** | Com duas ou mais inativas. Pede confirmação (**"✔ Sí, activar todas"**) e ativa todas de uma vez. |
| **👁️ Marcar como visto** | Só no painel: apaga a linha do técnico na seção de onde ele foi aberto. Vale só para quem clicou. |
| **Cerrar** / **✕** / clique fora da ficha | Fecha a ficha. |

- As mudanças saem com o **usuário do próprio coordenador**: se o Five9 não permitir, a ficha mostra o erro ("⚠️ No se pudo…").
- Antes de enviar, o Vigía confere de novo o estado do técnico.
- **Nunca desativa habilidades nem muda pausas.**
- Cada mudança, com a hora e o resultado, fica na seção **"Cambios hechos hoy desde el panel"** e no arquivo `vigia-cambios` do informe.
- Para treinar sem mexer em ninguém: `__vigiaFive9.demo('ficha')` no console abre a ficha de um técnico de demonstração, cujos botões não enviam nada.

## Fase 2: simulação de religar canais (opcional)
Só existe quando o pacote tem `"religarCanales": true`. A seção de mudanças passa a se chamar **"Cambios desde el panel y simulación (hoy)"** e ganha dois botões, que cada coordenador escolhe no seu navegador:
- **⏹ Apagado** (padrão): nada.
- **🧪 Simulación:** registra a quem o Vigía religaria os canais e quais, **sem enviar nada ao Five9**. Cada queda é registrada uma vez e não se repete ao recarregar a página nos 30 min seguintes.

O **modo automático foi retirado na 0.10.0**: hoje o Vigía nunca religa canais sozinho. Para religar, o coordenador usa a ficha.

## Animações
Cada tipo de pausa tem o seu emoji, que fica se mexendo na linha do técnico. Quando alguém entra ou troca de pausa, aparece uma animação grande por cerca de 2 segundos, com o nome do técnico e uma frase:

| Pausa | Animação | Frase |
|---|---|---|
| WC | 💩 pulando, com 💨 e 🧻 voando e um som de "plop" | ¡Al baño! |
| Comida / Meal | 🍔 com 🍟 e 🥤 | ¡A comer! |
| Break / Descanso | ☕ com 🍪 | Un cafecito |
| Pausa activa | 🧘 | Pausa activa |
| Reunión | 👥 | De reunión |
| Cita Programada | 📅 | Cita programada |
| Gestión de Evidencias | 🔍 | Buscando evidencias |
| Supervisión | 🕵️ | En supervisión |
| Sistemas | 💻 | Problemas de sistemas |
| Revisión de tickets | 🎫 | Revisando tickets |
| Gestión de Buzones | 📬 | Gestionando buzones |
| Training / Formación | 🎓 | En formación |
| Interacciones Completas | ✅ | Interacciones completas |
| Outras | ⏸️ | nome da pausa |

A volta para Listo ganha 🎉 **"¡De vuelta!"**, sem som. Canal desconectado mostra 🔌.

## Como usar
- **🔎 Buscar técnico o habilidad:** a caixa fica fixa no topo do painel. Não diferencia maiúsculas nem acentos.
  - **Por nome** (usuário ou nome completo): mostra o técnico, o estado atual com o tempo e **todas as habilidades dele**. As inativas aparecem riscadas; P1, P2… é a prioridade.
  - **Por habilidade** (parte do nome da fila, por exemplo "castellano"): mostra os técnicos que têm essa habilidade, com ela destacada em amarelo e riscada onde está inativa. Clique em **"+N habilidades más"** para ver as outras habilidades do técnico.
  - Mostra até 25 técnicos; se houver mais, escreva mais letras. **Esc** ou **✕** apaga a busca.
  - O estado vem com um emoji: 🟢 disponível, 💬 atendendo chat ou e-mail, 📞 em ligação, 📝 trabalho posterior à ligação (ACW), 🔌 sem algum canal, o emoji da pausa, ou ⚫ desconectado.
- **Habilidades de qualquer técnico:** passe o mouse sobre o **nome** em qualquer seção. Aparecem as habilidades ativas e inativas, com a prioridade.
- **— / ▢ (minimizar / restaurar):** deixa só a barra do título, com os totais. Clicar no título faz o mesmo.
  - Na **janela própria**, a janela também encolhe até ficar só a barra. Ao restaurar, volta ao tamanho de antes.
  - Minimizado, não aparece a animação grande: o técnico e o emoji **piscam na barra**, no lugar do título, por alguns segundos.
- Clique no nome de uma seção para recolhê-la. O total continua visível ao lado do nome.
- **Filtrar "En pausa" por tipo de pausa:** com a seção aberta, aparece uma fileira de botões com cada pausa e quantos técnicos estão nela (Todas · 20 | 🔍 Gestión de Evidencias · 6 | 🍔 Comida · 5…). Clique numa pausa para ver só ela; clique de novo, ou em **Todas**, para tirar o filtro.
- **Filtrar "Con habilidades inactivas" por habilidade:** escolha a habilidade na lista **Filtrar:**. Cada uma mostra quantos técnicos a têm inativa. Aparecem só esses técnicos; o **✕** tira o filtro.
- Com filtro ativo, o total da seção mostra, por exemplo, **"6 de 20"**. Os totais do cabeçalho, os avisos e os sons continuam valendo para **todos** os técnicos, com ou sem filtro.
- O filtro fica guardado. Se ninguém estiver na pausa escolhida, o botão dela continua visível com **0** e a lista diz "Ningún técnico con este filtro ahora".
- Os filtros só aparecem quando há pelo menos dois grupos diferentes.
- **Clique num técnico** (em qualquer seção ou na busca) para abrir a [ficha](#ficha-do-técnico). Na ficha, **👁️ Marcar como visto** apaga a linha dele na seção. A marcação vale só para quem clicou.
- **✨ / 💤:** liga ou desliga as animações. Desligadas, os emojis ficam parados e a animação grande não aparece; os avisos e o som continuam.
- **🔔 / 🔕:** liga ou desliga o som. O navegador só toca som depois do primeiro clique na página do Five9.
- **⧉:** abre o painel numa janela própria.
  - No **Edge, Chrome, Opera e Brave**, é uma **janela flutuante que fica sobre todas as janelas**, inclusive outros programas.
  - No **Firefox**, é uma **janela separada comum**, que **não** fica por cima. O Firefox não tem janela flutuante para páginas.
  - Você pode mover e redimensionar a janela, e o tamanho fica guardado.
  - **↩** volta o painel para a página. Fechar a janela tem o mesmo efeito.
- **Se a página do Five9 recarregar**, a janela própria fecha. O painel volta no canto da página com o aviso **"Reabrir ventana"** e o botão ⧉ piscando em azul; um clique reabre. O navegador não deixa reabrir sozinho, sem um clique.
- **📝 Relatar uma falha ou sugerir uma melhoria:** veja a seção abaixo.

## Relatar falhas e sugerir melhorias (📝)
O botão **📝** do cabeçalho, ou o link do rodapé **"¿Algo falla o tienes una idea? Envíanos un comentario"**, abre o quadro **"Enviar un fallo o una sugerencia"**:
1. Escolha **🐞 Algo falla** ou **💡 Tengo una idea** e escreva o texto (pelo menos 3 letras).
2. **✉️ Enviar por correo** abre o programa de e-mail do coordenador (Outlook, por exemplo) com destinatário, assunto e texto prontos. **Nada é enviado sem ele clicar em Enviar** no próprio e-mail.
   - O assunto fica "[Vigía Five9] Fallo: (início do texto)" ou "[Vigía Five9] Sugerencia: …".
   - O texto também é copiado. Se o e-mail não abrir, basta colar com Ctrl+V num e-mail novo.
   - Se o texto for longo demais para abrir direto no e-mail, o e-mail abre com o aviso "pégalo aquí con Ctrl+V", e o texto completo fica copiado.
3. **Copiar texto** copia o relato completo, com "Para:" e "Asunto:", para colar num e-mail ou numa mensagem do Teams.

**Dados técnicos.** Com a caixa marcada (o padrão), o relato leva a versão do Vigía, o navegador, o modo e o tamanho do painel, som, animações, se há filtro, os totais do Five9 (conectados, disponíveis, em pausa…), os totais dos acordos e os últimos erros do Vigía. **Nenhum nome de técnico nem telefone.** O quadro mostra esses dados antes do envio, e o coordenador pode desmarcar a caixa.

O texto escrito fica guardado ao fechar o quadro (Cerrar ou Esc) e é apagado depois de enviado ou copiado.

**Quem recebe os relatos** é definido no pacote distribuído ao time (`config.js`, gerado por `ferramentas/empacotar.ps1` a partir de `config.local.json`). No GitHub o `config.js` fica vazio: instalado direto da pasta `extensao`, o e-mail abre sem destinatário e o coordenador escreve o endereço.

As escolhas (minimizado, som, animações, seções recolhidas, filtros, tamanho da janela, simulação da fase 2) ficam guardadas neste navegador. O histórico de pausas também fica neste computador, para este coordenador, durante o dia. Ele só registra pausas que terminaram enquanto a tela de supervisão estava aberta. Também ficam aqui as filas conhecidas dos acordos, os totais por dia dos acordos (90 dias, sem telefones) e a lista do dia das mudanças feitas pela ficha (e das simulações da fase 2).

**Ver a animação sem esperar um técnico:** abra o console do navegador (F12) na tela do Five9 e digite `__vigiaFive9.demo('WC')`. Funciona com o nome de qualquer pausa, por exemplo `demo('Comida')`, e com `demo('Listo')`. Também há `demo('limite')` (pausa acima do limite), `demo('cola')` (fila sem técnico livre), `demo('buzon')` e `demo('religar')` (só o aviso, sem enviar nada). Aparece como "tecnico.demo · … (demostración)" e não muda nada no Five9.

## Instalação

### Distribuir ao time
Para entregar aos coordenadores, gere o pacote em vez de copiar a pasta `extensao`:
1. Na raiz do projeto, crie `config.local.json` com o e-mail que vai receber os relatos do 📝 e, se quiser, os acordos. Esse arquivo não vai para o GitHub.
   ```json
   {
     "feedbackEmail": "pessoa@empresa.com",
     "acuerdos": [
       { "nombre": "Cliente", "campanas": "TEXTO_DAS_CAMPANHAS", "colas": "TEXTO_DA_FILA", "avisoMin": 8, "limiteMin": 10 }
     ],
     "limitesPausa": { "Reunión": 60 },
     "religarCanales": false
   }
   ```
   Campos de cada acordo:
   - `nombre`: como o acordo aparece no painel.
   - `campanas`: texto contido no nome das campanhas do cliente no Five9, sem diferenciar maiúsculas nem acentos. Pode ser uma lista: `["TEXTO1", "TEXTO2"]`.
   - `avisoMin` e `limiteMin` (opcionais, padrão 8 e 10): minutos do aviso ⏰ e do aviso 🚨.
   - `colas` (opcional): texto do nome das filas onde caem os correios de voz do cliente. Sem ele, o painel mostra os correios de voz que chegarem **depois** de ser aberto, até o coordenador usar a busca de filas. Com ele, mostra também os do dia que já foram processados antes.

   Outros campos (opcionais):
   - `limitesPausa`: minutos por tipo de pausa, além dos padrões (WC e Baño 10, Pausa activa 10, Descanso 15, Comida 60). O nome é comparado sem maiúsculas nem acentos; 0 tira o limite.
   - `religarCanales`: `true` inclui no painel a simulação da fase 2, que só registra e não envia nada (cada coordenador ainda precisa ligá-la). Padrão `false`. A ficha do técnico existe com ou sem essa opção.
2. Rode `ferramentas\empacotar.ps1`. Ele gera `dist\vigia-five9\` (sempre a mesma pasta) e `dist\vigia-five9-{versão}.zip`, com o `config.js` preenchido e o guia em espanhol `LEEME.md`. No fim, mostra os acordos, os limites extras e se a simulação da fase 2 está incluída.
3. Envie o `.zip` ao time. O `LEEME.md` dentro dele explica a instalação em espanhol.

A pasta `dist\` também fica fora do GitHub, porque o `config.js` dela leva o e-mail e o nome dos clientes.

### Edge ou Chrome
1. Copie a pasta `extensao`, ou descompacte o `.zip` do pacote, numa pasta fixa do computador do coordenador. O navegador carrega a extensão dessa pasta: ela não pode ser apagada nem movida depois.
2. Abra `edge://extensions` no Edge ou `chrome://extensions` no Chrome.
3. Ative o **Modo de desenvolvedor**.
4. Clique em **Carregar sem pacote** e escolha a pasta que contém o `manifest.json` (`extensao` ou `vigia-five9`).
5. Abra ou recarregue a tela de supervisão do Five9. O painel aparece em alguns segundos.

Para atualizar para uma versão nova, substitua os arquivos da pasta e clique em **Recarregar** (↻) na extensão, em `edge://extensions`. Depois recarregue a tela do Five9. Como a pasta do pacote tem sempre o mesmo nome (`vigia-five9`), não é preciso remover e carregar de novo. Quem carregou uma pasta antiga com a versão no nome (até a 0.8.0) precisa trocar uma vez.

Se a política da empresa bloquear o modo de desenvolvedor, ou para instalar e atualizar em todos os computadores de uma vez, a TI pode distribuir a extensão por política do navegador: veja [docs/distribuicao-ti.md](../docs/distribuicao-ti.md).

### Firefox (versão 128 ou mais recente)
- **Para testar:** abra `about:debugging#/runtime/this-firefox`, clique em **Carregar extensão temporária…** e escolha o arquivo `manifest.json` da pasta `extensao`. A extensão some quando o Firefox é fechado.
- **Para uso permanente:** a extensão precisa ser assinada pela Mozilla (envio "não listado" em addons.mozilla.org) ou instalada pela TI por política do Firefox.
- Se o painel não aparecer, abra `about:addons`, entre em Vigía Five9, aba **Permissões**, e permita o acesso ao site five9.com.

## Limitações
- Funciona só com a tela de supervisão aberta. Pode estar em segundo plano.
- A janela sobre todas as janelas existe só no Edge, Chrome, Opera e Brave. Para ter isso em qualquer navegador seria preciso um pequeno programa para Windows.
- **Tempo livre logo depois de abrir o painel:** se um técnico terminou um chat antes de o painel abrir, o tempo livre dele pode aparecer maior na primeira vez, porque o Five9 não registra o fim do chat. Daí em diante o Vigía acompanha e o tempo é exato.
- **Acordos:**
  - As chamadas são o total das campanhas do acordo. O Five9 não informa as chamadas de cada campanha por técnico, nem a lista de chamadas uma a uma.
  - Sem `colas` e antes da busca de filas, um correio de voz que chegou e foi processado antes de abrir o painel não aparece. A linha vazia diz "ninguno desde las HH:MM".
  - O histórico por dia e as filas aprendidas ficam no navegador de cada coordenador. Trocar de computador ou limpar os dados do navegador começa do zero.
  - "Devueltos a tiempo" conta só os correios de voz que o painel viu pendentes e depois processados. O Five9 não informa a hora em que um correio de voz foi processado.
  - O "hoje" segue o fuso do Five9 (Madri). As horas na tela seguem o relógio do computador.
  - O Vigía lê os 100 correios de voz mais recentes de cada fila. Numa fila com muito movimento, isso cobre alguns dias, o que basta para o dia de hoje.
- Os emojis dependem das fontes do sistema. No Windows 10 e 11 aparecem coloridos; em sistemas antigos podem aparecer em preto e branco.
- Se o Windows estiver com "Mostrar animações" desligado, os emojis das linhas ficam parados.
- Depende da versão atual da tela do Five9 (v13.0.592). Uma atualização da Five9 pode exigir ajustes.
