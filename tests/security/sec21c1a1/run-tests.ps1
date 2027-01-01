<#
.SYNOPSIS
  SEC.2.1C.1a.1 — Disposable Local PostgreSQL 17 Test Runner
  Runs before -> migrate -> postflight -> after -> rollback -> before-equivalent -> re-migrate.
  Never connects to remote Supabase STAGING or LIVE.
#>
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path (Join-Path $ScriptDir '..\..\..')
$MigrationFile = Join-Path $RepoRoot 'supabase\migrations\20270101174500_disable_utm_db_write_path.sql'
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
$TempRoot = Join-Path $env:TEMP "wm_sec21c1a1_pg17_$RunId"
$DataDir = Join-Path $TempRoot 'data'
New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null
$pgProc = $null

function Run-Psql {
  param([string]$Db, [string]$File, [string[]]$Vars = @())
  $args = @('-X', '-h', '127.0.0.1', '-p', "$Port", '-U', 'postgres', '-d', $Db, '-v', 'ON_ERROR_STOP=1')
  foreach ($kv in $Vars) { $args += @('-v', $kv) }
  $args += @('-f', $File)
  & $Psql @args 2>&1 | ForEach-Object { Write-Host $_ }
  if ($LASTEXITCODE -ne 0) {
    throw "psql failed (exit $LASTEXITCODE) on $File"
  }
}

try {
  $initOut = Join-Path $TempRoot 'init.out'
  $initErr = Join-Path $TempRoot 'init.err'
  $p = Start-Process -FilePath $Initdb -ArgumentList @('-D', $DataDir, '-U', 'postgres', '--auth=trust', '--encoding=UTF8', '--no-locale', '--no-instructions') -Wait -NoNewWindow -PassThru -RedirectStandardOutput $initOut -RedirectStandardError $initErr
  if ($p.ExitCode -ne 0) { throw "initdb failed: $(Get-Content $initErr -Raw)" }

  $pgOut = Join-Path $TempRoot 'pg.out'
  $pgErr = Join-Path $TempRoot 'pg.err'
  $pgProc = Start-Process -FilePath $Postgres -ArgumentList @('-D', $DataDir, '-h', '127.0.0.1', '-p', "$Port", '-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories=', '-c', 'lc_messages=C') -NoNewWindow -PassThru -RedirectStandardOutput $pgOut -RedirectStandardError $pgErr

  $ready = $false
  for ($i = 0; $i -lt 40; $i++) {
    & $PgIsReady -h 127.0.0.1 -p "$Port" -U postgres -d postgres -q
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) { throw "PG17 failed to become ready" }

  $ver = (& $Psql -X -h 127.0.0.1 -p "$Port" -U postgres -d postgres -t -A -c "SELECT version();") | Out-String
  Write-Host "SERVER: $($ver.Trim())"

  & $Psql -X -h 127.0.0.1 -p "$Port" -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE sec21c1a1_test;" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "CREATE DATABASE failed" }

  Write-Host "=== 1. FIXTURE ==="
  Run-Psql -Db 'sec21c1a1_test' -File $FixtureFile

  Write-Host "=== 2. PREFLIGHT (BEFORE) ==="
  Run-Psql -Db 'sec21c1a1_test' -File $PreflightFile

  Write-Host "=== 3. RUNTIME TESTS (BEFORE MIGRATION) ==="
  Run-Psql -Db 'sec21c1a1_test' -File $RuntimeFile -Vars @('phase=before')

  Write-Host "=== 4. APPLY MIGRATION ==="
  Run-Psql -Db 'sec21c1a1_test' -File $MigrationFile

  Write-Host "=== 5. POSTFLIGHT ==="
  Run-Psql -Db 'sec21c1a1_test' -File $PostflightFile

  Write-Host "=== 6. RUNTIME TESTS (AFTER MIGRATION) ==="
  Run-Psql -Db 'sec21c1a1_test' -File $RuntimeFile -Vars @('phase=after')

  Write-Host "=== 7. ROLLBACK ==="
  Run-Psql -Db 'sec21c1a1_test' -File $RollbackFile

  Write-Host "=== 8. RUNTIME TESTS (AFTER ROLLBACK) ==="
  Run-Psql -Db 'sec21c1a1_test' -File $RuntimeFile -Vars @('phase=rollback')

  Write-Host "=== 9. RE-APPLY MIGRATION + POSTFLIGHT (IDEMPOTENCY) ==="
  Run-Psql -Db 'sec21c1a1_test' -File $MigrationFile
  Run-Psql -Db 'sec21c1a1_test' -File $PostflightFile

  Write-Host "=== ALL SEC.2.1C.1a.1 PG17 RUNTIME TESTS PASSED ==="
} finally {
  if ($pgProc -and -not $pgProc.HasExited) {
    & $PgCtl -D $DataDir stop -m fast -w 2>&1 | Out-Null
    if (-not $pgProc.HasExited) { Stop-Process -Id $pgProc.Id -Force -ErrorAction SilentlyContinue }
  }
  Remove-Item -Recurse -Force -LiteralPath $TempRoot -ErrorAction SilentlyContinue
}
