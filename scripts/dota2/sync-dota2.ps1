<#
.SYNOPSIS
    Extrae y sube los archivos completos de Dota 2 Base (items, neutrales, heroes,
    iconos de heroes y version del parche) al endpoint protegido de Combinatron.

.DESCRIPTION
    Permite completar y actualizar la seccion /games/dota2 de Combinatron:
    - items_base.txt (desde scripts/npc/items.txt)
    - npc_heroes.txt (atributos base, velocidad, roles y complejidad de todos los heroes)
    - neutral_items.txt (Tiers 1 a 5 de items neutrales activos)
    - abilities_english.txt / abilities_latam.txt
    - patchnotes_english.txt + steam.inf + dota_patch.json (deteccion automatica del parche)
    - Iconos PNG de todos los heroes (opcional, activado por defecto en -FromDota)

.EXAMPLE
    # Extraer directo desde Dota 2 y subir a produccion (incluyendo heroes, iconos y parche):
    $env:COMBINATRON_ADMIN_PASSWORD = "tu-clave-secreta"
    .\scripts\sync-dota2.ps1 -Url "https://cnameless.top/api/admin/upload" -FromDota `
        -DotaPath "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta" `
        -DecompilerPath "C:\Tools\Source2Viewer-CLI.exe"

.EXAMPLE
    # Solo extraer y actualizar tu carpeta local .\extraido y .\public\assets\game\panorama\images\heroes:
    .\scripts\sync-dota2.ps1 -FromDota -LocalOnly `
        -DotaPath "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta" `
        -DecompilerPath "C:\Tools\Source2Viewer-CLI.exe"

.EXAMPLE
    # Subir desde una carpeta ya extraida:
    $env:COMBINATRON_ADMIN_PASSWORD = "tu-clave-secreta"
    .\scripts\sync-dota2.ps1 -Url "https://cnameless.top/api/admin/upload" -ExtraidoDir ".\extraido"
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
    [bool]$IncludeHeroIcons = $true,

    [Parameter(Mandatory = $false)]
    [string]$DotaPath = "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta",

    [Parameter(Mandatory = $false)]
    [string]$DecompilerPath = "Source2Viewer-CLI.exe",

    [Parameter(Mandatory = $false)]
    [string]$PatchOverride = ""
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

$dotaFiles = @(
    "items_base.txt",
    "npc_heroes.txt",
    "neutral_items.txt",
    "abilities_english.txt",
    "abilities_latam.txt",
    "patchnotes_english.txt",
    "steam.inf",
    "dota_patch.json"
)

function Find-HighestDotaPatch {
    param([string]$Text)
    $bestScore = -1
    $bestPatch = $null
    $patchMatches = [regex]::Matches($Text, 'DOTA_Patch_(\d+)_(\d+)([a-z]?)(?:_|")', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)
    if ($patchMatches.Count -eq 0) {
        $patchMatches = [regex]::Matches($Text, '\b(7)\.(\d{2})([a-z]?)\b')
    }
    foreach ($m in $patchMatches) {
        $maj = [int]$m.Groups[1].Value
        $min = [int]$m.Groups[2].Value
        $let = $m.Groups[3].Value.ToLowerInvariant()
        $letScore = if ($let.Length -gt 0) { ([int][char]$let[0]) - ([int][char]'a') + 1 } else { 0 }
        $score = ($maj * 100000) + ($min * 100) + $letScore
        if ($score -gt $bestScore) {
            $bestScore = $score
            $bestPatch = "$maj.$min$let"
        }
    }
    return $bestPatch
}

function Send-ZipBatch {
    param([string]$ZipFilePath, [string]$Label)
    $kb = [math]::Round((Get-Item $ZipFilePath).Length / 1KB, 1)
    Write-Host ("Subiendo lote [{0}] ({1} KB) a {2}..." -f $Label, $kb, $Url) -ForegroundColor Cyan

    $response = & curl.exe -sS -w "`nHTTP_STATUS:%{http_code}" `
        -X POST $Url `
        -H ("X-Admin-Password: " + $adminPassword) `
        -F ("file=@" + $ZipFilePath)

    $text = ($response -join "`n")
    if ($text -match "(?s)^(.*)\nHTTP_STATUS:(\d+)$") {
        $body = $Matches[1]
        $code = [int]$Matches[2]
    } else {
        $body = $text
        $code = 0
    }

    if ($code -ge 200 -and $code -lt 300) {
        Write-Host ("OK [{0}] (HTTP {1})" -f $Label, $code) -ForegroundColor Green
        Write-Host $body
    } else {
        throw ("Fallo lote [{0}] (HTTP {1}): {2}" -f $Label, $code, $body)
    }
}

$tempRoot  = Join-Path $env:TEMP ("combinatron_dota2_" + [Guid]::NewGuid().ToString("N"))
$stageData = Join-Path $tempRoot "data"
$stageIcon = Join-Path $tempRoot "icons"
New-Item -ItemType Directory -Path $stageData -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $stageIcon "heroes") -Force | Out-Null

try {
    $clientVersion = $null
    $versionDate   = $null
    $detectedPatch = if (-not [string]::IsNullOrWhiteSpace($PatchOverride)) { $PatchOverride.Trim() } else { $null }

    if ($FromDota) {
        $baseVpk  = Join-Path $DotaPath "game\dota\pak01_dir.vpk"
        $steamInf = Join-Path $DotaPath "game\dota\steam.inf"

        if (-not (Test-Path $baseVpk)) {
            throw "No se encontro pak01_dir.vpk de Dota 2 en: $baseVpk"
        }

        $rawOut = Join-Path $tempRoot "vpk_out"
        New-Item -ItemType Directory -Path $rawOut -Force | Out-Null

        Write-Host "Extrayendo datos base de Dota 2 desde pak01_dir.vpk..." -ForegroundColor Cyan
        & $DecompilerPath -i $baseVpk -f "scripts/npc/items.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "scripts/npc/npc_heroes.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "scripts/npc/heroes" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "scripts/npc/neutral_items.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "resource/localization/abilities_english.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "resource/localization/abilities_latam.txt" -o $rawOut
        & $DecompilerPath -i $baseVpk -f "resource/localization/patchnotes_english.txt" -o $rawOut

        if ($IncludeHeroIcons) {
            Write-Host "Extrayendo y descompilando iconos PNG de heroes..." -ForegroundColor Cyan
            & $DecompilerPath -i $baseVpk -f "panorama/images/heroes" -d -o $rawOut
        }

        # Copiar steam.inf si existe
        if (Test-Path $steamInf) {
            Copy-Item $steamInf (Join-Path $stageData "steam.inf") -Force
            $infText = Get-Content -Path $steamInf -Raw -ErrorAction SilentlyContinue
            if ($infText -match '(?m)^ClientVersion\s*=\s*(\S+)') { $clientVersion = $Matches[1].Trim() }
            if ($infText -match '(?m)^VersionDate\s*=\s*(.+)$')   { $versionDate   = $Matches[1].Trim() }
        }

        # Normalizar items.txt -> items_base.txt
        $baseItems = Get-ChildItem -Path $rawOut -Recurse -Filter "items.txt" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($baseItems) {
            Copy-Item $baseItems.FullName (Join-Path $stageData "items_base.txt") -Force
        }

        foreach ($fn in $dotaFiles) {
            if ($fn -eq "items_base.txt" -or $fn -eq "steam.inf" -or $fn -eq "dota_patch.json") { continue }
            $hit = Get-ChildItem -Path $rawOut -Recurse -Filter $fn -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($hit) {
                Copy-Item $hit.FullName (Join-Path $stageData $fn) -Force
            }
        }

        # Dota 2 7.36+ divide cada heroe en scripts/npc/heroes/npc_dota_hero_*.txt y deja npc_heroes.txt solo con #base.
        # Unificar todos los archivos de heroes en un solo npc_heroes.txt valido para que el backend cargue todos los stats.
        $heroSplitFiles = @(Get-ChildItem -Path $rawOut -Recurse -File -Filter "npc_dota_hero_*.txt" -ErrorAction SilentlyContinue | Sort-Object Name)
        if ($heroSplitFiles.Count -gt 0) {
            Write-Host ("Combinando {0} archivos individuales de heroes en npc_heroes.txt..." -f $heroSplitFiles.Count) -ForegroundColor Cyan
            $sb = New-Object System.Text.StringBuilder
            [void]$sb.AppendLine('"DOTAHeroes"')
            [void]$sb.AppendLine('{')
            [void]$sb.AppendLine('	"Version"		"1"')
            foreach ($hf in $heroSplitFiles) {
                $content = Get-Content -Path $hf.FullName -Raw -ErrorAction SilentlyContinue
                if ([string]::IsNullOrWhiteSpace($content)) { continue }
                # Extraer el contenido interior del bloque "DOTAHeroes" { ... }
                $openIdx = $content.IndexOf('{')
                $closeIdx = $content.LastIndexOf('}')
                if ($openIdx -ge 0 -and $closeIdx -gt $openIdx) {
                    $inner = $content.Substring($openIdx + 1, $closeIdx - $openIdx - 1)
                    [void]$sb.AppendLine($inner)
                }
            }
            [void]$sb.AppendLine('}')
            [System.IO.File]::WriteAllText((Join-Path $stageData "npc_heroes.txt"), $sb.ToString(), [System.Text.Encoding]::UTF8)
        }

        # Recopilar iconos PNG de heroes
        if ($IncludeHeroIcons) {
            $heroPngs = Get-ChildItem -Path $rawOut -Recurse -Filter "npc_dota_hero_*.png" -ErrorAction SilentlyContinue
            foreach ($png in $heroPngs) {
                $targetName = if ($png.Name -like "*_png.png") { $png.Name } else { $png.BaseName + "_png.png" }
                Copy-Item $png.FullName (Join-Path (Join-Path $stageIcon "heroes") $targetName) -Force
            }
        }
    } else {
        if (-not (Test-Path $ExtraidoDir)) {
            throw "No existe la carpeta: $ExtraidoDir"
        }
        foreach ($fn in $dotaFiles) {
            $src = Join-Path $ExtraidoDir $fn
            if (Test-Path $src) {
                Copy-Item $src (Join-Path $stageData $fn) -Force
            }
        }
    }

    # Detectar version del parche automaticamente si no se paso -PatchOverride
    if (-not $detectedPatch) {
        $pnFile = Join-Path $stageData "patchnotes_english.txt"
        if (Test-Path $pnFile) {
            $detectedPatch = Find-HighestDotaPatch -Text (Get-Content -Path $pnFile -Raw)
        }
    }
    if (-not $detectedPatch) {
        $abFile = Join-Path $stageData "abilities_english.txt"
        if (Test-Path $abFile) {
            $detectedPatch = Find-HighestDotaPatch -Text (Get-Content -Path $abFile -Raw)
        }
    }

    if ($detectedPatch -or $clientVersion) {
        $patchObj = [ordered]@{
            patch         = $detectedPatch
            clientVersion = $clientVersion
            versionDate   = $versionDate
            syncedAt      = (Get-Date).ToString("o")
        }
        $patchObj | ConvertTo-Json | Set-Content -Path (Join-Path $stageData "dota_patch.json") -Encoding UTF8
        $patchLabel = if ($detectedPatch) { $detectedPatch } else { "desconocido" }
        $buildLabel = if ($clientVersion) { $clientVersion } else { "-" }
        Write-Host ("Parche detectado: {0} (Build: {1})" -f $patchLabel, $buildLabel) -ForegroundColor Yellow
    }

    $stagedDataFiles = @(Get-ChildItem -Path $stageData -File)
    $stagedHeroIcons = @(Get-ChildItem -Path (Join-Path $stageIcon "heroes") -File -ErrorAction SilentlyContinue)

    if ($stagedDataFiles.Count -eq 0 -and $stagedHeroIcons.Count -eq 0) {
        throw "No se encontro ningun archivo de Dota 2 para actualizar."
    }

    if ($LocalOnly) {
        if (-not (Test-Path $ExtraidoDir)) { New-Item -ItemType Directory -Path $ExtraidoDir -Force | Out-Null }
        foreach ($f in $stagedDataFiles) {
            Copy-Item $f.FullName (Join-Path $ExtraidoDir $f.Name) -Force
        }
        if ($stagedHeroIcons.Count -gt 0) {
            $localHeroesDir = ".\public\assets\game\panorama\images\heroes"
            if (-not (Test-Path $localHeroesDir)) { New-Item -ItemType Directory -Path $localHeroesDir -Force | Out-Null }
            foreach ($img in $stagedHeroIcons) {
                Copy-Item $img.FullName (Join-Path $localHeroesDir $img.Name) -Force
            }
        }
        Write-Host ("Actualizacion local completada: {0} archivos de datos y {1} iconos de heroes." -f $stagedDataFiles.Count, $stagedHeroIcons.Count) -ForegroundColor Green
        return
    }

    # 1. Subir lote de archivos de datos
    if ($stagedDataFiles.Count -gt 0) {
        $dataZip = Join-Path $tempRoot "dota2_data.zip"
        Compress-Archive -Path (Join-Path $stageData "*") -DestinationPath $dataZip -Force
        Send-ZipBatch -ZipFilePath $dataZip -Label ("datos Dota 2 (" + $stagedDataFiles.Count + " archivos)")
    }

    # 2. Subir lote de iconos de heroes (separado para no superar el limite de 32 MB)
    if ($stagedHeroIcons.Count -gt 0) {
        $iconsZip = Join-Path $tempRoot "dota2_hero_icons.zip"
        Compress-Archive -Path (Join-Path $stageIcon "heroes") -DestinationPath $iconsZip -Force
        Send-ZipBatch -ZipFilePath $iconsZip -Label ("iconos heroes (" + $stagedHeroIcons.Count + " PNG)")
    }
} finally {
    if (Test-Path $tempRoot) {
        Remove-Item -Path $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
