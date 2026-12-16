# EXP-2026-211: start run-arms.sh detached and hidden (survives the shell). Does nothing if it is running already or has closed with ALL_DONE.
$log = 'C:\Users\kylew\sparc-live\logs\Flood--pond3-exp211.log'
if ((Test-Path $log) -and (Select-String -Path $log -Pattern ' ALL_DONE' -Quiet)) { 'finished already'; exit }
$busy = Get-CimInstance Win32_Process -Filter "Name='bash.exe'" | Where-Object { $_.CommandLine -match 'exp211/run-arms\.sh"?\s*$' }
if ($busy) { "already running: $($busy.ProcessId -join ',')"; exit }
$si = New-CimInstance -ClassName Win32_ProcessStartup -Namespace root/cimv2 -ClientOnly -Property @{ ShowWindow = [uint16]0 }
$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = '"C:\Program Files\Git\bin\bash.exe" /c/Users/kylew/FloodSim-pond3/benchmarks/pluvial/diag/exp211/run-arms.sh'; CurrentDirectory = 'C:\Users\kylew\FloodSim-pond3'; ProcessStartupInformation = $si }
"rc $($r.ReturnValue) pid $($r.ProcessId)"
