# Abre uma janela do Edge, separada do perfil normal, com a porta de depuração local (127.0.0.1:9222),
# já na tela de login do Five9. O LOGIN É FEITO PELO PRÓPRIO COORDENADOR nessa janela: nenhuma
# ferramenta desta pasta digita ou guarda usuário e senha.
#
# Segurança: enquanto esta janela estiver aberta, programas deste computador podem controlá-la pela
# porta 9222. Feche a janela quando terminar a investigação.
param(
    [string]$Url = 'https://app.eu.five9.com/',
    [string]$ProfileDir = (Join-Path $env:TEMP 'vigia-five9-edge')
)

$edge = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge não encontrado.' }

Start-Process -FilePath $edge -ArgumentList @(
    '--remote-debugging-port=9222',
    "--user-data-dir=$ProfileDir",
    '--no-first-run',
    '--no-default-browser-check',
    $Url
)
Start-Sleep -Seconds 5
try {
    $v = Invoke-RestMethod -Uri 'http://127.0.0.1:9222/json/version' -UseBasicParsing
    "Edge de depuração aberto ($($v.Browser)). Faça o login no Five9 nessa janela."
} catch {
    "A porta de depuração não respondeu. Uma política da empresa pode estar bloqueando a depuração remota."
}
