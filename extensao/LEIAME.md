# Vigia Five9: fase 1

Extensão de navegador para a tela de supervisão do Five9 (Supervisor de Escritorio Plus). Ela mostra um painel no canto inferior direito da página e avisa o coordenador sobre os técnicos.

**Cada coordenador usa o seu próprio usuário e senha do Five9.** A extensão não pede, não vê e não guarda senha: ela funciona dentro da sessão de quem fez o login. O painel mostra os técnicos que esse usuário pode supervisionar.

**Esta fase não altera nada no Five9.** Ela só lê os dados que a tela de supervisão já tem.

## O que o painel mostra
| Seção | Conteúdo |
|---|---|
| **Em Listo com canal desligado** | Técnico em Listo com algum canal do seu cadastro desligado (Voz, Correo de voz, Chat ou Correo electrónico) há mais de 15 segundos. Mostra há quanto tempo o canal está desligado. Canais que o técnico não tem cadastrados são ignorados. |
| **Em pausa** | Técnicos em No listo, com o motivo e o tempo na pausa. Se o Five9 reiniciar o contador sem o técnico trocar de motivo (por exemplo, numa ligação durante a pausa), o Vigia continua contando desde o início. |
| **Pausas encerradas hoje** | Cada pausa que terminou, com a duração e o que veio depois (outra pausa, Listo ou Desconectado). Passe o mouse para ver o horário de início e de fim. |
| **Com habilidades inativas** | Técnicos logados com habilidades desativadas. O Vigia só avisa; não reativa nada. |

Avisos que aparecem sobre o painel:
- **Entrou em pausa** ou **mudou de pausa**, com o tempo da pausa anterior. Estes dois **tocam um som**.
- **Voltou para Listo** ou **desconectou**, com o tempo que ficou na pausa.
- **Canal desligado** e **habilidade desativada**.

## Como usar
- Clique no título para minimizar ou abrir o painel.
- Clique no nome de uma seção para recolhê-la. O total continua visível ao lado do nome.
- Clique num técnico para marcá-lo como visto (a linha fica apagada). A marcação vale só para quem clicou.
- **🔔 / 🔕:** liga ou desliga o som. O navegador só toca som depois do primeiro clique na página do Five9.
- **⧉:** abre o painel numa janela própria.
  - No **Edge, Chrome, Opera e Brave**, é uma **janela flutuante que fica sobre todas as janelas**, inclusive outros programas.
  - No **Firefox**, é uma **janela separada comum**, que **não** fica por cima. O Firefox não tem janela flutuante para páginas.
  - Você pode mover e redimensionar a janela, e o tamanho fica guardado.
  - **↩** volta o painel para a página. Fechar a janela tem o mesmo efeito.
- **Se a página do Five9 recarregar**, a janela própria fecha. O painel volta no canto da página com o aviso **"Reabrir janela"** e o botão ⧉ piscando em azul; um clique reabre. O navegador não deixa reabrir sozinho, sem um clique.

O histórico de pausas fica guardado neste computador, para este coordenador, durante o dia. Ele só registra pausas que terminaram enquanto a tela de supervisão estava aberta.

## Instalação

### Edge ou Chrome
1. Copie a pasta `extensao` para o computador do coordenador.
2. Abra `edge://extensions` no Edge ou `chrome://extensions` no Chrome.
3. Ative o **Modo de desenvolvedor**.
4. Clique em **Carregar sem pacote** e escolha a pasta `extensao`.
5. Abra ou recarregue a tela de supervisão do Five9. O painel aparece em alguns segundos.

Se a política da empresa bloquear o modo de desenvolvedor, a TI pode distribuir a extensão por política do navegador.

### Firefox (versão 128 ou mais recente)
- **Para testar:** abra `about:debugging#/runtime/this-firefox`, clique em **Carregar extensão temporária…** e escolha o arquivo `manifest.json` da pasta `extensao`. A extensão some quando o Firefox é fechado.
- **Para uso permanente:** a extensão precisa ser assinada pela Mozilla (envio "não listado" em addons.mozilla.org) ou instalada pela TI por política do Firefox.
- Se o painel não aparecer, abra `about:addons`, entre em Vigia Five9, aba **Permissões**, e permita o acesso ao site five9.com.

## Limitações
- Funciona só com a tela de supervisão aberta. Pode estar em segundo plano.
- A janela sobre todas as janelas existe só no Edge, Chrome, Opera e Brave. Para ter isso em qualquer navegador seria preciso um pequeno programa para Windows.
- Depende da versão atual da tela do Five9 (v13.0.592). Uma atualização da Five9 pode exigir ajustes.
