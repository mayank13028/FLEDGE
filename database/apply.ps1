# Usage: 
#   $env:DATABASE_URL = "postgres://user:password@host/dbname"
#   .\apply.ps1 -Seed -Verify
# Or:
#   .\apply.ps1 -DatabaseUrl "postgres://..." -Seed -Verify

[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$DatabaseUrl = $env:DATABASE_URL,
    [switch]$Seed,
    [switch]$Verify
)

if (-not $DatabaseUrl) {
    Write-Error "DATABASE_URL is not set. Provide -DatabaseUrl or set `$env:DATABASE_URL"
    exit 1
}

# Verify psql is available
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
    Write-Error "The 'psql' command was not found in PATH. Please install PostgreSQL or add psql to your system PATH."
    exit 1
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$migrationsDir = Join-Path $scriptDir "migrations"

$migrationFiles = Get-ChildItem -Path $migrationsDir -Filter "*.sql" | Sort-Object Name

foreach ($file in $migrationFiles) {
    Write-Host "==> Applying $($file.Name)" -ForegroundColor Cyan
    & psql "$DatabaseUrl" -v ON_ERROR_STOP=1 -q -f "$($file.FullName)"
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Migration failed on $($file.Name)"
        exit $LASTEXITCODE
    }
}

if ($Seed) {
    Write-Host "==> Applying seed.sql" -ForegroundColor Cyan
    $seedFile = Join-Path $scriptDir "seed.sql"
    & psql "$DatabaseUrl" -v ON_ERROR_STOP=1 -q -f "$seedFile"
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Seed failed."
        exit $LASTEXITCODE
    }
}

if ($Verify) {
    Write-Host "==> Running verify.sql" -ForegroundColor Cyan
    $verifyFile = Join-Path $scriptDir "verify.sql"
    & psql "$DatabaseUrl" -v ON_ERROR_STOP=1 -f "$verifyFile"
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Verification failed."
        exit $LASTEXITCODE
    }
}

Write-Host "Successfully built and verified database!" -ForegroundColor Green
