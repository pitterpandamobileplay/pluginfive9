# Gera o pacote da extensão para distribuir aos coordenadores: uma pasta e um .zip em dist\.
#
# O config.js do pacote é preenchido com os valores de config.local.json, um arquivo local que
# não vai para o GitHub. Exemplo de config.local.json (na raiz do projeto), todos os campos opcionais:
#     { "feedbackEmail": "pessoa@empresa.com",
#       "acuerdos": [ { "nombre": "Cliente", "campanas": "TEXTO_DO_NOME", "colas": "TEXTO_DA_FILA", "avisoMin": 8, "limiteMin": 10 } ],
#       "limitesPausa": { "WC": 10, "Comida": 60, "Reunión": 60 },
#       "religarCanales": false }    # true = simulação da fase 2 no painel (o modo automático foi retirado)
# A pasta dist\ e o .zip também ficam fora do GitHub (.gitignore), porque levam o e-mail e o nome do cliente.
#
# A pasta tem sempre o mesmo nome (dist\vigia-five9): quem carregou a extensão dessa pasta só precisa
# substituir os arquivos e clicar em ↻ (Recargar) em edge://extensions. O .zip leva a versão no nome.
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
$limites = $null
$religar = $false
$cfgTexto = '{ "feedbackEmail": "", "acuerdos": [] }'
$cfgLocal = Join-Path $raiz 'config.local.json'
if (Test-Path $cfgLocal) {
    $cfgTexto = (Get-Content $cfgLocal -Raw -Encoding utf8).Trim()
    try { $cfg = $cfgTexto | ConvertFrom-Json } catch { throw "config.local.json não é um JSON válido: $($_.Exception.Message)" }
    $email = [string]$cfg.feedbackEmail
    if ($cfg.acuerdos) { $acordos = @($cfg.acuerdos) }
    foreach ($a in $acordos) { if (-not $a.campanas) { throw 'config.local.json: cada acordo precisa de "campanas" (texto do nome das campanhas).' } }
    if ($null -ne $cfg.limitesPausa) {
        $limites = $cfg.limitesPausa
        if ($limites -isnot [Management.Automation.PSCustomObject]) { throw 'config.local.json: "limitesPausa" deve ser um objeto, por exemplo { "WC": 10, "Comida": 60 }.' }
        foreach ($p in $limites.PSObject.Properties) {
            $n = 0
            if (-not [double]::TryParse([string]$p.Value, [ref]$n) -or $n -lt 0) { throw "config.local.json: limitesPausa.`"$($p.Name)`" deve ser um número de minutos (0 tira o limite)." }
        }
    }
    if ($null -ne $cfg.religarCanales) {
        if ($cfg.religarCanales -isnot [bool]) { throw 'config.local.json: "religarCanales" deve ser true ou false.' }
        $religar = $cfg.religarCanales
    }
} else {
    Write-Warning 'config.local.json não encontrado: o botão de feedback vai abrir o e-mail sem destinatário e não haverá acordos.'
}
if ($email -and $email -notmatch '^[^@\s?&''"]+@[^@\s?&''"]+\.[^@\s?&''"]+$') { throw 'feedbackEmail inválido em config.local.json.' }

$nome = 'vigia-five9'
$dist = Join-Path $raiz 'dist'
$destino = Join-Path $dist $nome
New-Item -ItemType Directory -Force $destino | Out-Null
# Mesma pasta de sempre: tira só os arquivos que não fazem mais parte do pacote
$arquivos = 'manifest.json', 'vigia.js', 'LEEME.md', 'config.js'
Get-ChildItem $destino -File | Where-Object { $arquivos -notcontains $_.Name } | Remove-Item -Force

# Só o que o navegador precisa, mais o guia em espanhol para o time
foreach ($f in 'manifest.json', 'vigia.js', 'LEEME.md') { Copy-Item (Join-Path $ext $f) $destino -Force }
# O config.js do pacote é o próprio config.local.json (JSON também é JavaScript válido).
$config = @"
/* Vigía Five9 ${versao}: configuración de este paquete (generado el $(Get-Date -Format 'dd/MM/yyyy HH:mm')).
   feedbackEmail: quien recibe los mensajes del botón "📝 Enviar un fallo o una sugerencia".
   acuerdos: acuerdos con llamadas entrantes y buzones de voz en el panel.
   limitesPausa: minutos máximos por tipo de pausa (además de los de siempre: WC 10, Descanso 15, Pausa activa 10, Comida 60).
   religarCanales: true muestra en el panel la simulación de religar canales (no envía nada). */
window.__vigiaFive9Config = $cfgTexto;
"@
[IO.File]::WriteAllText((Join-Path $destino 'config.js'), $config, (New-Object Text.UTF8Encoding $false))

"Pacote:  $destino (versão $versao)"
"Arquivos: " + ((Get-ChildItem $destino | ForEach-Object { $_.Name }) -join ', ')
"Destinatário do feedback configurado: " + $(if ($email) { 'sim' } else { 'NÃO' })
"Acordos: " + $(if ($acordos.Count) { ($acordos | ForEach-Object { "$($_.nombre) (campanhas com '$($_.campanas)'" + $(if ($_.colas) { ", filas com '$($_.colas)'" } else { '' }) + ')' }) -join ', ' } else { 'nenhum' })
"Limites de pausa extras: " + $(if ($limites) { ($limites.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value) min" }) -join ', ' } else { 'nenhum (só os padrões)' })
"Simulação da fase 2: " + $(if ($religar) { 'disponível no painel (cada coordenador liga; começa em Apagado)' } else { 'não incluída' })
if (-not $SemZip) {
    $zip = Join-Path $dist "$nome-$versao.zip"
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
