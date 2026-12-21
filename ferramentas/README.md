# Ferramentas de investigação e teste

Scripts em PowerShell 5.1 (já vem no Windows, sem instalar nada) que leem a tela de supervisão do Five9 aberta num **Edge de depuração**. Eles foram usados na investigação inicial ([docs/investigacao-tecnica.md](../docs/investigacao-tecnica.md)) e servem de novo quando uma atualização da Five9 quebrar algo.

**Princípios:**
- **O login é sempre feito pelo coordenador.** Nenhum script digita, recebe ou guarda usuário e senha.
- **Os scripts só leem.** A única exceção é o `injetar-vigia.ps1`, que carrega o próprio Vigía: sozinho ele só lê, e só muda algo no Five9 quando alguém aperta um botão na ficha de um técnico.
- **O que os scripts geram pode conter nomes de técnicos e IDs.** Esses arquivos ficam em `%TEMP%`, e `*.log`, `*.png` e `*.har` estão no `.gitignore`.

| Script | O que faz |
|---|---|
| `abrir-edge-depuracao.ps1` | Abre um Edge separado, com perfil próprio e porta de depuração local 9222, na tela de login do Five9 |
| `aguardar-login.ps1` | Espera a tela de supervisão terminar de carregar depois do login |
| `injetar-vigia.ps1` | Carrega `extensao/config.js` e `extensao/vigia.js` na página sem instalar, aplicando o `config.local.json` se existir. Com `-AbrirJanela`, abre também a janela própria |
| `empacotar.ps1` | Gera o pacote para distribuir ao time em `dist\vigia-five9\` (sempre a mesma pasta) e `dist\vigia-five9-{versão}.zip`, com o `config.js` preenchido a partir do `config.local.json` (e-mail do 📝, acordos, limites de pausa, simulação da fase 2) e o guia `LEEME.md` em espanhol. Com `-SemZip`, só a pasta |
| `gravar-rede.ps1` | Grava as chamadas de alteração (PUT/POST) que a tela faz quando o coordenador age manualmente, sem cabeçalhos |
| `cdp.ps1` | Funções comuns (Chrome DevTools Protocol) usadas pelos outros scripts |

## Fluxo típico
```powershell
cd ferramentas
.\abrir-edge-depuracao.ps1     # 1. abre o Edge de depuração
                               # 2. o coordenador faz o login e abre a tela de supervisão
.\aguardar-login.ps1           # 3. espera a tela carregar
.\injetar-vigia.ps1 -AbrirJanela   # 4. testa a versão local do Vigía
```

Para gerar o pacote do time (não precisa do Edge de depuração):
```powershell
# config.local.json na raiz do projeto, fora do GitHub:
#   { "feedbackEmail": "pessoa@empresa.com",
#     "acuerdos": [ { "nombre": "Cliente", "campanas": "TEXTO_DAS_CAMPANHAS", "colas": "TEXTO_DA_FILA", "avisoMin": 8, "limiteMin": 10 } ],
#     "limitesPausa": { "Reunión": 60 },
#     "religarCanales": false }   # true = simulação da fase 2
.\empacotar.ps1                # dist\vigia-five9\ e dist\vigia-five9-{versão}.zip
```
O script confere o JSON, o e-mail, se cada acordo tem `campanas`, se `limitesPausa` tem só números (minutos, 0 tira o limite) e se `religarCanales` é `true` ou `false`. No fim, ele mostra os acordos, os limites extras e se a simulação da fase 2 entrou no pacote.

A pasta `dist\vigia-five9\` é sempre a mesma: quem carregou a extensão dela só substitui os arquivos e clica em ↻. O script não apaga a pasta; ele tira os arquivos que não fazem mais parte do pacote e copia os novos por cima.

O `.zip` é montado com caminhos em `/`, que todos os descompactadores aceitam. O `Compress-Archive` do PowerShell 5.1 usaria `\`. A pasta `dist\` fica fora do GitHub porque o `config.js` dela leva o e-mail e o nome dos clientes.

Para entender uma ação da tela:
```powershell
.\gravar-rede.ps1 -Minutos 10   # e então fazer a ação manualmente na tela
```

Para ler algo da página diretamente:
```powershell
. .\cdp.ps1
$t = Get-SupervisorTarget
Invoke-CdpEval $t.webSocketDebuggerUrl "Five9.Context.SupervisorId ? 'logado' : 'não logado'"
```

## Segurança
Enquanto o Edge de depuração estiver aberto, qualquer programa deste computador pode controlá-lo pela porta 9222, que só aceita conexões locais. **Feche essa janela quando terminar.** Use-a só para investigação e testes, não no dia a dia.
