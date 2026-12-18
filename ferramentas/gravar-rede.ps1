# Grava, de forma passiva, as chamadas de ALTERAÇÃO (PUT/POST/DELETE) que a tela de supervisão faz:
# método, endereço, corpo e código de resposta. NUNCA grava cabeçalhos (cookies, tokens).
# Uso típico: rodar e, em seguida, fazer manualmente na tela a ação que se quer entender
# (ex.: "Cambiar de estado"). Para sozinho logo depois de uma mudança de presença ou ao fim de -Minutos.
#
# O arquivo gerado pode conter nomes de técnicos e IDs: ele fica fora do repositório (TEMP) e
# *.log está no .gitignore. Não versione gravações.
param(
    [int]$Minutos = 15,
    [string]$Saida = (Join-Path $env:TEMP 'vigia-five9-rede.log')
)
. "$PSScriptRoot\cdp.ps1"

$t = Get-SupervisorTarget
if (-not $t) { throw 'Tela de supervisão não encontrada no Edge de depuração.' }
$ws = Connect-CdpSocket $t.webSocketDebuggerUrl
Send-CdpMessage $ws @{ id = 1; method = 'Network.enable'; params = @{} }

$deadline = (Get-Date).AddMinutes($Minutos)
$tracked = @{}
$stopAt = $null
$buf = New-Object byte[] 1048576
$ms = New-Object IO.MemoryStream
$task = $null
"gravação iniciada $(Get-Date -Format s)" | Out-File -Encoding utf8 $Saida
while ((Get-Date) -lt $deadline -and (-not $stopAt -or (Get-Date) -lt $stopAt)) {
    if (-not $task) {
        $seg = New-Object 'System.ArraySegment[byte]' -ArgumentList @(, $buf)
        $task = $ws.ReceiveAsync($seg, [Threading.CancellationToken]::None)
    }
    if (-not $task.Wait(1000)) { continue }
    $res = $task.Result; $task = $null
    $ms.Write($buf, 0, $res.Count)
    if (-not $res.EndOfMessage) { continue }
    $msg = $script:Json.DeserializeObject([Text.Encoding]::UTF8.GetString($ms.ToArray()))
    $ms.SetLength(0)
    if (-not $msg.ContainsKey('method')) { continue }
    $p = $msg['params']
    switch ($msg['method']) {
        'Network.requestWillBeSent' {
            $req = $p['request']
            if ($req['method'] -ne 'GET' -and $req['url'] -match 'five9' -and $req['url'] -notmatch 'telemetry|aptrinsic|voice-collector') {
                $body = if ($req.ContainsKey('postData')) { [string]$req['postData'] } else { '' }
                if ($body.Length -gt 800) { $body = $body.Substring(0, 800) + '...' }
                $tracked[$p['requestId']] = $true
                "$(Get-Date -Format HH:mm:ss) REQ $($req['method']) $($req['url'])`n    corpo: $body" | Out-File -Append -Encoding utf8 $Saida
                if ($req['url'] -match '/presence|session:ready|session:notReady') { $stopAt = (Get-Date).AddSeconds(5) }
            }
        }
        'Network.responseReceived' {
            if ($tracked.ContainsKey($p['requestId'])) {
                "$(Get-Date -Format HH:mm:ss) RES $($p['response']['status']) $($p['response']['url'])" | Out-File -Append -Encoding utf8 $Saida
            }
        }
    }
}
$ws.Dispose()
"gravação encerrada $(Get-Date -Format s)" | Out-File -Append -Encoding utf8 $Saida
Get-Content $Saida -Encoding utf8
