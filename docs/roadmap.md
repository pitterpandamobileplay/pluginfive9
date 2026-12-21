# Roadmap

## Fase 1: vigiar e avisar (concluída, em teste)
Painel, avisos e som na tela de cada coordenador. **Não altera nada no Five9.**
- [x] Técnicos em Listo com canal desligado
- [x] Pausas: entrada, troca e volta, com som
- [x] Histórico de pausas do dia com a duração de cada pausa
- [x] Técnicos com habilidades inativas (só aviso)
- [x] Janela própria: flutuante sobre todas as janelas no Edge, Chrome, Opera e Brave; janela comum no Firefox
- [x] "Reabrir ventana" depois de recarregar a página
- [x] Minimizar, interface toda em espanhol e animações por tipo de pausa (0.4.0)
- [x] Filtros por tipo de pausa e por habilidade (0.5.0)
- [x] Técnicos disponíveis (Listo, sem interação e com todos os canais), busca de técnico ou habilidade e habilidades de cada técnico (0.6.0)
- [x] Botão 📝 para os coordenadores relatarem falhas e sugerirem melhorias por e-mail, e pacote `.zip` com guia em espanhol (0.7.0)
- [x] Acordos: chamadas de entrada do dia e correios de voz das campanhas de um cliente, com avisos aos 8 e aos 10 minutos para o retorno (0.8.0)
- [ ] Acordos: configurar `colas` com as filas onde caem os correios de voz de cada cliente
- [ ] **Executar o [plano de testes](fase1-plano-de-testes.md) com os coordenadores**
- [ ] Definir a forma de distribuição definitiva: modo desenvolvedor (usado no primeiro modelo, 0.7.0), política da TI ou loja privada

## Fase 2: religar canais automaticamente (planejada)
**Objetivo:** quando um técnico estiver em Listo com algum canal do seu cadastro desligado, religar os canais sozinho, como o coordenador faz hoje pelo menu "Cambiar de estado".

**Como (já validado na investigação):** `PUT …/supervisors/{supervisorId}/agents/{agentId}/presence` com `{"readyChannels": <availableChannels do técnico>}`, ou a função da própria página `S.Agent(id).setPresence(...)`. Detalhes em [investigacao-tecnica.md](investigacao-tecnica.md#32-religar-canais-cambiar-de-estado-para-a-fase-2).

**Regras de segurança propostas:**
- Religar **só** se o técnico estiver Listo e ainda faltar um canal **depois** da tolerância.
- Conferir o estado de novo **imediatamente antes** de enviar. **Nunca** mexer em quem está em pausa.
- Enviar só canais de `availableChannels`.
- Registrar cada religação: quem, quais canais, quando e por qual coordenador.

**Coordenação entre coordenadores:** cada coordenador terá o Vigía aberto, então várias cópias vão ver o mesmo técnico. A proposta é que todas possam religar, cada uma esperando um tempo aleatório e conferindo de novo antes de agir. O comando é idempotente: repeti-lo deixa o mesmo resultado.

**Decisões pendentes:**
- [ ] Todas as cópias religam, ou só um coordenador designado?
- [ ] Destacar pausas acima de um tempo limite? Quais são os limites por motivo?
- [ ] Técnicos só de Chat: o cadastro está correto?
- [ ] Quais navegadores os coordenadores usam? Isso define se é preciso um programa para Windows para ter a janela sobre todas as janelas também no Firefox.

## Fora do escopo (por decisão)
- **Alterar habilidades dos técnicos.** A supervisão mantém esse controle, e o Vigía só avisa.
