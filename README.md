# Vigía Five9

Extensão de navegador que ajuda a coordenação de um contact center a acompanhar os técnicos na tela de supervisão do **Five9** (Supervisor de Escritorio Plus). Ela vigia, em tempo real, quem está em Listo com canais desligados, quem entrou em pausa e por quanto tempo (com limite por tipo de pausa), quem tem habilidades (filas) desativadas e as filas com chamadas esperando sem técnico livre.

> Projeto independente, **sem vínculo com a Five9**. Ele usa as interfaces internas da própria tela de supervisão, que podem mudar em atualizações da Five9. Veja [Riscos](docs/investigacao-tecnica.md#6-riscos).

---

## O problema
- Os técnicos podem tirar canais (Voz, Correo de voz, Texto) do seu estado **Listo**. O Five9 não permite bloquear isso, porque eles precisam da mesma liberdade para as pausas permitidas (WC, Comida, Cita Programada…).
- Hoje o coordenador procura esses casos na tabela e religa os canais um a um pelo menu **"Cambiar de estado"**. É manual, lento e fácil de deixar passar.
- As pausas precisam ser acompanhadas pela supervisão, que decide se cada uma procede.
- A API do Five9 não está aberta para consultas externas. **A solução precisa funcionar dentro da própria tela de supervisão.**

## A solução
Uma extensão que roda dentro da tela de supervisão, **na sessão de cada coordenador**. Cada um entra com o seu próprio usuário e senha do Five9. A extensão lê os dados que a tela já recebe em tempo real e mostra um painel de avisos.

| Fase | O que faz | Situação |
|---|---|---|
| **1. Vigiar e avisar** | Painel, avisos, som e informe do dia. **Sozinho, não altera nada no Five9** | ✅ pronta, **em teste** |
| **Ficha do técnico** | O coordenador clica num técnico e, se quiser, conecta os canais que faltam ou ativa habilidades inativas, com um botão | ✅ 0.10.0, **em teste** |
| **2. Religar canais sozinho** | Só a simulação (registra a quem religaria). O modo automático foi retirado | 🧪 opcional, desligada por padrão ([roadmap](docs/roadmap.md)) |

## Fase 1: o que o painel mostra
A interface do painel é **toda em espanhol**, como o Five9. Entre parênteses, o nome de cada seção na tela.
- 🔴 **Em Listo com canal desligado** ("En Listo con canal desconectado"): técnico em Listo com algum canal do seu cadastro desligado há mais de 15 s, com há quanto tempo está assim.
- 🟢 **Disponíveis** ("Listos y disponibles"): técnicos em Listo, **sem nenhuma interação** (nem chat, e-mail ou ligação) e com todos os canais, com há quanto tempo estão livres. O total fica numa pílula verde no cabeçalho.
- 🟡 **Em pausa** ("En pausa"): motivo e tempo na pausa, com um emoji animado por tipo de pausa (💩 WC, 🍔 Comida, ☕ Break, 📅 Cita…). Toca um **som** quando alguém entra em pausa ou troca de pausa.
  - **Limite por tipo de pausa** (padrões: WC e Baño 10 min, Descanso 15, Pausa activa 10, Comida 60; configuráveis no pacote): quem passa fica em vermelho com "⏱️ +N min", e sai um aviso ⏱️ com som.
- 📞 **Filas sem técnico livre** ("Llamadas en cola sin técnicos libres"): fila com chamadas esperando há 30 s e nenhum dos técnicos conectados à habilidade livre, com quantos estão atendendo, em pausa ou sem a Voz.
- ⚪ **Pausas encerradas hoje** ("Pausas finalizadas hoy"): histórico com a **duração de cada pausa** e o que veio depois (outra pausa, Listo ou Desconectado).
- 🟣 **Com habilidades inativas** ("Con habilidades inactivas"): técnicos logados com filas desativadas.
- **Animações:** ao entrar ou trocar de pausa, aparece uma animação grande com o técnico e uma frase. O WC tem 💩 pulando com "¡Al baño!" e som de "plop"; a volta para Listo tem 🎉 "¡De vuelta!". O botão ✨ desliga as animações.
- **Minimizar (—):** fica só a barra com os totais; os avisos novos piscam nela.
- **🔎 Busca:** por nome do técnico (mostra o estado e todas as habilidades, com prioridade e as inativas riscadas) ou por habilidade (mostra quem a tem). Passar o mouse sobre um nome também mostra as habilidades.
- **Filtros:** "En pausa" filtra por tipo de pausa (botões com o total de cada uma) e "Con habilidades inactivas" filtra por habilidade (lista suspensa). Os avisos continuam valendo para todos os técnicos.
- **Janela própria (⧉):** no Edge, Chrome, Opera e Brave, o painel pode ficar numa **janela flutuante sobre todas as janelas**. No Firefox, abre uma janela separada comum. Minimizada, a janela encolhe até a barra.
- **📝 Falhas e sugestões:** o coordenador escreve o que aconteceu ou a ideia, e o Vigía abre o e-mail dele com o relato pronto, mais os dados técnicos (versão, navegador, totais), sem nomes de técnicos.
- 📼 **Acordos** ("Acuerdo …: llamadas y buzones de voz"), opcional, configurado no pacote:
  - chamadas de entrada recebidas, gestionadas e abandonadas das campanhas de um cliente, para cruzar com os tickets;
  - os correios de voz do dia desse cliente, com o tempo de espera de cada um e avisos aos 8 e aos 10 minutos, para devolver a ligação a tempo;
  - histórico por dia (90 dias, sem telefones) e busca das filas onde caem os correios de voz.
- 📊 **Informe del día (Excel):** resumo e arquivos CSV das pausas, dos correios de voz (telefone parcial), dos acordos por dia e das mudanças feitas pela ficha do técnico.
- 🪪 **Ficha do técnico:** clique num técnico em qualquer lista ou na busca. A ficha mostra o estado, os canais (✅/❌) e todas as habilidades, com botões para **conectar os canais que faltam** (só em Listo, nunca em pausa) e **ativar habilidades inativas**, uma a uma ou todas, com confirmação. Cada mudança fica em "Cambios hechos hoy desde el panel" e no informe do dia.
- 🧪 **Simulação da fase 2 (opcional):** com `religarCanales: true` no pacote, o coordenador pode ligar a Simulación, que registra a quem o Vigía religaria os canais, sem enviar nada.

Detalhes de uso: [extensao/LEIAME.md](extensao/LEIAME.md).

## Compatibilidade
| Navegador | Painel, avisos e som | Janela sobre todas as janelas |
|---|---|---|
| Microsoft Edge, Google Chrome | ✅ | ✅ |
| Opera, Brave | ✅ | ✅ |
| Firefox 128+ | ✅ | ❌ (janela separada comum) |

## Segurança e privacidade
- **Sem credenciais:** a extensão **não pede, não vê e não guarda** usuário nem senha. Ela usa a sessão de quem fez o login.
- **Sozinho, só lê:** as chamadas de rede próprias leem os nomes dos motivos de pausa e, com acordos configurados, as campanhas, as filas e as listas de correios de voz. Para ler uma lista de correios de voz, o Five9 exige criar uma "vista" de consulta, que o Vigía apaga logo depois. Nenhum correio de voz é alterado.
- **Mudanças só pelo clique do coordenador:** o Vigía só muda algo no Five9 quando o coordenador aperta um botão na ficha de um técnico: conectar canais (como "Cambiar de estado") ou ativar habilidades (como "Ver/Editar habilidades"). Usa o usuário do próprio coordenador, com as permissões dele no Five9. Nunca desativa habilidades nem tira alguém de pausa, e cada mudança fica registrada no dia.
- **Nada sai do navegador:** preferências e histórico do dia ficam no `localStorage` do próprio navegador, e nada é enviado para servidores de terceiros. Os relatos do 📝 saem pelo e-mail do próprio coordenador, só quando ele clica em Enviar.
- **Telefones só na tela:** os números dos correios de voz aparecem no painel, como no próprio Five9, mas não são guardados, não vão no relato do 📝 e saem **parciais** no informe do dia (3 primeiros e 2 últimos dígitos).
- **Repositório sem dados da operação:** nenhum nome de técnico, cliente, fila, ID, usuário ou senha está versionado. O `.gitignore` bloqueia arquivos de acesso locais, as saídas das ferramentas de investigação, o `config.local.json` e os pacotes de `dist/`, que levam o e-mail de quem recebe os relatos e os acordos.

## Estrutura do repositório
```
.
├── README.md                    este arquivo
├── CHANGELOG.md                 histórico de versões da extensão
├── extensao/                    a extensão (Manifest V3)
│   ├── manifest.json
│   ├── config.js                configuração do pacote (vazia aqui; preenchida por empacotar.ps1)
│   ├── vigia.js                 todo o código: leitura, regras, acordos, painel, som, animações, janela própria, feedback, informe, ficha do técnico
│   ├── LEIAME.md                instalação, uso e distribuição, em português
│   └── LEEME.md                 guia em espanhol para supervisão e coordenação (vai no pacote)
├── docs/
│   ├── investigacao-tecnica.md  como a tela do Five9 funciona por dentro (dados, eventos, chamadas)
│   ├── arquitetura.md           como o Vigía funciona: ciclo, regras, interface, armazenamento
│   ├── fase1-plano-de-testes.md checklist de testes da fase 1
│   ├── roadmap.md               fases, decisões tomadas e pendentes
│   └── distribuicao-ti.md       como a TI pode instalar e atualizar a extensão em todos os computadores
└── ferramentas/                 scripts PowerShell para investigar e testar com um Edge de depuração
    └── README.md
```

## Início rápido
**Instalar (Edge ou Chrome):**
1. Abra `edge://extensions` ou `chrome://extensions`.
2. Ative o **Modo de desenvolvedor**.
3. Clique em **Carregar sem pacote** e escolha a pasta `extensao/`.
4. Abra a tela de supervisão do Five9. O painel aparece no canto inferior direito.

Para o Firefox, veja [extensao/LEIAME.md](extensao/LEIAME.md). Para a TI instalar e atualizar em todos os computadores, veja [docs/distribuicao-ti.md](docs/distribuicao-ti.md).

**Gerar o pacote para o time:**
```powershell
# uma vez: config.local.json na raiz (fica fora do GitHub), com quem recebe os relatos do 📝
# e, se quiser, os acordos acompanhados:
#   { "feedbackEmail": "pessoa@empresa.com",
#     "acuerdos": [ { "nombre": "Cliente", "campanas": "TEXTO_DAS_CAMPANHAS", "colas": "TEXTO_DA_FILA", "avisoMin": 8, "limiteMin": 10 } ],
#     "limitesPausa": { "Reunión": 60 },
#     "religarCanales": false }   # true = simulação da fase 2
.\ferramentas\empacotar.ps1       # gera dist\vigia-five9\ (sempre a mesma pasta) e dist\vigia-five9-{versão}.zip, com o guia LEEME.md em espanhol
```

**Desenvolver e testar sem instalar:**
```powershell
cd ferramentas
.\abrir-edge-depuracao.ps1        # o coordenador faz o login na janela aberta
.\aguardar-login.ps1
.\injetar-vigia.ps1 -AbrirJanela
```
Veja [ferramentas/README.md](ferramentas/README.md) e [docs/arquitetura.md](docs/arquitetura.md).

## Testes
O checklist está em [docs/fase1-plano-de-testes.md](docs/fase1-plano-de-testes.md). A ficha do técnico tem testes próprios (seção M): os botões mudam o Five9 de verdade, então teste com um técnico combinado.

## Versão atual
**0.10.0.** Veja o [CHANGELOG](CHANGELOG.md).
