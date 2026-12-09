<#
.SYNOPSIS
    Empaqueta y sube los archivos actualizados de Dota 2 / Dark Carnival al endpoint
    protegido de Combinatron (/api/admin/upload).

.DESCRIPTION
    Soporta dos modos:
    1) Desde una carpeta ya extraida (-ExtraidoDir): comprime los 16 archivos de datos
       en un ZIP temporal y los envia al servidor.
    2) Directo desde tu instalacion de Dota 2 (-FromDota): usa Source2Viewer-CLI.exe
       para extraer automaticamente los archivos desde los .vpk del juego, los comprime
       y los sube en un solo paso.

.EXAMPLE
    # Modo 1: subir desde la carpeta local .\extraido
    $env:COMBINATRON_ADMIN_PASSWORD = "tu-clave-secreta"
    .\scripts\sync-from-dota.ps1 -Url "https://cnameless.top/api/admin/upload" -ExtraidoDir ".\extraido"

.EXAMPLE
    # Modo 2: extraer directo desde Dota 2 usando Source2Viewer-CLI y subir
    $env:COMBINATRON_ADMIN_PASSWORD = "tu-clave-secreta"
    .\scripts\sync-from-dota.ps1 -Url "https://cnameless.top/api/admin/upload" -FromDota `
        -DotaPath "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta" `
        -DecompilerPath "C:\Tools\Source2Viewer-CLI.exe"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$Url = "http://localhost:8080/api/admin/upload",

    [Parameter(Mandatory = $false)]
    [string]$Password = $env:COMBINATRON_ADMIN_PASSWORD,

    [Parameter(Mandatory = $false)]
    [string]$ExtraidoDir = ".\extraido",

    [Parameter(Mandatory = $false)]
    [switch]$FromDota,

    [Parameter(Mandatory = $false)]
    [string]$DotaPath = "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta",

    [Parameter(Mandatory = $false)]
    [string]$DecompilerPath = "Source2Viewer-CLI.exe"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($Password)) {
    $sec = Read-Host "Contrasena de administrador (combinatron.adminPassword)" -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try {
        $Password = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

$allowedFiles = @(
    "npc_items_custom.txt",
    "npc_items_relics.txt",
    "npc_items_souvenir_affixes.txt",
    "npc_items_affixes.txt",
    "npc_items_affixes_event_npcs.txt",
    "npc_items_levels_override.txt",
    "herolist.txt",
    "npc_heroes_custom.txt",
    "items_base.txt",
    "dark_carnival_game_mode.vdata",
    "dark_carnival_game_mode_item_pool.vdata",
    "dark_carnival_game_mode_achievements.vdata",
    "dark_carnival_game_mode_latam.txt",
    "dark_carnival_game_mode_english.txt",
    "abilities_latam.txt",
    "abilities_english.txt"
)

$tempRoot = Join-Path $env:TEMP ("combinatron_sync_" + [Guid]::NewGuid().ToString("N"))
$stageDir = Join-Path $tempRoot "stage"
$zipPath  = Join-Path $tempRoot "combinatron_update.zip"
New-Item -ItemType Directory -Path $stageDir -Force | Out-Null

try {
    if ($FromDota) {
        $baseVpk = Join-Path $DotaPath "game\dota\pak01_dir.vpk"
        $dcVpk   = Join-Path $DotaPath "game\dota_addons\dark_carnival_game_mode\pak01_dir.vpk"

        if (-not (Test-Path $baseVpk)) {
            throw "No se encontro pak01_dir.vpk de Dota 2 en: $baseVpk"
        }
        if (-not (Test-Path $dcVpk)) {
            throw "No se encontro pak01_dir.vpk de Dark Carnival en: $dcVpk"
        }

        $rawOut = Join-Path $tempRoot "vpk_out"
        New-Item -ItemType Directory -Path $rawOut -Force | Out-Null

        Write-Host "Extrayendo archivos base de Dota 2..." -ForegroundColor Cyan
        & $DecompilerPath -i $baseVpk -f "scripts/npc/items.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "resource/localization/abilities_english.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "resource/localization/abilities_latam.txt" -o $rawOut

        Write-Host "Extrayendo archivos de Dark Carnival..." -ForegroundColor Cyan
        & $DecompilerPath -i $dcVpk -f "scripts/npc" -o $rawOut
        & $DecompilerPath -i $dcVpk -f "scripts/vdata" -d -o $rawOut
        & $DecompilerPath -i $dcVpk -f "resource/localization" -o $rawOut

        # Normalizar items.txt -> items_base.txt si existe
        $baseItems = Get-ChildItem -Path $rawOut -Recurse -Filter "items.txt" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($baseItems) {
            Copy-Item $baseItems.FullName (Join-Path $stageDir "items_base.txt") -Force
        }

        foreach ($fn in $allowedFiles) {
            $hit = Get-ChildItem -Path $rawOut -Recurse -Filter $fn -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($hit) {
                Copy-Item $hit.FullName (Join-Path $stageDir $fn) -Force
            }
        }
    } else {
        if (-not (Test-Path $ExtraidoDir)) {
            throw "No existe la carpeta: $ExtraidoDir"
        }
        foreach ($fn in $allowedFiles) {
            $src = Join-Path $ExtraidoDir $fn
            if (Test-Path $src) {
                Copy-Item $src (Join-Path $stageDir $fn) -Force
            }
        }
    }

    $staged = Get-ChildItem -Path $stageDir -File
    if ($staged.Count -eq 0) {
        throw "No se encontro ningun archivo permitido para subir."
    }

    Write-Host ("Empaquetando {0} archivos en ZIP temporal..." -f $staged.Count) -ForegroundColor Cyan
    Compress-Archive -Path (Join-Path $stageDir "*") -DestinationPath $zipPath -Force

    $zipSizeKB = [math]::Round((Get-Item $zipPath).Length / 1KB, 1)
    Write-Host ("Subiendo {0} KB a {1}..." -f $zipSizeKB, $Url) -ForegroundColor Cyan

    $response = & curl.exe -sS -w "`nHTTP_STATUS:%{http_code}" `
        -X POST $Url `
        -H ("X-Admin-Password: " + $Password) `
        -F ("file=@" + $zipPath)

    $text = ($response -join "`n")
    if ($text -match "(?s)^(.*)\nHTTP_STATUS:(\d+)$") {
        $body = $Matches[1]
        $code = [int]$Matches[2]
    } else {
        $body = $text
        $code = 0
    }

    if ($code -ge 200 -and $code -lt 300) {
        Write-Host "Actualizacion exitosa (HTTP $code):" -ForegroundColor Green
        Write-Host $body
    } else {
        Write-Error "Fallo la actualizacion (HTTP $code): $body"
        exit 1
    }
} finally {
    if (Test-Path $tempRoot) {
        Remove-Item -Path $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
