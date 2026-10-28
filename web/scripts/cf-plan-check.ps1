# Reads the Cloudflare plan for the account that owns the deployed Worker.
#
# The `wrangler` CLI already holds an OAuth token for the account, so this
# reuses it instead of needing a separate API token.
#
# What we want to know: is the account on the Free plan (a 10 ms CPU limit per
# invocation) or on Workers Paid (30 s per invocation)? The Cloudflare API
# reports the plan in a couple of places, and the subscription endpoint is the
# authoritative one.
param()

$ErrorActionPreference = "Stop"
$configPath = Join-Path $env:APPDATA "xdg.config\.wrangler\config\default.toml"
$raw = Get-Content $configPath -Raw

if ($raw -notmatch 'oauth_token\s*=\s*"([^"]+)"') {
  Write-Output "no oauth token in $configPath"
  exit 1
}
$token = $matches[1]
$headers = @{ Authorization = "Bearer $token" }

try {
  $accounts = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/accounts" -Headers $headers
} catch {
  Write-Output "accounts request failed: $($_.Exception.Message)"
  exit 1
}
if (-not $accounts.success) {
  Write-Output "accounts error: $($accounts.errors | ConvertTo-Json -Compress)"
  exit 1
}

foreach ($a in $accounts.result) {
  Write-Output ("ACCOUNT {0}  id={1}  settings={2}" -f $a.name, $a.id, $a.settings.default_usage_model)
  foreach ($p in $a.roles) { Write-Output ("  role: " + $p) }

  # The subscription carries the paid plan.
  try {
    $subs = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/accounts/$($a.id)/subscriptions" -Headers $headers
    foreach ($s in $subs.result) {
      Write-Output ("  SUBSCRIPTION plan={0} price={1} state={2} currency={3}" -f $s.rate_plan.id, $s.rate_plan.price, $s.state, $s.rate_plan.currency)
    }
  } catch {
    Write-Output "  subscriptions -> $($_.Exception.Message)"
  }

  # The Workers scripts settings carry the CPU limits actually in force.
  try {
    $wr = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/accounts/$($a.id)/workers/scripts" -Headers $headers
    Write-Output ("  worker scripts: " + (($wr.result | ForEach-Object { $_.id }) -join ", "))
  } catch {
    Write-Output "  workers/scripts -> $($_.Exception.Message)"
  }

  # The account-level "workers" plan / limits.
  try {
    $sub = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/accounts/$($a.id)/subscriptions/workers" -Headers $headers
    Write-Output ("  workers subscription: " + ($sub.result | ConvertTo-Json -Compress -Depth 4))
  } catch {
    Write-Output "  subscriptions/workers -> $($_.Exception.Message)"
  }
}
