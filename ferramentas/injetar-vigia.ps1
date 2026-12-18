# Carrega a versão local de extensao/vigia.js na tela de supervisão aberta no Edge de depuração,
# sem instalar a extensão. Serve para testar mudanças rapidamente. Se uma versão anterior estiver
# rodando, ela é desligada antes. A injeção some ao recarregar a página.
# A configuração vem de extensao/config.js e, se existir, de config.local.json (fora do GitHub),
# como no pacote gerado por empacotar.ps1.
param([switch]$AbrirJanela)
. "$PSScriptRoot\cdp.ps1"

$t = Get-SupervisorTarget
if (-not $t) { throw 'Tela de supervisão não encontrada no Edge de depuração.' }
$config = Get-Content (Join-Path $PSScriptRoot '..\extensao\config.js') -Raw -Encoding utf8
$local = Join-Path $PSScriptRoot '..\config.local.json'
if (Test-Path $local) {
    # Não chamar de $json: o PowerShell não diferencia maiúsculas e isso apagaria o $Json do cdp.ps1.
    $localConf = (Get-Content $local -Raw -Encoding utf8).Trim()
    $config += "`n;window.__vigiaFive9Config = Object.assign(window.__vigiaFive9Config || {}, $localConf);"
}
$code = Get-Content (Join-Path $PSScriptRoot '..\extensao\vigia.js') -Raw -Encoding utf8
"Carregado: " + (Invoke-CdpEval $t.webSocketDebuggerUrl ($config + "`n;" + $code + "`n;JSON.stringify(window.__vigiaFive9.status())"))

if ($AbrirJanela) {
    Start-Sleep -Seconds 3
    $click = "(function(){ var b = document.getElementById('vigia-five9-host').shadowRoot.querySelector('.b-float'); b.click(); return b.title; })()"
    "Janela própria: " + (Invoke-CdpEval $t.webSocketDebuggerUrl $click -UserGesture)
}
