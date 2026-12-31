<#
.SYNOPSIS
  SEC.1RG.0B.1T — Fail-Closed Isolated Local PostgreSQL 17 Test Runner (T1–T20)

.DESCRIPTION
  Runs isolated runtime verification of:
    supabase/migrations/20261230225832_harden_service_requests_insert_auth.sql
  against an ALREADY EXISTING, independently verified, dedicated local
  PostgreSQL 17 synthetic test cluster & database.

  STRICT SAFETY INVARIANTS (FAIL-CLOSED):
    - NEVER creates a new cluster automatically (no initdb).
    - NEVER modifies pg_hba.conf and NEVER introduces 'trust' authentication.
    - NEVER connects to LIVE (7632885393857617092) or STAGING (7709920285411005668).
    - Strips inherited PG*/DATABASE_URL/SUPABASE_DB_URL env vars and forces
      PGCLIENTENCODING=UTF8 before running.
    - Requires explicit, independently approved target identity parameters:
        -ExpectedHost (strictly 127.0.0.1)
        -ExpectedPort
        -ExpectedDatabase (cannot be postgres/template0/template1)
        -ExpectedSystemIdentifier
        -ExpectedDataDirectory (canonical absolute Windows path)
    - Eliminates TOCTOU: EVERY psql invocation executes an in-session SQL
      identity & no-trust guard on the SAME connection (and same transaction
      when transactional) BEFORE any statement or write runs.
    - Rejects any \c / \connect / shell-escape meta-commands in SQL inputs.
    - Verifies ExitCode of EVERY psql call (zero silent Out-Null swallowing),
      including setup and cleanup/finally blocks.
    - Parses T1-T13 results as structured JSON and validates full expected
      test-ID completeness, zero duplicates, valid PASS/FAIL statuses, and
      clean cleanup before allowing exit 0.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('127.0.0.1')]
  [string]$ExpectedHost,

  [Parameter(Mandatory = $true)]
  [ValidateRange(1024, 65535)]
  [int]$ExpectedPort,

  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[a-zA-Z_][a-zA-Z0-9_]*$')]
  [string]$ExpectedDatabase,

  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[0-9]+$')]
  [string]$ExpectedSystemIdentifier,

  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$ExpectedDataDirectory,

  [string]$PgBinDir = 'C:\Program Files\PostgreSQL\17\bin',

  [ValidatePattern('^[a-zA-Z_][a-zA-Z0-9_]*$')]
  [string]$User = 'postgres',

  [string]$PgPassFile = '',
  [switch]$PromptPassword,
  [string]$JsonOutPath = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ForbiddenClusterIds = @{
  '7632885393857617092' = 'LIVE'
  '7709920285411005668' = 'STAGING'
}
$ForbiddenDbNames = @('postgres', 'template0', 'template1')
$ExpectedMigrationSha256 = '395ED962AA57EA7F4BA0F85DDC3EFC8FAEC8209EAFF3E50C55624BBF348AD1B3'

$ExpectedTestIds = @(
  'T15', 'T14',
  'T1', 'T1b', 'T2', 'T3', 'T4', 'T5', 'T6',
  'T7a', 'T7b',
  'T8a', 'T8b', 'T8c', 'T8d', 'T8e', 'T8f',
  'T9a', 'T9b', 'T10', 'T11', 'T12', 'T13',
  'T16', 'T17', 'T18', 'T19', 'T20a', 'T20b'
)

function Write-Utf8NoBomFile {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Content
  )
  $utf8NoBom = [System.Text.UTF8Encoding]::new($false)
  [System.IO.File]::WriteAllText($Path, $Content, $utf8NoBom)
}

function Normalize-AbsoluteWindowsPath {
  param(
    [Parameter(Mandatory = $true)][string]$RawPath,
    [Parameter(Mandatory = $true)][string]$Label
  )
  $trimmed = $RawPath.Trim()
  if ([string]::IsNullOrWhiteSpace($trimmed)) {
    throw "BLOCKER: $Label cannot be empty."
  }
  if ($trimmed -match '[\r\n\0]') {
    throw "BLOCKER: $Label contains illegal control characters."
  }
  if ($trimmed -match '^\\\\' -or $trimmed -match '^//') {
    throw "BLOCKER: $Label must be a local drive-rooted absolute path, not UNC: '$RawPath'"
  }
  if ($trimmed -notmatch '^[A-Za-z]:[\\/]') {
    throw "BLOCKER: $Label must be an absolute drive-rooted Windows path (e.g. C:\pg_test_clusters\...): '$RawPath'"
  }
  if ($trimmed -match '(?:\A|[\\/])\.{1,2}(?:[\\/]|\z)') {
    throw "BLOCKER: $Label contains ambiguous relative path segments ('.' or '..'): '$RawPath'"
  }

  $fullWin = [System.IO.Path]::GetFullPath($trimmed)
  $normInput = ($trimmed -replace '\\', '/').TrimEnd('/')
  $normInput = $normInput -replace '/{2,}', '/'
  $normFull  = ($fullWin -replace '\\', '/').TrimEnd('/')
  $normFull  = $normFull -replace '/{2,}', '/'

  if ($normInput.ToLowerInvariant() -ne $normFull.ToLowerInvariant()) {
    throw "BLOCKER: $Label is ambiguous after canonicalization ('$RawPath' -> '$fullWin')."
  }
  $canon = $normFull.ToLowerInvariant()
  if ($canon -notmatch '^[a-z]:/.+') {
    throw "BLOCKER: $Label cannot be a drive root: '$RawPath'"
  }
  return $canon
}

function Escape-SqlLiteral {
  param([string]$Value)
  return ($Value -replace "'", "''")
}

function Assert-NoMetaReconnect {
  param(
    [Parameter(Mandatory = $true)][string]$SqlText,
    [Parameter(Mandatory = $true)][string]$SourceName
  )
  if ($SqlText -match '(?im)^\s*\\(?:c|connect|!|i|ir|include|include_relative)(?:\s|$)') {
    throw "BLOCKER: Disallowed psql connection/include/shell meta-command detected in $SourceName."
  }
}

# -----------------------------------------------------------------------------
# 0. Pre-flight parameter & artifact validation (fail-closed)
# -----------------------------------------------------------------------------
if ($ForbiddenClusterIds.ContainsKey($ExpectedSystemIdentifier)) {
  throw "BLOCKER: ExpectedSystemIdentifier matches forbidden cloud cluster $($ForbiddenClusterIds[$ExpectedSystemIdentifier])!"
}
if ($ForbiddenDbNames -contains $ExpectedDatabase.ToLowerInvariant()) {
  throw "BLOCKER: ExpectedDatabase '$ExpectedDatabase' is not a dedicated synthetic test database."
}

$NormalizedExpectedDataDir = Normalize-AbsoluteWindowsPath -RawPath $ExpectedDataDirectory -Label 'ExpectedDataDirectory'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = (Resolve-Path (Join-Path $ScriptDir '..\..\..')).Path
$MigrationFile = Join-Path $RepoRoot 'supabase\migrations\20261230225832_harden_service_requests_insert_auth.sql'
$FixtureFile   = Join-Path $ScriptDir 'fixture.sql'
$HarnessFile   = Join-Path $ScriptDir 'runtime_tests.sql'
$PreflightFile = Join-Path $ScriptDir 'preflight.sql'

foreach ($f in @($MigrationFile, $FixtureFile, $HarnessFile, $PreflightFile)) {
  if (-not (Test-Path -LiteralPath $f)) {
    throw "Required file missing: $f"
  }
  $rawSql = [System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)
  Assert-NoMetaReconnect -SqlText $rawSql -SourceName $f
}

$actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $MigrationFile).Hash.ToUpperInvariant()
if ($actualHash -ne $ExpectedMigrationSha256) {
  throw "BLOCKER: Migration SHA-256 mismatch! Expected=$ExpectedMigrationSha256 Actual=$actualHash"
}

$PsqlExe = Join-Path $PgBinDir 'psql.exe'
if (-not (Test-Path -LiteralPath $PsqlExe)) {
  throw "BLOCKER: PostgreSQL 17 psql.exe not found at $PsqlExe"
}
$psqlVer = (& $PsqlExe --version 2>&1 | Out-String).Trim()
if ($psqlVer -notmatch '17\.') {
  throw "BLOCKER: Expected PostgreSQL 17 psql client, got: $psqlVer"
}

# -----------------------------------------------------------------------------
# 1. Strip inherited PG*/DATABASE_URL env vars & enforce UTF-8 (no leakage)
# -----------------------------------------------------------------------------
$envVarsToClear = @(
  'PGHOST', 'PGHOSTADDR', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGPASSWORD',
  'PGPASSFILE', 'PGSERVICE', 'PGSERVICEFILE', 'PGOPTIONS', 'PGSSLMODE',
  'PGREQUIRESSL', 'PGAPPNAME', 'PGCLIENTENCODING',
  'DATABASE_URL', 'DIRECT_URL', 'SUPABASE_DB_URL'
)
foreach ($v in $envVarsToClear) {
  Remove-Item -Path "Env:$v" -ErrorAction SilentlyContinue
}
$env:LC_MESSAGES = 'C'
$env:PGCLIENTENCODING = 'UTF8'
$env:PGOPTIONS = '-c lc_messages=C'

if ($PgPassFile) {
  if (-not (Test-Path -LiteralPath $PgPassFile)) {
    throw "BLOCKER: Specified PgPassFile not found: $PgPassFile"
  }
  $env:PGPASSFILE = $PgPassFile
} elseif ($PromptPassword) {
  $sec = Read-Host -Prompt "Enter local PostgreSQL 17 password for $User@$ExpectedHost`:$ExpectedPort/$ExpectedDatabase" -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try {
    $env:PGPASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  } finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

# -----------------------------------------------------------------------------
# 2. In-session fail-closed target identity & no-trust guard (eliminates TOCTOU)
#    Executed inside EVERY psql invocation on the exact same connection (and
#    inside the same transaction for -SingleTransaction / T17) BEFORE any write.
# -----------------------------------------------------------------------------
$escDb      = Escape-SqlLiteral $ExpectedDatabase
$escSysId   = Escape-SqlLiteral $ExpectedSystemIdentifier
$escDataDir = Escape-SqlLiteral $NormalizedExpectedDataDir
$escUser    = Escape-SqlLiteral $User

$InSessionGuardSql = @"
DO `$sec1rg0b1t_guard`$
DECLARE
  v_ver        text := pg_catalog.current_setting('server_version');
  v_addr       text := COALESCE(pg_catalog.host(pg_catalog.inet_server_addr()), '<local>');
  v_port       text := COALESCE(pg_catalog.inet_server_port()::text, '<local>');
  v_db         text := pg_catalog.current_database();
  v_sysid      text := (SELECT system_identifier::text FROM pg_catalog.pg_control_system());
  v_datadir    text := pg_catalog.lower(pg_catalog.rtrim(pg_catalog.replace(pg_catalog.current_setting('data_directory'), '\', '/'), '/'));
  v_user       text := current_user;
  v_trust_cnt  integer;
  v_hba_errors integer;
BEGIN
  IF v_sysid IN ('7632885393857617092', '7709920285411005668') THEN
    RAISE EXCEPTION 'CRITICAL_ISOLATION_ABORT: Connected to forbidden cloud cluster (%)!', v_sysid;
  END IF;
  IF v_ver !~ '^17\.' THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected PG 17.x, got %', v_ver;
  END IF;
  IF v_addr <> '127.0.0.1' THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected server addr 127.0.0.1, got %', v_addr;
  END IF;
  IF v_port <> '$ExpectedPort' THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected port $ExpectedPort, got %', v_port;
  END IF;
  IF v_db <> '$escDb' OR pg_catalog.lower(v_db) IN ('postgres', 'template0', 'template1') THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected dedicated DB $escDb, got %', v_db;
  END IF;
  IF v_sysid <> '$escSysId' THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected system_identifier $escSysId, got %', v_sysid;
  END IF;
  IF v_datadir <> '$escDataDir' THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected data_directory $escDataDir, got %', v_datadir;
  END IF;
  IF v_user <> '$escUser' THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected user $escUser, got %', v_user;
  END IF;
  SELECT pg_catalog.count(*) FILTER (WHERE auth_method = 'trust'),
         pg_catalog.count(*) FILTER (WHERE error IS NOT NULL)
  INTO v_trust_cnt, v_hba_errors
  FROM pg_catalog.pg_hba_file_rules;
  IF v_trust_cnt > 0 OR v_hba_errors > 0 THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Unsafe pg_hba_file_rules (trust_rules=%, errors=%).', v_trust_cnt, v_hba_errors;
  END IF;
END
`$sec1rg0b1t_guard`$;
"@

$results = [System.Collections.Generic.List[object]]::new()
$integrityErrors = [System.Collections.Generic.List[string]]::new()
$cleanupFailed = $false

function Invoke-Psql {
  param(
    [string]$File = '',
    [string]$Command = '',
    [switch]$SingleTransaction,
    [switch]$TuplesOnly
  )
  if (-not $File -and -not $Command) {
    throw "INTERNAL_ERROR: Invoke-Psql requires -File or -Command."
  }
  if ($File) {
    $fileText = [System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)
    Assert-NoMetaReconnect -SqlText $fileText -SourceName $File
  }
  if ($Command) {
    Assert-NoMetaReconnect -SqlText $Command -SourceName 'inline -Command'
  }

  $psqlArgs = @(
    '-X',
    '-w',
    '-h', $ExpectedHost,
    '-p', "$ExpectedPort",
    '-U', $User,
    '-d', $ExpectedDatabase,
    '-v', 'ON_ERROR_STOP=1',
    '-v', 'VERBOSITY=verbose'
  )
  if ($SingleTransaction) { $psqlArgs += '-1' }
  if ($TuplesOnly) { $psqlArgs += @('-t', '-A') }

  # Always prepend in-session identity & no-trust guard on the SAME connection
  # (and inside the SAME transaction when -SingleTransaction is set).
  $psqlArgs += @('-c', $InSessionGuardSql)

  if ($File) {
    $psqlArgs += @('-f', $File)
  } elseif ($Command) {
    $psqlArgs += @('-c', $Command)
  }

  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $out = & $PsqlExe @psqlArgs 2>&1
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevEap
  }
  return [pscustomobject]@{
    ExitCode = $code
    Output   = (($out | ForEach-Object { $_.ToString() }) -join "`n")
  }
}

function Invoke-PsqlMustSucceed {
  param(
    [Parameter(Mandatory = $true)][string]$Stage,
    [string]$File = '',
    [string]$Command = '',
    [switch]$SingleTransaction,
    [switch]$TuplesOnly
  )
  $res = Invoke-Psql -File $File -Command $Command -SingleTransaction:$SingleTransaction -TuplesOnly:$TuplesOnly
  if ($res.ExitCode -ne 0) {
    throw "PSQL_FAIL [$Stage]: ExitCode=$($res.ExitCode). Output: $($res.Output)"
  }
  return $res
}

function Assert-IsolatedTarget {
  param([string]$Stage)
  $q = @"
SELECT 'SEC1RG0B1T_IDENTITY:' || pg_catalog.json_build_object(
  'server_version',    pg_catalog.current_setting('server_version'),
  'server_addr',       COALESCE(pg_catalog.host(pg_catalog.inet_server_addr()), '<local>'),
  'server_port',       COALESCE(pg_catalog.inet_server_port()::text, '<local>'),
  'database',          pg_catalog.current_database(),
  'system_identifier', (SELECT system_identifier::text FROM pg_catalog.pg_control_system()),
  'data_directory',    pg_catalog.current_setting('data_directory'),
  'user',              current_user,
  'listen_addresses',  pg_catalog.current_setting('listen_addresses'),
  'hba_trust_count',   (SELECT pg_catalog.count(*) FROM pg_catalog.pg_hba_file_rules WHERE auth_method = 'trust'),
  'hba_error_count',   (SELECT pg_catalog.count(*) FROM pg_catalog.pg_hba_file_rules WHERE error IS NOT NULL)
)::text;
"@
  $res = Invoke-Psql -TuplesOnly -Command $q
  if ($res.ExitCode -ne 0) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Cannot query server identity (no trust auth fallback). Output: $($res.Output)"
  }
  $idLine = Extract-FirstLine -Text $res.Output -Pattern '^SEC1RG0B1T_IDENTITY:'
  if (-not $idLine) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Missing identity JSON line in output: $($res.Output)"
  }
  $jsonText = $idLine.Substring('SEC1RG0B1T_IDENTITY:'.Length)
  $idObj = $jsonText | ConvertFrom-Json

  if ($ForbiddenClusterIds.ContainsKey([string]$idObj.system_identifier)) {
    throw "CRITICAL_ISOLATION_ABORT [$Stage]: Connected to forbidden $($ForbiddenClusterIds[[string]$idObj.system_identifier]) cluster ($($idObj.system_identifier))!"
  }
  if ([string]$idObj.server_version -notmatch '^17\.') {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected PG 17.x, got $($idObj.server_version)"
  }
  if ([string]$idObj.server_addr -ne '127.0.0.1') {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected server addr 127.0.0.1, got $($idObj.server_addr)"
  }
  if ([string]$idObj.server_port -ne "$ExpectedPort") {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected port $ExpectedPort, got $($idObj.server_port)"
  }
  if ([string]$idObj.database -ne $ExpectedDatabase) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected database '$ExpectedDatabase', got '$($idObj.database)'"
  }
  if ([string]$idObj.system_identifier -ne $ExpectedSystemIdentifier) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected system_identifier '$ExpectedSystemIdentifier', got '$($idObj.system_identifier)'"
  }
  $normActualDir = Normalize-AbsoluteWindowsPath -RawPath ([string]$idObj.data_directory) -Label 'Server data_directory'
  if ($normActualDir -ne $NormalizedExpectedDataDir) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected data_directory '$NormalizedExpectedDataDir', got '$normActualDir'"
  }
  if ([string]$idObj.user -ne $User) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Expected user '$User', got '$($idObj.user)'"
  }
  if ([int]$idObj.hba_trust_count -gt 0 -or [int]$idObj.hba_error_count -gt 0) {
    throw "ISOLATION_GATE_FAIL [$Stage]: Unsafe pg_hba_file_rules (trust=$($idObj.hba_trust_count), errors=$($idObj.hba_error_count))."
  }

  return "$($idObj.server_version)|$($idObj.server_addr)|$($idObj.server_port)|$($idObj.database)|$($idObj.system_identifier)|$($idObj.data_directory)|$($idObj.user)"
}

function Extract-SqlState {
  param([string]$Text)
  if ($Text -match '(?:ERROR|BŁĄD):\s+([0-9A-Z]{5}):') { return $Matches[1] }
  return ''
}

function Extract-FirstLine {
  param([string]$Text, [string]$Pattern)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  foreach ($l in ($Text -split "`r?`n")) {
    $trimmed = $l.Trim()
    if ($trimmed -match $Pattern) { return $trimmed }
  }
  return ''
}

function Add-Result {
  param(
    [Parameter(Mandatory = $true)][string]$Id,
    [Parameter(Mandatory = $true)][string]$Sub,
    [Parameter(Mandatory = $true)][string]$Expected,
    [Parameter(Mandatory = $true)][string]$Actual,
    [string]$SqlState = '',
    [Parameter(Mandatory = $true)][ValidateSet('PASS', 'FAIL')][string]$Status,
    [string]$Evidence = ''
  )
  $results.Add([pscustomobject]@{
    TestId   = $Id
    Subcase  = $Sub
    Expected = $Expected
    Actual   = $Actual
    SqlState = $SqlState
    Status   = $Status
    Evidence = $Evidence
  })
  Write-Host ("[{0}] {1} | {2} -> {3}" -f $Status, $Id, $Sub, $Actual)
}

function Reset-SyntheticFixture {
  param([string]$Stage)
  [void](Invoke-PsqlMustSucceed -Stage "ResetFixture:${Stage}:fixture.sql" -SingleTransaction -File $FixtureFile)
  [void](Invoke-PsqlMustSucceed -Stage "ResetFixture:${Stage}:runtime_tests.sql" -SingleTransaction -File $HarnessFile)
  [void](Invoke-PsqlMustSucceed -Stage "ResetFixture:${Stage}:save_snapshot" -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('before');")
}

try {
  $verifiedBanner = Assert-IsolatedTarget -Stage 'InitialCheck'
  Write-Host "=== SEC.1RG.0B.1T Isolated Runner ==="
  Write-Host "Verified Target : $verifiedBanner"
  Write-Host "Migration SHA256: $actualHash"

  # ---------------------------------------------------------------------------
  # T15 + T14 + T1-T13 + Preflight + T16 (Idempotency)
  # ---------------------------------------------------------------------------
  Reset-SyntheticFixture -Stage 'T15'

  [void](Invoke-PsqlMustSucceed -Stage 'Preflight' -File $PreflightFile)

  $m15 = Invoke-Psql -SingleTransaction -File $MigrationFile
  $ok15 = Extract-FirstLine -Text $m15.Output -Pattern 'SEC1RG0B1_OK:'
  $warn15 = Extract-FirstLine -Text $m15.Output -Pattern 'WARNING:'
  if ($m15.ExitCode -eq 0 -and -not $warn15 -and $ok15) {
    Add-Result 'T15' 'Apply migration on LIVE/STAGING-equivalent state (-1)' 'SEC1RG0B1_OK, 0 warnings' 'SEC1RG0B1_OK, 0 warnings' '' 'PASS' $ok15
  } else {
    Add-Result 'T15' 'Apply migration on LIVE/STAGING-equivalent state (-1)' 'SEC1RG0B1_OK, 0 warnings' "exit=$($m15.ExitCode) warn=$warn15" (Extract-SqlState $m15.Output) 'FAIL' $m15.Output
    throw "T15 failed; aborting dependent T1-T14/T16."
  }

  # T14 BEFORE/AFTER strict scoped-diff check
  $t14 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t15'); CALL sec1rg0b1t_harness.assert_t14_before_after_diff('before', 'after_t15');"
  $t14Line = Extract-FirstLine -Text $t14.Output -Pattern 'T14_PASS:'
  if ($t14.ExitCode -eq 0 -and $t14Line) {
    Add-Result 'T14' 'BEFORE/AFTER metadata diff (policies, ACLs, grantors, funcs, triggers, constraints, default_acls, service_role)' 'Only owner_insert policy & client INSERT ACL changed' 'Scoped diff verified' '' 'PASS' $t14Line
  } else {
    Add-Result 'T14' 'BEFORE/AFTER metadata diff' 'Scoped diff PASS' "DIFF FAILURE (exit=$($t14.ExitCode))" (Extract-SqlState $t14.Output) 'FAIL' $t14.Output
  }

  # T1-T13 + T1b runtime authorization suite (results preserved even on FAIL)
  $authRun = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.run_authorization_suite();"
  if ($authRun.ExitCode -ne 0) {
    $integrityErrors.Add("T1-T13 run_authorization_suite exited non-zero (exit=$($authRun.ExitCode)): $($authRun.Output)")
  }

  $authRows = Invoke-Psql -TuplesOnly -Command "SELECT 'SEC1RG0B1T_RESULTS_JSON:' || sec1rg0b1t_harness.export_test_results_json();"
  if ($authRows.ExitCode -ne 0) {
    $integrityErrors.Add("T1-T13 export_test_results_json failed (exit=$($authRows.ExitCode)): $($authRows.Output)")
  } else {
    $jsonLine = Extract-FirstLine -Text $authRows.Output -Pattern '^SEC1RG0B1T_RESULTS_JSON:'
    if (-not $jsonLine) {
      $integrityErrors.Add("T1-T13 export_test_results_json returned no JSON payload.")
    } else {
      $parsedRows = @()
      try {
        $parsedRows = @($jsonLine.Substring('SEC1RG0B1T_RESULTS_JSON:'.Length) | ConvertFrom-Json)
      } catch {
        $integrityErrors.Add("T1-T13 JSON parse error: $($_.Exception.Message)")
      }
      if ($parsedRows.Count -eq 0) {
        $integrityErrors.Add("T1-T13 export_test_results_json returned 0 rows.")
      }
      foreach ($row in $parsedRows) {
        $rawStatus = [string]$row.status
        if ($rawStatus -ne 'PASS' -and $rawStatus -ne 'FAIL') {
          $integrityErrors.Add("Invalid status '$rawStatus' for test '$($row.test_id)'.")
          $rawStatus = 'FAIL'
        }
        Add-Result ([string]$row.test_id) ([string]$row.subcase) ([string]$row.expected) ([string]$row.actual) ([string]$row.sqlstate_code) $rawStatus ([string]$row.evidence)
      }
    }
  }

  # T16 Idempotency (second execution on post-T15 DB)
  $m16 = Invoke-Psql -SingleTransaction -File $MigrationFile
  $ok16 = Extract-FirstLine -Text $m16.Output -Pattern 'SEC1RG0B1_OK:'
  $warn16 = Extract-FirstLine -Text $m16.Output -Pattern 'WARNING:'
  $eq16 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t16'); CALL sec1rg0b1t_harness.assert_exact_metadata_equal('after_t15', 'after_t16');"
  $eq16Line = Extract-FirstLine -Text $eq16.Output -Pattern 'HARNESS_EQUALITY_PASS:'
  if ($m16.ExitCode -eq 0 -and -not $warn16 -and $ok16 -and $eq16.ExitCode -eq 0 -and $eq16Line) {
    Add-Result 'T16' 'Idempotency (second execution)' 'SEC1RG0B1_OK, 0 warnings + identical metadata' 'SEC1RG0B1_OK, 0 warnings + identical metadata' '' 'PASS' "$ok16 | $eq16Line"
  } else {
    Add-Result 'T16' 'Idempotency (second execution)' 'Identical state' "exit=$($m16.ExitCode) warn=$warn16 eq=$($eq16.ExitCode)" (Extract-SqlState ($m16.Output + "`n" + $eq16.Output)) 'FAIL' ($m16.Output + "`n" + $eq16.Output)
  }

  # ---------------------------------------------------------------------------
  # T17: Full transaction ROLLBACK restores exact BEFORE state (incl. original ACLs)
  # ---------------------------------------------------------------------------
  Reset-SyntheticFixture -Stage 'T17'
  $migSql = [System.IO.File]::ReadAllText($MigrationFile, [System.Text.Encoding]::UTF8)
  $rbScript = "BEGIN;`n" + $InSessionGuardSql + "`n" + $migSql + "`nROLLBACK;`n"
  $tmpRb = Join-Path $env:TEMP ("sec1rg0b1t_t17_" + [guid]::NewGuid().ToString('N').Substring(0,8) + ".sql")
  try {
    Write-Utf8NoBomFile -Path $tmpRb -Content $rbScript
    $m17 = Invoke-Psql -File $tmpRb
  } finally {
    Remove-Item -LiteralPath $tmpRb -Force -ErrorAction SilentlyContinue
  }
  $ok17 = Extract-FirstLine -Text $m17.Output -Pattern 'SEC1RG0B1_OK:'
  $eq17 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t17'); CALL sec1rg0b1t_harness.assert_exact_metadata_equal('before', 'after_t17');"
  $eq17Line = Extract-FirstLine -Text $eq17.Output -Pattern 'HARNESS_EQUALITY_PASS:'
  if ($m17.ExitCode -eq 0 -and $ok17 -and $eq17.ExitCode -eq 0 -and $eq17Line) {
    Add-Result 'T17' 'Transaction ROLLBACK restores exact BEFORE state (incl. original ACLs)' 'BEFORE == AFTER_ROLLBACK' '100% restored to BEFORE' '' 'PASS' "$ok17 | $eq17Line"
  } else {
    Add-Result 'T17' 'Transaction ROLLBACK' 'BEFORE == AFTER_ROLLBACK' "exit=$($m17.ExitCode) eq=$($eq17.ExitCode)" (Extract-SqlState ($m17.Output + "`n" + $eq17.Output)) 'FAIL' ($m17.Output + "`n" + $eq17.Output)
  }

  # ---------------------------------------------------------------------------
  # T18: Guard 2 rejects unexpected PUBLIC INSERT grant (0 changes)
  # ---------------------------------------------------------------------------
  Reset-SyntheticFixture -Stage 'T18'
  [void](Invoke-PsqlMustSucceed -Stage 'T18_Setup' -SingleTransaction -Command "GRANT INSERT ON TABLE public.service_requests TO PUBLIC; CALL sec1rg0b1t_harness.save_snapshot('before_t18');")
  $m18 = Invoke-Psql -SingleTransaction -File $MigrationFile
  $st18 = Extract-SqlState $m18.Output
  $err18 = Extract-FirstLine -Text $m18.Output -Pattern 'ERROR:'
  $eq18 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t18'); CALL sec1rg0b1t_harness.assert_exact_metadata_equal('before_t18', 'after_t18');"
  $eq18Line = Extract-FirstLine -Text $eq18.Output -Pattern 'HARNESS_EQUALITY_PASS:'
  if ($m18.ExitCode -ne 0 -and $st18 -eq 'P0001' -and $m18.Output -match 'Direct PUBLIC INSERT privilege detected' -and $eq18.ExitCode -eq 0 -and $eq18Line) {
    Add-Result 'T18' 'Guard 2 blocks direct PUBLIC INSERT' 'P0001 + 0 changes' "Blocked ($st18) + 0 changes" $st18 'PASS' "$err18 | $eq18Line"
  } else {
    Add-Result 'T18' 'Guard 2 blocks direct PUBLIC INSERT' 'P0001 + 0 changes' "exit=$($m18.ExitCode) st=$st18 eq=$($eq18.ExitCode)" $st18 'FAIL' ($m18.Output + "`n" + $eq18.Output)
  }

  # ---------------------------------------------------------------------------
  # T19: Guard 2 rejects extra PERMISSIVE INSERT policy (0 changes)
  # ---------------------------------------------------------------------------
  Reset-SyntheticFixture -Stage 'T19'
  [void](Invoke-PsqlMustSucceed -Stage 'T19_Setup' -SingleTransaction -Command "CREATE POLICY sec1rg0b1t_bypass_insert ON public.service_requests AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true); CALL sec1rg0b1t_harness.save_snapshot('before_t19');")
  $m19 = Invoke-Psql -SingleTransaction -File $MigrationFile
  $st19 = Extract-SqlState $m19.Output
  $err19 = Extract-FirstLine -Text $m19.Output -Pattern 'ERROR:'
  $eq19 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t19'); CALL sec1rg0b1t_harness.assert_exact_metadata_equal('before_t19', 'after_t19');"
  $eq19Line = Extract-FirstLine -Text $eq19.Output -Pattern 'HARNESS_EQUALITY_PASS:'
  if ($m19.ExitCode -ne 0 -and $st19 -eq 'P0001' -and $m19.Output -match 'Unexpected PERMISSIVE INSERT/ALL policies present' -and $eq19.ExitCode -eq 0 -and $eq19Line) {
    Add-Result 'T19' 'Guard 2 blocks extra PERMISSIVE INSERT policy' 'P0001 + 0 changes' "Blocked ($st19) + 0 changes" $st19 'PASS' "$err19 | $eq19Line"
  } else {
    Add-Result 'T19' 'Guard 2 blocks extra PERMISSIVE INSERT policy' 'P0001 + 0 changes' "exit=$($m19.ExitCode) st=$st19 eq=$($eq19.ExitCode)" $st19 'FAIL' ($m19.Output + "`n" + $eq19.Output)
  }

  # ---------------------------------------------------------------------------
  # T20a: Step 3 post-verify failure rolls back Step 1 (RLS) and Step 2 (ACL)
  #       Triggered via inherited INSERT from temporary parent role (unmodified SQL)
  # ---------------------------------------------------------------------------
  Reset-SyntheticFixture -Stage 'T20a'
  try {
    [void](Invoke-PsqlMustSucceed -Stage 'T20a_Setup' -SingleTransaction -Command @"
DO `$r`$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'sec1rg0b1t_inherited_ins') THEN
    CREATE ROLE sec1rg0b1t_inherited_ins NOLOGIN;
  END IF;
  GRANT INSERT ON TABLE public.service_requests TO sec1rg0b1t_inherited_ins;
  GRANT sec1rg0b1t_inherited_ins TO authenticated;
END `$r`$;
CALL sec1rg0b1t_harness.save_snapshot('before_t20a');
"@)

    $m20a = Invoke-Psql -SingleTransaction -File $MigrationFile
    $st20a = Extract-SqlState $m20a.Output
    $err20a = Extract-FirstLine -Text $m20a.Output -Pattern 'ERROR:'
    $eq20a = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t20a'); CALL sec1rg0b1t_harness.assert_exact_metadata_equal('before_t20a', 'after_t20a');"
    $eq20aLine = Extract-FirstLine -Text $eq20a.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m20a.ExitCode -ne 0 -and $st20a -eq 'P0001' -and $m20a.Output -match 'SEC1RG0B1_VERIFY_FAIL:' -and $eq20a.ExitCode -eq 0 -and $eq20aLine) {
      Add-Result 'T20a' 'Post-verify failure rolls back Steps 1 & 2 completely' 'P0001 SEC1RG0B1_VERIFY_FAIL + 0 changes' "Rolled back ($st20a) + 0 changes" $st20a 'PASS' "$err20a | $eq20aLine"
    } else {
      Add-Result 'T20a' 'Post-verify failure rolls back Steps 1 & 2 completely' 'P0001 + 0 changes' "exit=$($m20a.ExitCode) st=$st20a eq=$($eq20a.ExitCode)" $st20a 'FAIL' ($m20a.Output + "`n" + $eq20a.Output)
    }
  } finally {
    $cl20a = Invoke-Psql -SingleTransaction -Command @"
DO `$cl`$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'sec1rg0b1t_inherited_ins') THEN
    REVOKE sec1rg0b1t_inherited_ins FROM authenticated;
    REVOKE ALL PRIVILEGES ON TABLE public.service_requests FROM sec1rg0b1t_inherited_ins;
    DROP ROLE sec1rg0b1t_inherited_ins;
  END IF;
END `$cl`$;
"@
    if ($cl20a.ExitCode -ne 0) {
      $cleanupFailed = $true
      $integrityErrors.Add("T20a cleanup failed (exit=$($cl20a.ExitCode)): $($cl20a.Output)")
      Write-Warning "CLEANUP_FAIL [T20a]: $($cl20a.Output)"
    }
  }

  # ---------------------------------------------------------------------------
  # T20b: Timeout & transaction contract (autocommit without -1 -> Guard 0 blocks)
  #       In-session guard runs on the SAME connection before $MigrationFile.
  # ---------------------------------------------------------------------------
  Reset-SyntheticFixture -Stage 'T20b'
  $m20b = Invoke-Psql -File $MigrationFile # Intentionally NO -SingleTransaction
  $st20b = Extract-SqlState $m20b.Output
  $warn20b = Extract-FirstLine -Text $m20b.Output -Pattern 'WARNING:'
  $err20b = Extract-FirstLine -Text $m20b.Output -Pattern 'ERROR:'
  $eq20b = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b1t_harness.save_snapshot('after_t20b'); CALL sec1rg0b1t_harness.assert_exact_metadata_equal('before', 'after_t20b');"
  $eq20bLine = Extract-FirstLine -Text $eq20b.Output -Pattern 'HARNESS_EQUALITY_PASS:'
  if ($m20b.ExitCode -ne 0 -and $st20b -eq 'P0001' -and $m20b.Output -match 'SEC1RG0B1_GUARD_FAIL:.*lock_timeout' -and $eq20b.ExitCode -eq 0 -and $eq20bLine) {
    Add-Result 'T20b' 'Autocommit without explicit transaction (SET LOCAL contract)' 'WARNING + P0001 Guard 0 + 0 changes' "Blocked ($st20b) + 0 changes" $st20b 'PASS' "$warn20b | $err20b | $eq20bLine"
  } else {
    Add-Result 'T20b' 'Autocommit without explicit transaction' 'P0001 Guard 0' "exit=$($m20b.ExitCode) st=$st20b eq=$($eq20b.ExitCode)" $st20b 'FAIL' ($m20b.Output + "`n" + $eq20b.Output)
  }

  # Leave dedicated test DB restored cleanly to baseline (errors block PASS)
  try {
    Reset-SyntheticFixture -Stage 'FinalCleanup'
  } catch {
    $cleanupFailed = $true
    $integrityErrors.Add("FinalCleanup failed: $($_.Exception.Message)")
    Write-Warning "CLEANUP_FAIL [FinalCleanup]: $($_.Exception.Message)"
  }

  # ---------------------------------------------------------------------------
  # 3. Strict completeness, uniqueness, and status validation (fail-closed)
  # ---------------------------------------------------------------------------
  $seenIds = @{}
  $duplicateIds = [System.Collections.Generic.List[string]]::new()
  $invalidStatuses = [System.Collections.Generic.List[string]]::new()

  foreach ($r in $results) {
    if ($r.Status -ne 'PASS' -and $r.Status -ne 'FAIL') {
      $invalidStatuses.Add("$($r.TestId):$($r.Status)")
    }
    if ($seenIds.ContainsKey($r.TestId)) {
      $duplicateIds.Add($r.TestId)
    } else {
      $seenIds[$r.TestId] = $true
    }
  }

  $missingIds = @($ExpectedTestIds | Where-Object { -not $seenIds.ContainsKey($_) })
  $unexpectedIds = @($seenIds.Keys | Where-Object { $ExpectedTestIds -notcontains $_ })

  if ($missingIds.Count -gt 0) {
    $integrityErrors.Add("Missing expected test IDs: $($missingIds -join ', ')")
  }
  if ($duplicateIds.Count -gt 0) {
    $integrityErrors.Add("Duplicate test IDs detected: $($duplicateIds -join ', ')")
  }
  if ($unexpectedIds.Count -gt 0) {
    $integrityErrors.Add("Unexpected test IDs detected: $($unexpectedIds -join ', ')")
  }
  if ($invalidStatuses.Count -gt 0) {
    $integrityErrors.Add("Invalid statuses detected: $($invalidStatuses -join ', ')")
  }

  $passCount = @($results | Where-Object { $_.Status -eq 'PASS' }).Count
  $failCount = @($results | Where-Object { $_.Status -eq 'FAIL' }).Count
  $overallPassed = (
    $failCount -eq 0 -and
    $passCount -eq $ExpectedTestIds.Count -and
    $integrityErrors.Count -eq 0 -and
    (-not $cleanupFailed)
  )

  Write-Host ""
  Write-Host ("=== SEC.1RG.0B.1T SUMMARY: PASS={0}/{1}, FAIL={2}, MISSING={3}, DUP={4}, CLEANUP_FAIL={5}, OVERALL={6} ===" -f `
    $passCount, $ExpectedTestIds.Count, $failCount, $missingIds.Count, $duplicateIds.Count, $cleanupFailed, ($(if ($overallPassed) { 'PASS' } else { 'FAIL' })))

  if ($integrityErrors.Count -gt 0) {
    foreach ($ie in $integrityErrors) {
      Write-Warning "INTEGRITY_ERROR: $ie"
    }
  }

  if ($JsonOutPath) {
    $jsonReport = [pscustomobject]@{
      verifiedTarget   = $verifiedBanner
      migrationSha256  = $actualHash
      expectedCount    = $ExpectedTestIds.Count
      passCount        = $passCount
      failCount        = $failCount
      totalCount       = $results.Count
      missingIds       = $missingIds
      duplicateIds     = @($duplicateIds)
      unexpectedIds    = $unexpectedIds
      cleanupFailed    = $cleanupFailed
      integrityErrors  = @($integrityErrors)
      overallPassed    = $overallPassed
      results          = $results
    } | ConvertTo-Json -Depth 6
    Write-Utf8NoBomFile -Path $JsonOutPath -Content $jsonReport
  }

  if (-not $overallPassed) { exit 1 }
} finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:PGPASSFILE -ErrorAction SilentlyContinue
  Remove-Item Env:PGOPTIONS -ErrorAction SilentlyContinue
  Remove-Item Env:LC_MESSAGES -ErrorAction SilentlyContinue
  Remove-Item Env:PGCLIENTENCODING -ErrorAction SilentlyContinue
}
