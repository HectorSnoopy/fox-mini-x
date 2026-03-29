# Publish with Granular Access Token (no interactive OTP).
# PowerShell (run in terminal, do NOT paste token into this file):
#   $env:NODE_AUTH_TOKEN = "npm_your_token_here"
#   .\scripts\publish-with-token.ps1

$ErrorActionPreference = "Stop"
if (-not $env:NODE_AUTH_TOKEN) {
  Write-Error "Set NODE_AUTH_TOKEN to your npm granular token (Publish permission)."
  exit 1
}

$tempRc = Join-Path $env:TEMP "npmrc-mini-x-$([Guid]::NewGuid().ToString('n')).txt"
$authLine = "//registry.npmjs.org/:_authToken=$($env:NODE_AUTH_TOKEN)"
@(
  "registry=https://registry.npmjs.org/",
  $authLine
) | Set-Content -Path $tempRc -Encoding utf8

try {
  npm publish --userconfig $tempRc
  exit $LASTEXITCODE
}
finally {
  Remove-Item -Path $tempRc -Force -ErrorAction SilentlyContinue
}
