# EXP-2026-204 arms: start run-arms2.sh (only the jobs named in arms-jobs.txt) detached and hidden. Safe to run any time (the logon resume hook calls it): does nothing if
# it is already running, has closed with ALL_DONE, or STOP-arms exists beside it. Finished runs are skipped; an interrupted one restarts at 0.
$log = 'C:\Users\kylew\sparc-live\logs\Flood--pluvial-exp204.log'
if (Test-Path (Join-Path $PSScriptRoot 'STOP-arms')) { 'held by STOP-arms'; exit }
if ((Test-Path $log) -and (Select-String -Path $log -Pattern ' ALL_DONE' -Quiet)) { 'finished already'; exit }
$busy = Get-CimInstance Win32_Process -Filter "Name='bash.exe'" | Where-Object { $_.CommandLine -match 'exp204/run-arms2?\.sh"?\s*$' }
if ($busy) { "already running: $($busy.ProcessId -join ',')"; exit }
$si = New-CimInstance -ClassName Win32_ProcessStartup -Namespace root/cimv2 -ClientOnly -Property @{ ShowWindow = [uint16]0 }
$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '"C:\Program Files\Git\bin\bash.exe" /c/Users/kylew/FloodSim-pluvial/benchmarks/pluvial/diag/exp204/run-arms2.sh'; CurrentDirectory = 'C:\Users\kylew\FloodSim-pluvial'; ProcessStartupInformation = $si }
"rc $($r.ReturnValue) pid $($r.ProcessId)"
