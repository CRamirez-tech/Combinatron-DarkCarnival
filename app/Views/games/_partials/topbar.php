<?php
$gameSlug   = (string) ($gameMeta['slug'] ?? '');
$gameName   = (string) ($gameMeta['name'] ?? 'Combinatron');
$gameSub    = (string) ($gameMeta['subtitle'] ?? '');
$gameIcon   = (string) ($gameMeta['icon'] ?? '❖');
$patchInfo  = is_array($gameMeta['patch'] ?? null) ? $gameMeta['patch'] : null;
$patchVer   = $patchInfo['version'] ?? ($gameMeta['patchVersion'] ?? null);
$patchTitle = trim(implode(' · ', array_filter([
    ! empty($patchInfo['clientVersion']) ? 'Build ' . $patchInfo['clientVersion'] : '',
    ! empty($patchInfo['versionDate']) ? $patchInfo['versionDate'] : '',
    ! empty($patchInfo['source']) ? 'Fuente: ' . $patchInfo['source'] : '',
])));
?>
<header class="topbar">
    <div class="topbar-inner">
        <div class="brand">
            <a class="btn btn-sm btn-ghost hub-back-btn" href="<?= esc(base_url('/')) ?>" title="Volver al selector de juegos">
                ← Juegos
            </a>
            <div class="brand-emblem" id="brandEmblem" aria-hidden="true"><?= esc($gameIcon) ?></div>
            <div>
                <div class="brand-title-line">
                    <h1><?= esc($gameName) ?></h1>
                    <?php if ($patchVer !== null || $gameSlug === 'dota2'): ?>
                        <span class="badge badge-patch" id="gamePatchBadge" title="<?= esc($patchTitle ?: 'Versión de parche') ?>" <?= empty($patchVer) ? 'hidden' : '' ?>>
                            Parche <?= esc((string) ($patchVer ?? '')) ?>
                        </span>
                    <?php endif; ?>
                </div>
                <p class="subtitle" id="brandSubtitle"><?= esc($gameSub) ?></p>
            </div>
        </div>

        <nav class="game-selector" id="gameSelector" aria-label="Cambiar de juego">
            <?php foreach (($allGames ?? []) as $g): ?>
                <a
                    class="game-btn <?= $g['slug'] === $gameSlug ? 'active' : '' ?>"
                    href="<?= esc((string) $g['url']) ?>"
                    data-select-game="<?= esc((string) ($g['uiKey'] ?? $g['slug'])) ?>"
                    <?= $g['slug'] === $gameSlug ? 'aria-current="page"' : '' ?>
                >
                    <span class="game-btn-icon" aria-hidden="true"><?= esc((string) ($g['icon'] ?? '❖')) ?></span>
                    <span><?= esc((string) $g['name']) ?></span>
                </a>
            <?php endforeach; ?>
        </nav>

        <div class="topbar-actions">
            <span class="meta-badge" id="generatedAtLabel" title="Última lectura de /extraido">
                Fuente: <code>/extraido</code>
            </span>
            <button type="button" class="btn btn-ghost" id="btnRefresh" title="Volver a analizar los archivos de /extraido">
                ↻ Recargar datos
            </button>
        </div>
    </div>
</header>
