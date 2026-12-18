# Changelog

Versões da extensão Vigia Five9 (`extensao/`).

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
