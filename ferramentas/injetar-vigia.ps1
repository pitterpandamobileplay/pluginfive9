# Carrega a versão local de extensao/vigia.js na tela de supervisão aberta no Edge de depuração,
# sem instalar a extensão. Serve para testar mudanças rapidamente. Se uma versão anterior estiver
# rodando, ela é desligada antes. A injeção some ao recarregar a página.
param([switch]$AbrirJanela)
. "$PSScriptRoot\cdp.ps1"

$t = Get-SupervisorTarget
if (-not $t) { throw 'Tela de supervisão não encontrada no Edge de depuração.' }
$code = Get-Content (Join-Path $PSScriptRoot '..\extensao\vigia.js') -Raw -Encoding utf8
"Carregado: " + (Invoke-CdpEval $t.webSocketDebuggerUrl ($code + "`n;JSON.stringify(window.__vigiaFive9.status())"))

if ($AbrirJanela) {
    Start-Sleep -Seconds 3
    $click = "(function(){ var b = document.getElementById('vigia-five9-host').shadowRoot.querySelectorAll('.hbtn')[1]; b.click(); return b.title; })()"
    "Janela própria: " + (Invoke-CdpEval $t.webSocketDebuggerUrl $click -UserGesture)
}
