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
<header class="navbar navbar-expand-lg sticky-top bg-body-tertiary border-bottom shadow-sm">
    <div class="container-xxl d-flex flex-wrap align-items-center justify-content-between gap-3 py-1">
        <div class="d-flex align-items-center gap-2">
            <a class="btn btn-sm btn-outline-secondary" href="<?= esc(base_url('/')) ?>" title="Volver al selector de juegos">
                ← Juegos
            </a>
            <div class="cb-brand-emblem rounded-3 border border-warning-subtle bg-warning bg-opacity-10 text-warning" aria-hidden="true">
                <?= esc($gameIcon) ?>
            </div>
            <div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                    <h1 class="h5 mb-0 fw-bold"><?= esc($gameName) ?></h1>
                    <?php if ($patchVer !== null || $gameSlug === 'dota2'): ?>
                        <span class="badge text-bg-warning" id="gamePatchBadge" title="<?= esc($patchTitle ?: 'Versión de parche') ?>" <?= empty($patchVer) ? 'hidden' : '' ?>>
                            Parche <?= esc((string) ($patchVer ?? '')) ?>
                        </span>
                    <?php endif; ?>
                </div>
                <div class="small text-body-secondary"><?= esc($gameSub) ?></div>
            </div>
        </div>

        <nav class="btn-group btn-group-sm" role="group" aria-label="Cambiar de juego">
            <?php foreach (($allGames ?? []) as $g): ?>
                <?php $active = $g['slug'] === $gameSlug; ?>
                <a
                    class="btn <?= $active ? ($g['slug'] === 'dota2' ? 'btn-danger' : 'btn-primary') : 'btn-outline-secondary' ?>"
                    href="<?= esc((string) $g['url']) ?>"
                    <?= $active ? 'aria-current="page"' : '' ?>
                >
                    <span class="me-1" aria-hidden="true"><?= esc((string) ($g['icon'] ?? '❖')) ?></span><?= esc((string) $g['name']) ?>
                </a>
            <?php endforeach; ?>
        </nav>

        <div class="d-flex align-items-center gap-2 flex-wrap">
            <span class="badge rounded-pill text-bg-dark border border-secondary-subtle fw-normal px-3 py-2" id="generatedAtLabel" title="Última lectura de /extraido">
                Fuente: <code>/extraido</code>
            </span>
            <button type="button" class="btn btn-sm btn-outline-secondary" id="btnRefresh" title="Volver a analizar los archivos de /extraido">
                ↻ Recargar
            </button>
        </div>
    </div>
</header>
