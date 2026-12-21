# Gera o pacote da extensão para distribuir aos coordenadores: uma pasta e um .zip em dist\.
#
# O config.js do pacote é preenchido com os valores de config.local.json, um arquivo local que
# não vai para o GitHub. Exemplo de config.local.json (na raiz do projeto):
#     { "feedbackEmail": "pessoa@empresa.com",
#       "acuerdos": [ { "nombre": "Cliente", "campanas": "TEXTO_DO_NOME", "avisoMin": 8, "limiteMin": 10 } ] }
# A pasta dist\ e o .zip também ficam fora do GitHub (.gitignore), porque levam o e-mail e o nome do cliente.
#
# Uso:  .\empacotar.ps1            # pasta + zip
#       .\empacotar.ps1 -SemZip    # só a pasta
param([switch]$SemZip)
$ErrorActionPreference = 'Stop'

$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ext = Join-Path $raiz 'extensao'
$versao = (Get-Content (Join-Path $ext 'manifest.json') -Raw -Encoding utf8 | ConvertFrom-Json).version

$email = ''
$acordos = @()
$cfgTexto = '{ "feedbackEmail": "", "acuerdos": [] }'
$cfgLocal = Join-Path $raiz 'config.local.json'
if (Test-Path $cfgLocal) {
    $cfgTexto = (Get-Content $cfgLocal -Raw -Encoding utf8).Trim()
    try { $cfg = $cfgTexto | ConvertFrom-Json } catch { throw "config.local.json não é um JSON válido: $($_.Exception.Message)" }
    $email = [string]$cfg.feedbackEmail
    if ($cfg.acuerdos) { $acordos = @($cfg.acuerdos) }
    foreach ($a in $acordos) { if (-not $a.campanas) { throw 'config.local.json: cada acordo precisa de "campanas" (texto do nome das campanhas).' } }
} else {
    Write-Warning 'config.local.json não encontrado: o botão de feedback vai abrir o e-mail sem destinatário e não haverá acordos.'
}
if ($email -and $email -notmatch '^[^@\s?&''"]+@[^@\s?&''"]+\.[^@\s?&''"]+$') { throw 'feedbackEmail inválido em config.local.json.' }

$nome = "vigia-five9-$versao"
$dist = Join-Path $raiz 'dist'
$destino = Join-Path $dist $nome
if (Test-Path $destino) { Remove-Item $destino -Recurse -Force }
New-Item -ItemType Directory -Force $destino | Out-Null

# Só o que o navegador precisa, mais o guia em espanhol para o time
foreach ($f in 'manifest.json', 'vigia.js', 'LEEME.md') { Copy-Item (Join-Path $ext $f) $destino }
# O config.js do pacote é o próprio config.local.json (JSON também é JavaScript válido).
$config = @"
/* Vigía Five9 ${versao}: configuración de este paquete (generado el $(Get-Date -Format 'dd/MM/yyyy HH:mm')).
   feedbackEmail: quien recibe los mensajes del botón "📝 Enviar un fallo o una sugerencia".
   acuerdos: acuerdos con llamadas entrantes y buzones de voz en el panel. */
window.__vigiaFive9Config = $cfgTexto;
"@
[IO.File]::WriteAllText((Join-Path $destino 'config.js'), $config, (New-Object Text.UTF8Encoding $false))

"Pacote:  $destino"
"Arquivos: " + ((Get-ChildItem $destino | ForEach-Object { $_.Name }) -join ', ')
"Destinatário do feedback configurado: " + $(if ($email) { 'sim' } else { 'NÃO' })
"Acordos: " + $(if ($acordos.Count) { ($acordos | ForEach-Object { "$($_.nombre) (campanhas com '$($_.campanas)')" }) -join ', ' } else { 'nenhum' })
if (-not $SemZip) {
    $zip = Join-Path $dist "$nome.zip"
    if (Test-Path $zip) { Remove-Item $zip -Force }
    # Zip montado à mão: o Compress-Archive do PowerShell 5.1 grava os caminhos com "\", que o
    # Explorador do Windows aceita mas o 7-Zip e outros descompactadores não.
    Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
    $arq = [IO.Compression.ZipFile]::Open($zip, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($f in Get-ChildItem $destino -File) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($arq, $f.FullName, "$nome/$($f.Name)", [IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    } finally { $arq.Dispose() }
    "Zip:     $zip (" + [Math]::Round((Get-Item $zip).Length / 1KB) + ' KB)'
}
