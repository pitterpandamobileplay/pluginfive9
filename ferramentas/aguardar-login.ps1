# Espera (até -Minutos) a tela de supervisão do Five9 carregar no Edge de depuração.
# Útil para rodar em segundo plano enquanto o coordenador faz o login.
param([int]$Minutos = 20)
. "$PSScriptRoot\cdp.ps1"

$deadline = (Get-Date).AddMinutes($Minutos)
$probe = "(function(){ try { return !!(require.s.contexts._.defined.root && Five9.Context.SupervisorId) ? 'PRONTO' : 'carregando'; } catch (e) { return 'carregando'; } })()"
while ((Get-Date) -lt $deadline) {
    try {
        $t = Get-SupervisorTarget
        if ($t -and (Invoke-CdpEval $t.webSocketDebuggerUrl $probe) -eq 'PRONTO') {
            "Tela de supervisão pronta: $($t.url)"
            exit 0
        }
    } catch { }
    Start-Sleep -Seconds 5
}
"Tempo esgotado: a tela de supervisão não carregou em $Minutos minutos."
exit 1
