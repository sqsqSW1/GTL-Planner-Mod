$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
npm run bundle
if ($LASTEXITCODE -ne 0) { throw "构建失败" }

