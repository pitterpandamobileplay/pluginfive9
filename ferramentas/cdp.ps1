# Funções mínimas do Chrome DevTools Protocol (CDP) para PowerShell 5.1.
# Usadas pelas outras ferramentas desta pasta para ler a tela de supervisão aberta no Edge de depuração.
# Uso: . "$PSScriptRoot\cdp.ps1"

$script:CdpPort = 9222
Add-Type -AssemblyName System.Web.Extensions
$script:Json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$script:Json.MaxJsonLength = [int]::MaxValue

function Get-CdpTargets {
    # O PS 5.1 devolve um array JSON como um único objeto; reemitir para que os itens passem um a um.
    $list = Invoke-RestMethod -Uri "http://127.0.0.1:$script:CdpPort/json/list" -UseBasicParsing
    $list
}

function Get-SupervisorTarget {
    Get-CdpTargets | Where-Object { $_.type -eq 'page' -and $_.url -match 'five9\.com/clients/supervisor' } | Select-Object -First 1
}

function Connect-CdpSocket([string]$WsUrl) {
    $ws = New-Object System.Net.WebSockets.ClientWebSocket
    $ws.ConnectAsync([Uri]$WsUrl, [Threading.CancellationToken]::None).Wait()
    $ws
}

function Send-CdpMessage($Ws, $Msg) {
    $text = ConvertTo-Json -InputObject $Msg -Depth 10 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($text)
    $seg = New-Object 'System.ArraySegment[byte]' -ArgumentList @(, $bytes)
    $Ws.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).Wait()
}

function Receive-CdpMessage($Ws, [int]$TimeoutMs = 30000) {
    $buf = New-Object byte[] 1048576
    $ms = New-Object IO.MemoryStream
    do {
        $seg = New-Object 'System.ArraySegment[byte]' -ArgumentList @(, $buf)
        $cts = New-Object Threading.CancellationTokenSource($TimeoutMs)
        $task = $Ws.ReceiveAsync($seg, $cts.Token)
        $task.Wait()
        $res = $task.Result
        $ms.Write($buf, 0, $res.Count)
    } until ($res.EndOfMessage)
    $script:Json.DeserializeObject([Text.Encoding]::UTF8.GetString($ms.ToArray()))
}

function Invoke-CdpCommand($Ws, [string]$Method, $Params = @{}) {
    $id = Get-Random -Minimum 1 -Maximum 100000000
    Send-CdpMessage $Ws @{ id = $id; method = $Method; params = $Params }
    while ($true) {
        $msg = Receive-CdpMessage $Ws
        if ($msg.ContainsKey('id') -and $msg['id'] -eq $id) { return $msg }
    }
}

# Executa JavaScript na página e devolve o valor. -UserGesture simula um clique do usuário
# (necessário, por exemplo, para abrir a janela flutuante).
function Invoke-CdpEval([string]$WsUrl, [string]$Expression, [switch]$UserGesture) {
    $ws = Connect-CdpSocket $WsUrl
    try {
        $r = Invoke-CdpCommand $ws 'Runtime.evaluate' @{ expression = $Expression; returnByValue = $true; awaitPromise = $true; userGesture = [bool]$UserGesture }
        if ($r.ContainsKey('error')) { throw ($script:Json.Serialize($r['error'])) }
        $inner = $r['result']
        if ($inner.ContainsKey('exceptionDetails')) { throw ($script:Json.Serialize($inner['exceptionDetails'])) }
        $inner['result']['value']
    } finally { $ws.Dispose() }
}

function Save-CdpScreenshot([string]$WsUrl, [string]$OutFile) {
    $ws = Connect-CdpSocket $WsUrl
    try {
        $r = Invoke-CdpCommand $ws 'Page.captureScreenshot' @{ format = 'png' }
        [IO.File]::WriteAllBytes($OutFile, [Convert]::FromBase64String($r['result']['data']))
    } finally { $ws.Dispose() }
}
