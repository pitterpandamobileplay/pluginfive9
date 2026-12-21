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
- [x] Acordos: `colas` no pacote e busca das filas dos correios de voz pelo painel (0.9.0)
- [x] Limite de tempo por tipo de pausa, com aviso (0.9.0)
- [x] Filas com chamadas esperando e nenhum técnico livre (0.9.0)
- [x] Informe del día em CSV para o Excel, com telefones parciais, e histórico por dia dos acordos (0.9.0)
- [x] Pacote sempre na mesma pasta, para atualizar só substituindo os arquivos (0.9.0)
- [ ] **Executar o [plano de testes](fase1-plano-de-testes.md) com os coordenadores**
- [ ] Confirmar com a supervisão os limites de cada tipo de pausa (hoje: WC e Baño 10, Pausa activa 10, Descanso 15, Comida 60)
- [ ] Definir a forma de distribuição definitiva: modo desenvolvedor (usado até agora), política da TI ou loja privada. Opções em [distribuicao-ti.md](distribuicao-ti.md)

## Fase 2: religar canais automaticamente (implementada na 0.9.0, opcional, em teste)
**Objetivo:** quando um técnico estiver em Listo com algum canal do seu cadastro desligado, religar os canais sozinho, como o coordenador faz hoje pelo menu "Cambiar de estado".

**Como:** `PUT …/supervisors/{supervisorId}/agents/{agentId}/presence` com `{"readyChannels": [...]}`, o mesmo pedido que a tela envia quando o coordenador muda o estado à mão. Detalhes em [investigacao-tecnica.md](investigacao-tecnica.md#32-religar-canais-cambiar-de-estado-para-a-fase-2).

**Dupla permissão:**
1. O pacote precisa ter `"religarCanales": true`. Sem isso, a seção nem aparece.
2. Cada coordenador escolhe no painel: ⏹ Apagado (padrão), 🧪 Simulación (só registra) ou 🔁 Automático (com confirmação).

**Regras de segurança (implementadas):**
- Religar **só** quem está em Listo e ainda sem algum canal **depois** da tolerância de 15 s.
- Esperar um tempo aleatório de até 20 s. Com vários coordenadores em Automático, normalmente só um age.
- Conferir o estado de novo **imediatamente antes** de enviar. **Nunca** mexer em quem está em pausa ou desconectado; em ligação ou ACW, esperar terminar.
- Enviar só canais de `availableChannels`, mantendo os que o técnico já tinha.
- No máximo 3 tentativas em 30 min por técnico, com 2 min entre elas; depois, só avisar (✋).
- Registrar cada ação no navegador de quem agiu: quem, quais canais, quando e o resultado. O registro vai no informe do dia.

**Próximos passos:**
- [ ] Alguns dias em **Simulación** com um coordenador, comparando com o que ele faria à mão
- [ ] Teste controlado do **Automático** com um técnico combinado
- [ ] Decidir quem usa o Automático: um coordenador por turno (recomendado) ou todos
- [ ] Técnicos só de Chat: o cadastro está correto?
- [ ] Quais navegadores os coordenadores usam? Isso define se é preciso um programa para Windows para ter a janela sobre todas as janelas também no Firefox.

## Fora do escopo (por decisão)
- **Alterar habilidades dos técnicos.** A supervisão mantém esse controle, e o Vigía só avisa.
- **Mudar o filtro "Intervalo de tiempo" do Five9.** Ele vale para toda a tela do coordenador; o Vigía só mostra o caminho.
