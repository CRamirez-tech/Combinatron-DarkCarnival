<#
.SYNOPSIS
    Copia, empaqueta y sube los archivos del evento Dark Carnival al endpoint
    protegido de Combinatron (/api/admin/upload).

.DESCRIPTION
    Los archivos de Dark Carnival viven directamente en carpetas dentro de:
    <DotaPath>\game\dota_addons\dark_carnival (no requiere decompiler).

.EXAMPLE
    # Leer directo desde la carpeta del addon en Dota 2 y subir a produccion:
    $env:COMBINATRON_ADMIN_PASSWORD = "tu-clave-secreta"
    .\scripts\dark-carnival\sync-dark-carnival.ps1 -Url "https://cnameless.top/api/admin/upload" -FromDota `
        -DotaPath "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta"

.EXAMPLE
    # Copiar directo desde el addon hacia tu carpeta local .\extraido sin subir:
    .\scripts\dark-carnival\sync-dark-carnival.ps1 -FromDota -LocalOnly `
        -DotaPath "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta"

.EXAMPLE
    # Subir desde la carpeta local .\extraido:
    $env:COMBINATRON_ADMIN_PASSWORD = "tu-clave-secreta"
    .\scripts\dark-carnival\sync-dark-carnival.ps1 -Url "https://cnameless.top/api/admin/upload" -ExtraidoDir ".\extraido"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$Url = "http://localhost:8080/api/admin/upload",

    [Parameter(Mandatory = $false)]
    [SecureString]$Password,

    [Parameter(Mandatory = $false)]
    [string]$ExtraidoDir = ".\extraido",

    [Parameter(Mandatory = $false)]
    [switch]$FromDota,

    [Parameter(Mandatory = $false)]
    [switch]$LocalOnly,

    [Parameter(Mandatory = $false)]
    [string]$DotaPath = "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$adminPassword = ""
if (-not $LocalOnly) {
    $securePassword = $Password
    if ($null -eq $securePassword -or $securePassword.Length -eq 0) {
        if (-not [string]::IsNullOrWhiteSpace($env:COMBINATRON_ADMIN_PASSWORD)) {
            $adminPassword = $env:COMBINATRON_ADMIN_PASSWORD
        } else {
            $securePassword = Read-Host "Contrasena de administrador (combinatron.adminPassword)" -AsSecureString
        }
    }

    if ([string]::IsNullOrEmpty($adminPassword) -and $null -ne $securePassword -and $securePassword.Length -gt 0) {
        $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
        try {
            $adminPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        }
    }
}

$dcFiles = @(
    "npc_items_custom.txt",
    "npc_items_relics.txt",
    "npc_items_souvenir_affixes.txt",
    "npc_items_affixes.txt",
    "npc_items_affixes_event_npcs.txt",
    "npc_items_levels_override.txt",
    "herolist.txt",
    "npc_heroes_custom.txt",
    "dark_carnival_game_mode.vdata",
    "dark_carnival_game_mode_item_pool.vdata",
    "dark_carnival_game_mode_achievements.vdata",
    "dark_carnival_game_mode_latam.txt",
    "dark_carnival_game_mode_english.txt"
)

$tempRoot = Join-Path $env:TEMP ("combinatron_dc_" + [Guid]::NewGuid().ToString("N"))
$stageDir = Join-Path $tempRoot "stage"
$zipPath  = Join-Path $tempRoot "dark_carnival_update.zip"
New-Item -ItemType Directory -Path $stageDir -Force | Out-Null

try {
    $missing = @()

    if ($FromDota) {
        $addonDir = Join-Path $DotaPath "game\dota_addons\dark_carnival"
        if (-not (Test-Path $addonDir)) {
            throw "No se encontro la carpeta del evento Dark Carnival en: $addonDir"
        }

        Write-Host ("Buscando archivos de Dark Carnival en {0}..." -f $addonDir) -ForegroundColor Cyan

        foreach ($fn in $dcFiles) {
            $hit = Get-ChildItem -Path $addonDir -Recurse -File -Filter $fn -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($hit) {
                Copy-Item $hit.FullName (Join-Path $stageDir $fn) -Force
            } else {
                $missing += $fn
            }
        }
    } else {
        if (-not (Test-Path $ExtraidoDir)) {
            throw "No existe la carpeta: $ExtraidoDir"
        }
        foreach ($fn in $dcFiles) {
            $src = Join-Path $ExtraidoDir $fn
            if (Test-Path $src) {
                Copy-Item $src (Join-Path $stageDir $fn) -Force
            } else {
                $missing += $fn
            }
        }
    }

    if ($missing.Count -gt 0) {
        Write-Host ("Aviso - archivos no encontrados ({0}): {1}" -f $missing.Count, ($missing -join ", ")) -ForegroundColor Yellow
    }

    $staged = @(Get-ChildItem -Path $stageDir -File)
    if ($staged.Count -eq 0) {
        throw "No se encontro ningun archivo de Dark Carnival para actualizar."
    }

    if ($LocalOnly) {
        if (-not (Test-Path $ExtraidoDir)) { New-Item -ItemType Directory -Path $ExtraidoDir -Force | Out-Null }
        foreach ($f in $staged) {
            Copy-Item $f.FullName (Join-Path $ExtraidoDir $f.Name) -Force
        }
        Write-Host ("Actualizacion local de Dark Carnival completada: {0} archivos." -f $staged.Count) -ForegroundColor Green
        return
    }

    Write-Host ("Empaquetando {0} archivos de Dark Carnival en ZIP temporal..." -f $staged.Count) -ForegroundColor Cyan
    Compress-Archive -Path (Join-Path $stageDir "*") -DestinationPath $zipPath -Force

    $kb = [math]::Round((Get-Item $zipPath).Length / 1KB, 1)
    Write-Host ("Subiendo {0} KB a {1}..." -f $kb, $Url) -ForegroundColor Cyan

    $response = & curl.exe -sS -w "`nHTTP_STATUS:%{http_code}" `
        -X POST $Url `
        -H ("X-Admin-Password: " + $adminPassword) `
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
        Write-Host "Actualizacion de Dark Carnival exitosa (HTTP $code):" -ForegroundColor Green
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
