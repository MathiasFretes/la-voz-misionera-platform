param(
  [string]$Adb = $env:LVM_ADB,
  [string]$DeviceSerial = $env:LVM_NATIVE_QA_SERIAL,
  [long]$MinimumFreeBytes = 2GB
)
$ErrorActionPreference = 'Stop'
$freeBytes = (Get-PSDrive -Name C).Free
$reasons = @()
if ($freeBytes -lt $MinimumFreeBytes) { $reasons += 'INSUFFICIENT_ANDROID_BUILD_SPACE' }
$state = 'missing'
$adbAvailable = $false
if ($Adb -and (Test-Path -LiteralPath $Adb -PathType Leaf)) {
  $adbAvailable = $true
  $lines = & $Adb devices -l
  if ($LASTEXITCODE -ne 0) { $reasons += 'ADB_FAILED' }
  elseif ($DeviceSerial) {
    foreach ($line in $lines) {
      $fields = $line.Trim() -split '\s+'
      if ($fields.Count -ge 2 -and $fields[0] -eq $DeviceSerial) { $state = $fields[1] }
    }
  }
} else { $reasons += 'ADB_NOT_CONFIGURED' }
if (-not $DeviceSerial) { $reasons += 'EXPLICIT_DEVICE_REQUIRED' }
if ($state -ne 'device') { $reasons += 'DEVICE_NOT_AUTHORIZED_OR_MISSING' }
[pscustomobject]@{
  recordedAt = (Get-Date).ToUniversalTime().ToString('o')
  passed = ($reasons.Count -eq 0)
  freeBytes = $freeBytes
  minimumFreeBytes = $MinimumFreeBytes
  adbAvailable = $adbAvailable
  deviceState = $state
  reasons = $reasons
  qaCreated = $false
  productionTouched = $false
} | ConvertTo-Json -Depth 4
if ($reasons.Count -gt 0) { exit 2 }
