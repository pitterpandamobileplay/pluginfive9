# Roadmap

## Fase 1: vigiar e avisar (concluída, em teste)
Painel, avisos e som na tela de cada coordenador. **Sozinho, não altera nada no Five9.**
- [x] Técnicos em Listo com canal desligado
- [x] Pausas: entrada, troca e volta, com som
- [x] Histórico de pausas do dia com a duração de cada pausa
- [x] Técnicos com habilidades inativas (aviso; desde a 0.10.0, ativação pela ficha)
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

## Ficha do técnico: mudanças com um clique do coordenador (0.10.0, em teste)
**Pedido da coordenação:** pelo próprio painel, conectar os canais e ativar as habilidades de um técnico, sem ir aos menus do Five9.

- [x] Clique num técnico (qualquer seção ou busca) abre a ficha: estado, canais e habilidades
- [x] **🔌 Conectar** os canais que faltam: `PUT …/presence`, como "Cambiar de estado". Só em Listo e fora de ligação; **nunca em pausa**
- [x] **Activar** uma habilidade, ou **Activar todas** com confirmação: `PUT …/active_skills`, como "Ver/Editar habilidades". **Nunca desativa**
- [x] Registro do dia ("Cambios hechos hoy desde el panel") e CSV `vigia-cambios` no informe
- [ ] **Teste real com um técnico combinado** (canais e habilidades), com o usuário de um coordenador
- [ ] Confirmar que todos os coordenadores têm no Five9 a permissão de ativar habilidades e mudar o estado dos técnicos

Detalhes dos pedidos em [investigacao-tecnica.md](investigacao-tecnica.md#32-religar-canais-cambiar-de-estado).

## Fase 2: religar canais sozinho (só simulação)
**Objetivo original:** quando um técnico estiver em Listo com algum canal do seu cadastro desligado, religar os canais sozinho.

- O modo **Automático** foi implementado na 0.9.0 e **retirado na 0.10.0**, a pedido da coordenação. A mudança agora é feita pelo coordenador, na ficha.
- Ficou a **🧪 Simulación** (com `"religarCanales": true` no pacote): registra a quem o Vigía religaria, sem enviar nada. Serve para medir quantas vezes isso acontece por dia.
- Se o automático voltar um dia, as regras da 0.9.0 continuam valendo: só depois dos 15 s de tolerância, conferir o estado antes de enviar, nunca em pausa, só canais de `availableChannels`, limite de tentativas e registro de cada ação.

**Próximos passos:**
- [ ] Técnicos só de Chat: o cadastro está correto?
- [ ] Quais navegadores os coordenadores usam? Isso define se é preciso um programa para Windows para ter a janela sobre todas as janelas também no Firefox.

## Fora do escopo (por decisão)
- **Alterar habilidades ou canais sozinho.** O Vigía só muda algo quando o coordenador aperta um botão na ficha, e **nunca desativa habilidades nem tira alguém de pausa**.
- **Mudar o filtro "Intervalo de tiempo" do Five9.** Ele vale para toda a tela do coordenador; o Vigía só mostra o caminho.
