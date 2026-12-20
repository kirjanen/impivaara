#requires -Version 5.1
[CmdletBinding()]
param(
    [string]$Server = 'kirja@62.238.115.192',
    [string]$Destination = (Join-Path $HOME 'Impivaara-backups'),
    [ValidateRange(1,65535)][int]$Port = 22
)
$ErrorActionPreference = 'Stop'
if ($Server -cnotmatch '^[a-zA-Z0-9_][a-zA-Z0-9_.-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*$') {
    throw 'Use user@hostname or user@IPv4.'
}
foreach ($tool in 'ssh.exe','scp.exe','tar.exe') {
    $null = Get-Command $tool -CommandType Application
}
$id = [guid]::NewGuid().ToString('N')
$remote = "/var/tmp/impivaara-$id"
$name = 'Impivaara-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $id.Substring(0,6)
$folder = (New-Item -ItemType Directory -Path (Join-Path $Destination "$name.partial")).FullName
$scriptText = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'export-recovery.sh')).Replace("`r",'')
$payload = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($scriptText))
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'RESTORE.md') -Destination $folder
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'PRIVACY.md') -Destination $folder
try {
    Write-Host 'Creating recovery archive. Enter the server sudo password when prompted.'
    & ssh.exe -t -p $Port $Server "echo $payload | base64 -d | sudo bash -s -- $remote"
    if ($LASTEXITCODE) { throw 'Remote export failed.' }
    & scp.exe -P $Port "${Server}:$remote/server.tar.gz" "${Server}:$remote/server.sha256" $folder
    if ($LASTEXITCODE) { throw 'Download failed.' }
    $archive = Join-Path $folder 'server.tar.gz'
    $checksum = Get-Content -LiteralPath (Join-Path $folder 'server.sha256') -Raw
    if ($checksum -notmatch '^([a-f0-9]{64})  server\.tar\.gz\s*$' -or
        (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $Matches[1]) {
        throw 'SHA-256 mismatch.'
    }
    $entries = & tar.exe -tzf $archive
    if ($LASTEXITCODE) { throw 'Invalid archive.' }
    foreach ($item in 'recovery/impivaara.db.gz','recovery/versions.txt','opt/impivaara/server/src/start.js',
        'var/www/impivaara/index.html','etc/caddy/Caddyfile','etc/systemd/system/impivaara.service') {
        if ($entries -cnotcontains $item) { throw "Missing $item" }
    }
    $result = Rename-Item -LiteralPath $folder -NewName $name -PassThru
    Write-Host "Verified backup: $($result.FullName)"
} finally {
    & ssh.exe -p $Port $Server "rm -f -- $remote/server.tar.gz $remote/server.sha256 && (test ! -d $remote || rmdir -- $remote)"
    if ($LASTEXITCODE) { Write-Warning "Check temporary files on $Server in $remote" }
}
