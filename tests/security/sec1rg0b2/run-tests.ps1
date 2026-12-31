<#
.SYNOPSIS
  SEC.1RG.0B.2B — Fail-Closed Isolated Local PG 17 EXPAND Test Runner (E1–E16)

.DESCRIPTION
  Runs isolated contract verification of the EXPAND migration:
    supabase/migrations/20261231142115_companies_public_projection_expand.sql
  against an ALREADY EXISTING, dedicated local PG 17 database (sec1rg0b2_test)
  on the local PostgreSQL Test Lab cluster (127.0.0.1:55433).

  STRICT SAFETY INVARIANTS (FAIL-CLOSED):
    - NEVER creates a cluster or database automatically.
    - NEVER modifies pg_hba.conf and NEVER allows 'trust'.
    - NEVER connects to LIVE (7632885393857617092) or STAGING (7709920285411005668).
    - NEVER targets postgres, template0, template1, or sec1rg0b1t_test.
    - NEVER modifies existing cluster-wide roles.
    - Eliminates TOCTOU: EVERY psql call runs an in-session identity & no-trust
      guard on the SAME connection/transaction BEFORE any statement.
    - Rejects \c / \connect / shell-escape meta-commands in SQL inputs.
    - Checks ExitCode of EVERY psql invocation (zero Out-Null swallowing) and
      validates full completeness of E1–E16 from structured JSON results.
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
$ForbiddenDbNames = @('postgres', 'template0', 'template1', 'sec1rg0b1t_test')
$ExpectedMigrationSha256 = '269941F23454D7FD53A7B1945EC1ABF006375EA732D310ECC2E9B51ECEB81495'

$ExpectedTestIds = @(
  'E12', 'E13',
  'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10', 'E11',
  'E14', 'E15', 'E16', 'E17a', 'E17b', 'E17c'
)

function Write-Utf8NoBomFile {
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $true)][string]$Content
  )
  [System.IO.File]::WriteAllText($Path, $Content, [System.Text.UTF8Encoding]::new($false))
}

function Normalize-AbsoluteWindowsPath {
  param(
    [Parameter(Mandatory = $true)][string]$RawPath,
    [Parameter(Mandatory = $true)][string]$Label
  )
  $trimmed = $RawPath.Trim()
  if ([string]::IsNullOrWhiteSpace($trimmed) -or $trimmed -match '[\r\n\0]') {
    throw "BLOCKER: Invalid $Label."
  }
  if ($trimmed -match '^\\\\' -or $trimmed -match '^//' -or $trimmed -notmatch '^[A-Za-z]:[\\/]') {
    throw "BLOCKER: $Label must be a drive-rooted absolute Windows path: '$RawPath'"
  }
  if ($trimmed -match '(?:\A|[\\/])\.{1,2}(?:[\\/]|\z)') {
    throw "BLOCKER: $Label contains relative path segments: '$RawPath'"
  }
  $fullWin = [System.IO.Path]::GetFullPath($trimmed)
  $normInput = (($trimmed -replace '\\', '/').TrimEnd('/')) -replace '/{2,}', '/'
  $normFull  = (($fullWin -replace '\\', '/').TrimEnd('/')) -replace '/{2,}', '/'
  if ($normInput.ToLowerInvariant() -ne $normFull.ToLowerInvariant()) {
    throw "BLOCKER: $Label is ambiguous after canonicalization ('$RawPath' -> '$fullWin')."
  }
  $canon = $normFull.ToLowerInvariant()
  if ($canon -notmatch '^[a-z]:/.+') {
    throw "BLOCKER: $Label cannot be a drive root: '$RawPath'"
  }
  return $canon
}

function Escape-SqlLiteral { param([string]$Value) return ($Value -replace "'", "''") }

function Assert-NoMetaReconnect {
  param([string]$SqlText, [string]$SourceName)
  if ($SqlText -match '(?im)^\s*\\(?:c|connect|!|i|ir|include|include_relative)(?:\s|$)') {
    throw "BLOCKER: Disallowed psql meta-command detected in $SourceName."
  }
}

# 0. Pre-flight validation (fail-closed)
if ($ForbiddenClusterIds.ContainsKey($ExpectedSystemIdentifier)) {
  throw "BLOCKER: ExpectedSystemIdentifier matches forbidden cloud cluster $($ForbiddenClusterIds[$ExpectedSystemIdentifier])!"
}
if ($ForbiddenDbNames -contains $ExpectedDatabase.ToLowerInvariant()) {
  throw "BLOCKER: ExpectedDatabase '$ExpectedDatabase' is forbidden for SEC.1RG.0B.2B."
}
$NormalizedExpectedDataDir = Normalize-AbsoluteWindowsPath -RawPath $ExpectedDataDirectory -Label 'ExpectedDataDirectory'

$ScriptDir     = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot      = (Resolve-Path (Join-Path $ScriptDir '..\..\..')).Path
$MigrationFile = Join-Path $RepoRoot 'supabase\migrations\20261231142115_companies_public_projection_expand.sql'
$FixtureFile   = Join-Path $ScriptDir 'fixture.sql'
$HarnessFile   = Join-Path $ScriptDir 'runtime_tests.sql'

foreach ($f in @($MigrationFile, $FixtureFile, $HarnessFile)) {
  if (-not (Test-Path -LiteralPath $f)) { throw "Required file missing: $f" }
  Assert-NoMetaReconnect -SqlText ([System.IO.File]::ReadAllText($f, [System.Text.Encoding]::UTF8)) -SourceName $f
}

$actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $MigrationFile).Hash.ToUpperInvariant()
if ($actualHash -ne $ExpectedMigrationSha256) {
  throw "BLOCKER: Migration SHA-256 mismatch! Expected=$ExpectedMigrationSha256 Actual=$actualHash"
}

$PsqlExe = Join-Path $PgBinDir 'psql.exe'
if (-not (Test-Path -LiteralPath $PsqlExe)) { throw "BLOCKER: psql.exe not found at $PsqlExe" }
$psqlVer = (& $PsqlExe --version 2>&1 | Out-String).Trim()
if ($psqlVer -notmatch '17\.') { throw "BLOCKER: Expected PG 17 psql, got: $psqlVer" }

# 1. Strip inherited PG*/DATABASE_URL env vars & enforce UTF-8
foreach ($v in @('PGHOST','PGHOSTADDR','PGPORT','PGDATABASE','PGUSER','PGPASSWORD','PGPASSFILE','PGSERVICE','PGSERVICEFILE','PGOPTIONS','PGSSLMODE','PGREQUIRESSL','PGAPPNAME','PGCLIENTENCODING','DATABASE_URL','DIRECT_URL','SUPABASE_DB_URL')) {
  Remove-Item -Path "Env:$v" -ErrorAction SilentlyContinue
}
$env:LC_MESSAGES = 'C'
$env:PGCLIENTENCODING = 'UTF8'
$env:PGOPTIONS = '-c lc_messages=C'

if ($PgPassFile) {
  if (-not (Test-Path -LiteralPath $PgPassFile)) { throw "BLOCKER: PgPassFile not found: $PgPassFile" }
  $env:PGPASSFILE = $PgPassFile
} elseif ($PromptPassword) {
  $sec = Read-Host -Prompt "Enter local PG17 password for $User@$ExpectedHost`:$ExpectedPort/$ExpectedDatabase" -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { $env:PGPASSWORD = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr) }
  finally { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

# 2. In-session fail-closed target identity & no-trust guard (eliminates TOCTOU)
$escDb      = Escape-SqlLiteral $ExpectedDatabase
$escSysId   = Escape-SqlLiteral $ExpectedSystemIdentifier
$escDataDir = Escape-SqlLiteral $NormalizedExpectedDataDir
$escUser    = Escape-SqlLiteral $User

$InSessionGuardSql = @"
DO `$sec1rg0b2_guard`$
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
  IF v_ver !~ '^17\.' THEN RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected PG 17.x, got %', v_ver; END IF;
  IF v_addr <> '127.0.0.1' THEN RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected 127.0.0.1, got %', v_addr; END IF;
  IF v_port <> '$ExpectedPort' THEN RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected port $ExpectedPort, got %', v_port; END IF;
  IF v_db <> '$escDb' OR pg_catalog.lower(v_db) IN ('postgres','template0','template1','sec1rg0b1t_test') THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Unexpected DB %', v_db;
  END IF;
  IF v_sysid <> '$escSysId' THEN RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected sysid $escSysId, got %', v_sysid; END IF;
  IF v_datadir <> '$escDataDir' THEN RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected datadir $escDataDir, got %', v_datadir; END IF;
  IF v_user <> '$escUser' THEN RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Expected user $escUser, got %', v_user; END IF;
  SELECT pg_catalog.count(*) FILTER (WHERE auth_method = 'trust'),
         pg_catalog.count(*) FILTER (WHERE error IS NOT NULL)
  INTO v_trust_cnt, v_hba_errors FROM pg_catalog.pg_hba_file_rules;
  IF v_trust_cnt > 0 OR v_hba_errors > 0 THEN
    RAISE EXCEPTION 'ISOLATION_GATE_FAIL: Unsafe pg_hba_file_rules (trust=%, errors=%).', v_trust_cnt, v_hba_errors;
  END IF;
END
`$sec1rg0b2_guard`$;
"@

$results = [System.Collections.Generic.List[object]]::new()
$integrityErrors = [System.Collections.Generic.List[string]]::new()
$cleanupFailed = $false
$fatalError = ''
$verifiedBanner = ''
$targetVerified = $false

function Invoke-Psql {
  param([string]$File = '', [string]$Command = '', [switch]$SingleTransaction, [switch]$TuplesOnly)
  if (-not $File -and -not $Command) { throw "INTERNAL_ERROR: Invoke-Psql requires -File or -Command." }
  if ($File) { Assert-NoMetaReconnect -SqlText ([System.IO.File]::ReadAllText($File, [System.Text.Encoding]::UTF8)) -SourceName $File }
  if ($Command) { Assert-NoMetaReconnect -SqlText $Command -SourceName 'inline -Command' }

  $psqlArgs = @('-X','-w','-h',$ExpectedHost,'-p',"$ExpectedPort",'-U',$User,'-d',$ExpectedDatabase,'-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose')
  if ($SingleTransaction) { $psqlArgs += '-1' }
  if ($TuplesOnly) { $psqlArgs += @('-t','-A') }
  $psqlArgs += @('-c', $InSessionGuardSql)
  if ($File) { $psqlArgs += @('-f', $File) } else { $psqlArgs += @('-c', $Command) }

  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try { $out = & $PsqlExe @psqlArgs 2>&1; $code = $LASTEXITCODE }
  finally { $ErrorActionPreference = $prevEap }
  return [pscustomobject]@{ ExitCode = $code; Output = (($out | ForEach-Object { $_.ToString() }) -join "`n") }
}

function Invoke-PsqlMustSucceed {
  param([Parameter(Mandatory = $true)][string]$Stage, [string]$File = '', [string]$Command = '', [switch]$SingleTransaction, [switch]$TuplesOnly)
  $res = Invoke-Psql -File $File -Command $Command -SingleTransaction:$SingleTransaction -TuplesOnly:$TuplesOnly
  if ($res.ExitCode -ne 0) { throw "PSQL_FAIL [$Stage]: ExitCode=$($res.ExitCode). Output: $($res.Output)" }
  return $res
}

function Extract-SqlState { param([string]$Text) if ($Text -match '(?:ERROR|BŁĄD):\s+([0-9A-Z]{5}):') { return $Matches[1] }; return '' }
function Extract-FirstLine {
  param([string]$Text, [string]$Pattern)
  if ([string]::IsNullOrEmpty($Text)) { return '' }
  foreach ($l in ($Text -split "`r?`n")) { $t = $l.Trim(); if ($t -match $Pattern) { return $t } }
  return ''
}

function Add-Result {
  param([string]$Id, [string]$Sub, [string]$Expected, [string]$Actual, [string]$SqlState = '', [ValidateSet('PASS','FAIL')][string]$Status, [string]$Evidence = '')
  $results.Add([pscustomobject]@{ TestId=$Id; Subcase=$Sub; Expected=$Expected; Actual=$Actual; SqlState=$SqlState; Status=$Status; Evidence=$Evidence })
  Write-Host ("[{0}] {1} | {2} -> {3}" -f $Status, $Id, $Sub, $Actual)
  if ($Status -eq 'FAIL') {
    Write-Host ("    SQLSTATE : {0}" -f ($(if ($SqlState) { $SqlState } else { '<none>' })))
    if (-not [string]::IsNullOrWhiteSpace($Evidence)) {
      Write-Host "    PG OUTPUT:"
      foreach ($evLine in ($Evidence -split "`r?`n")) {
        Write-Host ("      {0}" -f $evLine)
      }
    }
  }
}

function Reset-SyntheticFixture {
  param([string]$Stage)
  [void](Invoke-PsqlMustSucceed -Stage "Reset:${Stage}:fixture" -SingleTransaction -File $FixtureFile)
  [void](Invoke-PsqlMustSucceed -Stage "Reset:${Stage}:harness" -SingleTransaction -File $HarnessFile)
  [void](Invoke-PsqlMustSucceed -Stage "Reset:${Stage}:snapshot" -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('before');")
}

try {
  try {
    $idCheck = Invoke-PsqlMustSucceed -Stage 'InitialIdentity' -TuplesOnly -Command "SELECT 'SEC1RG0B2_ID:' || pg_catalog.current_setting('server_version') || '|' || pg_catalog.current_database() || '|' || (SELECT system_identifier::text FROM pg_catalog.pg_control_system());"
    $verifiedBanner = Extract-FirstLine -Text $idCheck.Output -Pattern '^SEC1RG0B2_ID:'
    $targetVerified = $true
    Write-Host "=== SEC.1RG.0B.2B EXPAND Isolated Runner ==="
    Write-Host "Verified Target : $verifiedBanner"
    Write-Host "Migration SHA256: $actualHash"

    # E12: Apply EXPAND migration (-1)
    Reset-SyntheticFixture -Stage 'E12'
    $m12 = Invoke-Psql -SingleTransaction -File $MigrationFile
    $ok12 = Extract-FirstLine -Text $m12.Output -Pattern 'SEC1RG0B2_EXPAND_OK:'
    $warn12 = Extract-FirstLine -Text $m12.Output -Pattern 'WARNING:'
    if ($m12.ExitCode -eq 0 -and -not $warn12 -and $ok12) {
      Add-Result 'E12' 'Apply EXPAND migration (-1)' 'SEC1RG0B2_EXPAND_OK, 0 warnings' 'SEC1RG0B2_EXPAND_OK, 0 warnings' '' 'PASS' $ok12
    } else {
      $st12 = Extract-SqlState $m12.Output
      $err12 = Extract-FirstLine -Text $m12.Output -Pattern '(?:ERROR|BŁĄD):'
      Add-Result 'E12' 'Apply EXPAND migration (-1)' 'SEC1RG0B2_EXPAND_OK, 0 warnings' "exit=$($m12.ExitCode) sqlstate=$st12 warn=$warn12 err=$err12" $st12 'FAIL' $m12.Output
      throw "E12 failed (exit=$($m12.ExitCode), sqlstate=$st12); aborting dependent EXPAND tests."
    }

    # E13: BEFORE/AFTER scoped metadata diff
    $e13 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e12'); CALL sec1rg0b2_harness.assert_e13_expand_diff('before', 'after_e12');"
    $e13Line = Extract-FirstLine -Text $e13.Output -Pattern 'E13_PASS:'
    if ($e13.ExitCode -eq 0 -and $e13Line) {
      Add-Result 'E13' 'BEFORE/AFTER EXPAND scoped metadata diff' 'public.companies untouched; new objects exact' 'Scoped diff verified' '' 'PASS' $e13Line
    } else {
      $st13 = Extract-SqlState $e13.Output
      Add-Result 'E13' 'BEFORE/AFTER EXPAND scoped metadata diff' 'E13_PASS' "exit=$($e13.ExitCode) sqlstate=$st13" $st13 'FAIL' $e13.Output
    }

    # E1-E11: EXPAND runtime suite (JSON results)
    $runSuite = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.run_expand_runtime_suite();"
    if ($runSuite.ExitCode -ne 0) { $integrityErrors.Add("E1-E11 run_expand_runtime_suite exited $($runSuite.ExitCode): $($runSuite.Output)") }

    $rowsRes = Invoke-Psql -TuplesOnly -Command "SELECT 'SEC1RG0B2_RESULTS_JSON:' || sec1rg0b2_harness.export_test_results_json();"
    if ($rowsRes.ExitCode -ne 0) {
      $integrityErrors.Add("E1-E11 export_test_results_json failed (exit=$($rowsRes.ExitCode)): $($rowsRes.Output)")
    } else {
      $jLine = Extract-FirstLine -Text $rowsRes.Output -Pattern '^SEC1RG0B2_RESULTS_JSON:'
      if (-not $jLine) {
        $integrityErrors.Add("E1-E11 missing JSON line.")
      } else {
        $parsed = @()
        try { $parsed = @($jLine.Substring('SEC1RG0B2_RESULTS_JSON:'.Length) | ConvertFrom-Json) }
        catch { $integrityErrors.Add("E1-E11 JSON parse error: $($_.Exception.Message)") }
        if ($parsed.Count -eq 0) { $integrityErrors.Add("E1-E11 returned 0 rows.") }
        foreach ($row in $parsed) {
          $st = [string]$row.status
          if ($st -ne 'PASS' -and $st -ne 'FAIL') { $integrityErrors.Add("Invalid status '$st' for '$($row.test_id)'"); $st = 'FAIL' }
          Add-Result ([string]$row.test_id) ([string]$row.subcase) ([string]$row.expected) ([string]$row.actual) ([string]$row.sqlstate_code) $st ([string]$row.evidence)
        }
      }
    }

    # E14: Idempotency
    $m14 = Invoke-Psql -SingleTransaction -File $MigrationFile
    $ok14 = Extract-FirstLine -Text $m14.Output -Pattern 'SEC1RG0B2_EXPAND_OK:'
    $warn14 = Extract-FirstLine -Text $m14.Output -Pattern 'WARNING:'
    $eq14 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e14'); CALL sec1rg0b2_harness.assert_exact_metadata_equal('after_e12', 'after_e14');"
    $eq14Line = Extract-FirstLine -Text $eq14.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m14.ExitCode -eq 0 -and -not $warn14 -and $ok14 -and $eq14.ExitCode -eq 0 -and $eq14Line) {
      Add-Result 'E14' 'Idempotency (second execution)' 'SEC1RG0B2_EXPAND_OK + identical metadata' 'Idempotent PASS' '' 'PASS' "$ok14 | $eq14Line"
    } else {
      $st14 = Extract-SqlState ($m14.Output + "`n" + $eq14.Output)
      $err14 = Extract-FirstLine -Text ($m14.Output + "`n" + $eq14.Output) -Pattern '(?:ERROR|BŁĄD):'
      Add-Result 'E14' 'Idempotency (second execution)' 'Identical state' "exit=$($m14.ExitCode) sqlstate=$st14 warn=$warn14 eq=$($eq14.ExitCode) err=$err14" $st14 'FAIL' ($m14.Output + "`n" + $eq14.Output)
    }

    # E15: Transaction ROLLBACK restores exact BEFORE state
    Reset-SyntheticFixture -Stage 'E15'
    $migSql = [System.IO.File]::ReadAllText($MigrationFile, [System.Text.Encoding]::UTF8)
    $rbScript = "BEGIN;`n" + $InSessionGuardSql + "`n" + $migSql + "`nROLLBACK;`n"
    $tmpRb = Join-Path $env:TEMP ("sec1rg0b2_e15_" + [guid]::NewGuid().ToString('N').Substring(0,8) + ".sql")
    try { Write-Utf8NoBomFile -Path $tmpRb -Content $rbScript; $m15 = Invoke-Psql -File $tmpRb }
    finally { Remove-Item -LiteralPath $tmpRb -Force -ErrorAction SilentlyContinue }
    $ok15 = Extract-FirstLine -Text $m15.Output -Pattern 'SEC1RG0B2_EXPAND_OK:'
    $eq15 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e15'); CALL sec1rg0b2_harness.assert_exact_metadata_equal('before', 'after_e15');"
    $eq15Line = Extract-FirstLine -Text $eq15.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m15.ExitCode -eq 0 -and $ok15 -and $eq15.ExitCode -eq 0 -and $eq15Line) {
      Add-Result 'E15' 'Transaction ROLLBACK restores exact BEFORE state' 'BEFORE == AFTER_ROLLBACK' '100% restored' '' 'PASS' "$ok15 | $eq15Line"
    } else {
      $st15 = Extract-SqlState ($m15.Output + "`n" + $eq15.Output)
      Add-Result 'E15' 'Transaction ROLLBACK' 'BEFORE == AFTER_ROLLBACK' "exit=$($m15.ExitCode) sqlstate=$st15 eq=$($eq15.ExitCode)" $st15 'FAIL' ($m15.Output + "`n" + $eq15.Output)
    }

    # E16: Guard 0 blocks autocommit (no -1) with 0 changes
    Reset-SyntheticFixture -Stage 'E16'
    $m16 = Invoke-Psql -File $MigrationFile
    $st16 = Extract-SqlState $m16.Output
    $err16 = Extract-FirstLine -Text $m16.Output -Pattern 'ERROR:'
    $eq16 = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e16'); CALL sec1rg0b2_harness.assert_exact_metadata_equal('before', 'after_e16');"
    $eq16Line = Extract-FirstLine -Text $eq16.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m16.ExitCode -ne 0 -and $st16 -eq 'P0001' -and $m16.Output -match 'SEC1RG0B2_GUARD_FAIL:.*lock_timeout' -and $eq16.ExitCode -eq 0 -and $eq16Line) {
      Add-Result 'E16' 'Guard 0 blocks autocommit without explicit transaction' 'P0001 + 0 changes' "Blocked ($st16) + 0 changes" $st16 'PASS' "$err16 | $eq16Line"
    } else {
      Add-Result 'E16' 'Guard 0 blocks autocommit' 'P0001 + 0 changes' "exit=$($m16.ExitCode) st=$st16 eq=$($eq16.ExitCode)" $st16 'FAIL' ($m16.Output + "`n" + $eq16.Output)
    }

    # E17a: Guard 2 blocks overwriting partial / foreign existing object (0 changes)
    Reset-SyntheticFixture -Stage 'E17a'
    [void](Invoke-PsqlMustSucceed -Stage 'E17a_Setup' -SingleTransaction -Command "CREATE VIEW public.public_companies AS SELECT 1 AS dummy_col; CALL sec1rg0b2_harness.save_snapshot('before_e17a');")
    $m17a = Invoke-Psql -SingleTransaction -File $MigrationFile
    $st17a = Extract-SqlState $m17a.Output
    $err17a = Extract-FirstLine -Text $m17a.Output -Pattern 'ERROR:'
    $eq17a = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e17a'); CALL sec1rg0b2_harness.assert_exact_metadata_equal('before_e17a', 'after_e17a');"
    $eq17aLine = Extract-FirstLine -Text $eq17a.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m17a.ExitCode -ne 0 -and $st17a -eq 'P0001' -and $m17a.Output -match 'SEC1RG0B2_GUARD_FAIL:.*Partial EXPAND state' -and $eq17a.ExitCode -eq 0 -and $eq17aLine) {
      Add-Result 'E17a' 'Guard 2 blocks partial/foreign pre-existing object collision' 'P0001 Guard 2 + 0 changes' "Blocked ($st17a) + 0 changes" $st17a 'PASS' "$err17a | $eq17aLine"
    } else {
      Add-Result 'E17a' 'Guard 2 blocks partial/foreign pre-existing object collision' 'P0001 Guard 2 + 0 changes' "exit=$($m17a.ExitCode) st=$st17a eq=$($eq17a.ExitCode)" $st17a 'FAIL' ($m17a.Output + "`n" + $eq17a.Output)
    }

    # E17b: Guard 2 detects tampered view definition (unmasked nip) WITH preserved SEC.1RG.0B.2B marker
    Reset-SyntheticFixture -Stage 'E17b'
    [void](Invoke-PsqlMustSucceed -Stage 'E17b_BaselineExpand' -SingleTransaction -File $MigrationFile)
    [void](Invoke-PsqlMustSucceed -Stage 'E17b_TamperView' -SingleTransaction -Command @"
CREATE OR REPLACE VIEW public.public_companies
WITH (security_barrier = true, security_invoker = false) AS
SELECT
  c.id, c.slug, c.name, c.description, c.industry, c.industries, c.service_types,
  c.country_code, c.location_voivodeship, c.location_city, c.website_url, c.is_verified, c.created_at,
  c.nip, c.regon, c.krs, c.legal_form, c.business_status, c.primary_pkd, c.location_full_address,
  c.presentation_file_name
FROM public.companies c
WHERE c.is_verified = true
   OR EXISTS (SELECT 1 FROM public.offers o WHERE o.company_id = c.id AND o.status = 'active'::public.offer_status);
COMMENT ON VIEW public.public_companies IS 'SEC.1RG.0B.2B tampered view preserving marker';
CALL sec1rg0b2_harness.save_snapshot('before_e17b');
"@)
    $m17b = Invoke-Psql -SingleTransaction -File $MigrationFile
    $st17b = Extract-SqlState $m17b.Output
    $err17b = Extract-FirstLine -Text $m17b.Output -Pattern 'ERROR:'
    $eq17b = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e17b'); CALL sec1rg0b2_harness.assert_exact_metadata_equal('before_e17b', 'after_e17b');"
    $eq17bLine = Extract-FirstLine -Text $eq17b.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m17b.ExitCode -ne 0 -and $st17b -eq 'P0001' -and $m17b.Output -match 'SEC1RG0B2_GUARD_FAIL:.*pg_get_viewdef' -and $eq17b.ExitCode -eq 0 -and $eq17bLine) {
      Add-Result 'E17b' 'Guard 2 blocks tampered view definition despite preserved marker' 'P0001 Guard 2 + 0 changes' "Blocked ($st17b) + 0 changes" $st17b 'PASS' "$err17b | $eq17bLine"
    } else {
      Add-Result 'E17b' 'Guard 2 blocks tampered view definition despite preserved marker' 'P0001 Guard 2 + 0 changes' "exit=$($m17b.ExitCode) st=$st17b eq=$($eq17b.ExitCode)" $st17b 'FAIL' ($m17b.Output + "`n" + $eq17b.Output)
    }

    # E17c: Guard 2 detects tampered function definition WITH preserved SEC.1RG.0B.2B marker
    Reset-SyntheticFixture -Stage 'E17c'
    [void](Invoke-PsqlMustSucceed -Stage 'E17c_BaselineExpand' -SingleTransaction -File $MigrationFile)
    [void](Invoke-PsqlMustSucceed -Stage 'E17c_TamperFunc' -SingleTransaction -Command @"
CREATE OR REPLACE FUNCTION public.is_company_verified(p_company_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS `$tamper`$ SELECT true; `$tamper`$;
COMMENT ON FUNCTION public.is_company_verified(uuid) IS 'SEC.1RG.0B.2B tampered function preserving marker';
CALL sec1rg0b2_harness.save_snapshot('before_e17c');
"@)
    $m17c = Invoke-Psql -SingleTransaction -File $MigrationFile
    $st17c = Extract-SqlState $m17c.Output
    $err17c = Extract-FirstLine -Text $m17c.Output -Pattern 'ERROR:'
    $eq17c = Invoke-Psql -SingleTransaction -Command "CALL sec1rg0b2_harness.save_snapshot('after_e17c'); CALL sec1rg0b2_harness.assert_exact_metadata_equal('before_e17c', 'after_e17c');"
    $eq17cLine = Extract-FirstLine -Text $eq17c.Output -Pattern 'HARNESS_EQUALITY_PASS:'
    if ($m17c.ExitCode -ne 0 -and $st17c -eq 'P0001' -and $m17c.Output -match 'SEC1RG0B2_GUARD_FAIL:.*public\.is_company_verified\(uuid\) prosrc body mismatch' -and $eq17c.ExitCode -eq 0 -and $eq17cLine) {
      Add-Result 'E17c' 'Guard 2 blocks tampered function definition despite preserved marker' 'P0001 Guard 2 + 0 changes' "Blocked ($st17c) + 0 changes" $st17c 'PASS' "$err17c | $eq17cLine"
    } else {
      Add-Result 'E17c' 'Guard 2 blocks tampered function definition despite preserved marker' 'P0001 Guard 2 + 0 changes' "exit=$($m17c.ExitCode) st=$st17c eq=$($eq17c.ExitCode)" $st17c 'FAIL' ($m17c.Output + "`n" + $eq17c.Output)
    }
  } catch {
    $fatalError = $_.Exception.Message
    $integrityErrors.Add("FATAL_ABORT: $fatalError")
    Write-Host ""
    Write-Host "[FATAL] Runner aborted unexpectedly:"
    foreach ($fLine in ($fatalError -split "`r?`n")) {
      Write-Host ("  {0}" -f $fLine)
    }
  }

  # Final cleanup (always attempted if target was verified; errors NEVER hidden)
  if ($targetVerified) {
    try { Reset-SyntheticFixture -Stage 'FinalCleanup' }
    catch {
      $cleanupFailed = $true
      $integrityErrors.Add("FinalCleanup failed: $($_.Exception.Message)")
      Write-Warning "CLEANUP_FAIL [FinalCleanup]: $($_.Exception.Message)"
    }
  }

  # 3. Completeness, uniqueness, status validation (ALWAYS printed, even on abort)
  $seen = @{}; $dups = [System.Collections.Generic.List[string]]::new(); $invalidStatuses = [System.Collections.Generic.List[string]]::new()
  foreach ($r in $results) {
    if ($r.Status -ne 'PASS' -and $r.Status -ne 'FAIL') { $invalidStatuses.Add("$($r.TestId):$($r.Status)") }
    if ($seen.ContainsKey($r.TestId)) { $dups.Add($r.TestId) } else { $seen[$r.TestId] = $true }
  }
  $missing = @($ExpectedTestIds | Where-Object { -not $seen.ContainsKey($_) })
  $unexpected = @($seen.Keys | Where-Object { $ExpectedTestIds -notcontains $_ })
  if ($missing.Count -gt 0) { $integrityErrors.Add("Missing IDs: $($missing -join ', ')") }
  if ($dups.Count -gt 0) { $integrityErrors.Add("Duplicate IDs: $($dups -join ', ')") }
  if ($unexpected.Count -gt 0) { $integrityErrors.Add("Unexpected IDs: $($unexpected -join ', ')") }
  if ($invalidStatuses.Count -gt 0) { $integrityErrors.Add("Invalid statuses: $($invalidStatuses -join ', ')") }

  $passCount = @($results | Where-Object { $_.Status -eq 'PASS' }).Count
  $failCount = @($results | Where-Object { $_.Status -eq 'FAIL' }).Count
  $overallPassed = (
    [string]::IsNullOrEmpty($fatalError) -and
    $failCount -eq 0 -and
    $passCount -eq $ExpectedTestIds.Count -and
    $integrityErrors.Count -eq 0 -and
    (-not $cleanupFailed)
  )

  Write-Host ""
  Write-Host ("=== SEC.1RG.0B.2B EXPAND SUMMARY: PASS={0}/{1}, FAIL={2}, MISSING={3}, DUP={4}, CLEANUP_FAIL={5}, FATAL={6}, OVERALL={7} ===" -f `
    $passCount, $ExpectedTestIds.Count, $failCount, $missing.Count, $dups.Count, $cleanupFailed, (-not [string]::IsNullOrEmpty($fatalError)), ($(if ($overallPassed) { 'PASS' } else { 'FAIL' })))

  if ($integrityErrors.Count -gt 0) { foreach ($ie in $integrityErrors) { Write-Warning "INTEGRITY_ERROR: $ie" } }

  if ($JsonOutPath) {
    Write-Utf8NoBomFile -Path $JsonOutPath -Content (([pscustomobject]@{
      verifiedTarget=$verifiedBanner; migrationSha256=$actualHash; expectedCount=$ExpectedTestIds.Count
      passCount=$passCount; failCount=$failCount; missingIds=$missing; duplicateIds=@($dups)
      unexpectedIds=$unexpected; invalidStatuses=@($invalidStatuses); cleanupFailed=$cleanupFailed
      fatalError=$fatalError; integrityErrors=@($integrityErrors)
      overallPassed=$overallPassed; results=$results
    }) | ConvertTo-Json -Depth 6)
  }

  if (-not $overallPassed) { exit 1 }
} finally {
  Remove-Item Env:PGPASSWORD, Env:PGPASSFILE, Env:PGOPTIONS, Env:LC_MESSAGES, Env:PGCLIENTENCODING -ErrorAction SilentlyContinue
}
