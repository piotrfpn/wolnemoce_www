<#
.SYNOPSIS
  BI.1C — Disposable Local PostgreSQL 17 Test Runner (incl. concurrency race test!)
  Never connects to remote Supabase STAGING or LIVE.
#>
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path (Join-Path $ScriptDir '..\..\..')
$MigrationFile = Join-Path $RepoRoot 'supabase\migrations\20270101190000_voluntary_referral_prompt.sql'
$FixtureFile = Join-Path $ScriptDir 'fixture.sql'
$PreflightFile = Join-Path $ScriptDir 'preflight.sql'
$PostflightFile = Join-Path $ScriptDir 'postflight.sql'
$RollbackFile = Join-Path $ScriptDir 'rollback.sql'
$RuntimeFile = Join-Path $ScriptDir 'runtime_tests.sql'

foreach ($v in @('PGHOST','PGHOSTADDR','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGPASSFILE','DATABASE_URL','DIRECT_URL','SUPABASE_DB_URL')) {
  Remove-Item -Path "Env:$v" -ErrorAction SilentlyContinue
}

$PgBin = 'C:\Program Files\PostgreSQL\17\bin'
$Initdb = Join-Path $PgBin 'initdb.exe'
$Postgres = Join-Path $PgBin 'postgres.exe'
$PgCtl = Join-Path $PgBin 'pg_ctl.exe'
$PgIsReady = Join-Path $PgBin 'pg_isready.exe'
$Psql = Join-Path $PgBin 'psql.exe'

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$Port = ([System.Net.IPEndPoint]$listener.LocalEndpoint).Port
$listener.Stop()

$RunId = [guid]::NewGuid().ToString('N').Substring(0, 10)
$TempRoot = Join-Path $env:TEMP "wm_bi1c_pg17_$RunId"
$DataDir = Join-Path $TempRoot 'data'
New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null
$pgProc = $null

function Run-Psql {
  param([string]$Db, [string]$File)
  & $Psql -X -h 127.0.0.1 -p "$Port" -U postgres -d $Db -v ON_ERROR_STOP=1 -f $File 2>&1 | ForEach-Object { Write-Host $_ }
  if ($LASTEXITCODE -ne 0) { throw "psql failed (exit $LASTEXITCODE) on $File" }
}

try {
  $p = Start-Process -FilePath $Initdb -ArgumentList @('-D', $DataDir, '-U', 'postgres', '--auth=trust', '--encoding=UTF8', '--no-locale', '--no-instructions') -Wait -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $TempRoot 'init.out') -RedirectStandardError (Join-Path $TempRoot 'init.err')
  if ($p.ExitCode -ne 0) { throw "initdb failed" }

  $pgProc = Start-Process -FilePath $Postgres -ArgumentList @('-D', $DataDir, '-h', '127.0.0.1', '-p', "$Port", '-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories=', '-c', 'lc_messages=C') -NoNewWindow -PassThru -RedirectStandardOutput (Join-Path $TempRoot 'pg.out') -RedirectStandardError (Join-Path $TempRoot 'pg.err')

  $ready = $false
  for ($i = 0; $i -lt 40; $i++) {
    & $PgIsReady -h 127.0.0.1 -p "$Port" -U postgres -d postgres -q
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) { throw "PG17 failed to become ready" }

  & $Psql -X -h 127.0.0.1 -p "$Port" -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE bi1c_test;" | Out-Null

  Write-Host "=== 1. FIXTURE ==="
  Run-Psql -Db 'bi1c_test' -File $FixtureFile
  Write-Host "=== 2. PREFLIGHT ==="
  Run-Psql -Db 'bi1c_test' -File $PreflightFile
  Write-Host "=== 3. APPLY MIGRATION ==="
  Run-Psql -Db 'bi1c_test' -File $MigrationFile
  Write-Host "=== 4. POSTFLIGHT ==="
  Run-Psql -Db 'bi1c_test' -File $PostflightFile
  Write-Host "=== 5. RUNTIME TESTS ==="
  Run-Psql -Db 'bi1c_test' -File $RuntimeFile

  Write-Host "=== 6. CONCURRENT RACE TEST (2 simultaneous sessions on User 4) ==="
  $j1 = Start-Job -ScriptBlock {
    param($psql, $port)
    & $psql -X -h 127.0.0.1 -p "$port" -U postgres -d bi1c_test -t -A -c "SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', false); SELECT public.submit_my_referral_source('save', 'linkedin');"
  } -ArgumentList $Psql, $Port
  $j2 = Start-Job -ScriptBlock {
    param($psql, $port)
    & $psql -X -h 127.0.0.1 -p "$port" -U postgres -d bi1c_test -t -A -c "SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', false); SELECT public.submit_my_referral_source('save', 'facebook');"
  } -ArgumentList $Psql, $Port
  Wait-Job $j1, $j2 | Out-Null
  $r1 = (Receive-Job $j1 | Out-String).Trim()
  $r2 = (Receive-Job $j2 | Out-String).Trim()
  Remove-Job $j1, $j2
  Write-Host "RACE_RESULTS: [$r1] | [$r2]"
  $savedCount = @($r1, $r2) | Where-Object { $_ -match '"saved"' } | Measure-Object | Select-Object -ExpandProperty Count
  $alreadyCount = @($r1, $r2) | Where-Object { $_ -match '"already_answered"' } | Measure-Object | Select-Object -ExpandProperty Count
  if ($savedCount -ne 1 -or $alreadyCount -ne 1) {
    throw "RACE_FAIL: expected exactly 1 saved and 1 already_answered, got [$r1] | [$r2]"
  }
  Write-Host "PASS [T7] concurrent race serialized cleanly (1 saved, 1 already_answered)"

  Write-Host "=== 7. ROLLBACK + VERIFY ==="
  Run-Psql -Db 'bi1c_test' -File $RollbackFile
  $preserved = (& $Psql -X -h 127.0.0.1 -p "$Port" -U postgres -d bi1c_test -t -A -c "SELECT count(*) FROM public.profiles WHERE referral_source IS NOT NULL;").Trim()
  Write-Host "PRESERVED_REFERRALS_AFTER_ROLLBACK=$preserved"

  Write-Host "=== 8. RE-APPLY MIGRATION + POSTFLIGHT (IDEMPOTENCY) ==="
  Run-Psql -Db 'bi1c_test' -File $MigrationFile
  Run-Psql -Db 'bi1c_test' -File $PostflightFile

  Write-Host "=== ALL BI.1C PG17 TESTS PASSED ==="
} finally {
  if ($pgProc -and -not $pgProc.HasExited) {
    & $PgCtl -D $DataDir stop -m fast -w 2>&1 | Out-Null
    if (-not $pgProc.HasExited) { Stop-Process -Id $pgProc.Id -Force -ErrorAction SilentlyContinue }
  }
  Remove-Item -Recurse -Force -LiteralPath $TempRoot -ErrorAction SilentlyContinue
}
