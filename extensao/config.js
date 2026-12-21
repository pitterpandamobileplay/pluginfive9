/*
 * Vigía Five9: configuração do pacote distribuído ao time.
 *
 * No GitHub este arquivo fica vazio de propósito (o repositório é público).
 * O pacote para os coordenadores é gerado por ferramentas/empacotar.ps1, que preenche
 * estes valores a partir de config.local.json, um arquivo local que não vai para o GitHub.
 */
window.__vigiaFive9Config = {
  feedbackEmail: '',   // quem recebe os relatos do botão "📝 Enviar un fallo o una sugerencia"
  // Acordos acompanhados: seção com as chamadas de entrada e os correios de voz das campanhas do acordo.
  // Exemplo: [{ nombre: 'Cliente', campanas: 'TEXTO_DO_NOME_DAS_CAMPANHAS', colas: 'TEXTO_DA_FILA', avisoMin: 8, limiteMin: 10 }]
  acuerdos: [],
  // Limites de pausa em minutos, além dos padrões (WC 10, Descanso 15, Pausa activa 10, Comida 60).
  // Exemplo: { 'Reunión': 60, 'Comida': 45 }. 0 tira o limite daquele tipo.
  limitesPausa: {},
  // Fase 2: true mostra no painel a simulação de religar canais (só registra, não envia nada).
  // O modo automático foi retirado; o coordenador conecta canais e ativa habilidades pela ficha do técnico.
  religarCanales: false
};
