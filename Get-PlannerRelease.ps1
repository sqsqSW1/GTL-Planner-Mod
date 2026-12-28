[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^v?\d+\.\d+\.\d+$')][string]$Version,
    [switch]$IncludeSource,
    [string]$Destination = (Join-Path $PWD 'GTL-downloads')
)
$ErrorActionPreference = 'Stop'
if (-not $Version.StartsWith('v')) { $Version = "v$Version" }
$index = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'release-index.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$entry = $index | Where-Object { $_.version -ceq $Version }
if (-not $entry) { throw "Unknown version $Version" }
if ($Version -eq 'v0.1.0') { Write-Warning 'Historical copy. The original JAR hash differs. Read the release notes.' }
$out = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath((Join-Path $Destination $Version))
[void][System.IO.Directory]::CreateDirectory($out)
foreach ($asset in $entry.files) {
    $name = $asset.name
    if ($name -notmatch '^GTL-Planner-\d+\.\d+\.\d+-(forge-1\.20\.1\.jar|source\.zip)$') { throw "Invalid file name" }
    if (-not $IncludeSource -and $name.EndsWith('.zip')) { continue }
    $target = Join-Path $out $name
    if (Test-Path -LiteralPath $target) {
        if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $asset.sha256) { throw "Existing file differs: $target" }
        Write-Output "Already verified: $target"
        continue
    }
    $temp = "$target.$([guid]::NewGuid()).partial"
    try {
        Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/sqsqSW1/GTL-Planner-Mod/releases/download/$Version/$name" -OutFile $temp
        if ((Get-Item -LiteralPath $temp).Length -ne $asset.size -or (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash -ne $asset.sha256) { throw "Verification failed: $name" }
        [System.IO.File]::Move($temp, $target)
        Write-Output "Verified: $target"
    } catch {
        Write-Warning "Download incomplete. Check $temp"
        throw
    }
}
