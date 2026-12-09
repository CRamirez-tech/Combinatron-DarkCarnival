<!DOCTYPE html>
<html lang="es" data-bs-theme="dark">
<head>
    <?= view('games/_partials/head', ['title' => 'Combinatron — Selector de Juegos']) ?>
</head>
<body>
    <header class="navbar sticky-top bg-body-tertiary border-bottom shadow-sm">
        <div class="container-xxl d-flex align-items-center justify-content-between gap-3 py-1">
            <div class="d-flex align-items-center gap-2">
                <div class="cb-brand-emblem rounded-3 border border-warning-subtle bg-warning bg-opacity-10 text-warning" aria-hidden="true">❖</div>
                <div>
                    <h1 class="h5 mb-0 fw-bold">Combinatron</h1>
                    <div class="small text-body-secondary">Plataforma modular de ítems, recetas y combinadores por juego</div>
                </div>
            </div>
            <span class="badge rounded-pill text-bg-dark border border-secondary-subtle px-3 py-2">
                <?= count($games) ?> juegos disponibles
            </span>
        </div>
    </header>

    <main class="container-xxl py-4">
        <section class="card bg-body-tertiary border shadow-sm mb-4">
            <div class="card-body p-4">
                <span class="badge text-bg-warning mb-2">❖ Selector de Juegos</span>
                <h2 class="h3 fw-bold mb-1">Elige un juego para abrir su combinador</h2>
                <p class="text-body-secondary mb-3">
                    Cada juego cuenta con su propio módulo, controlador, vistas, scripts y endpoints independientes. Busca un juego de la lista para entrar directamente.
                </p>

                <div class="row g-2 align-items-center">
                    <div class="col-md">
                        <input
                            type="search"
                            id="hubGameSearch"
                            class="form-control form-control-lg"
                            placeholder="Buscar juego por nombre, modo o etiqueta (ej. Dota 2, Dark Carnival, Neutrales, Antigüedades)..."
                            autocomplete="off"
                        >
                    </div>
                    <div class="col-md-auto">
                        <span class="badge text-bg-secondary px-3 py-2 fs-6 fw-normal" id="hubGameCount">
                            <?= count($games) ?> juego<?= count($games) === 1 ? '' : 's' ?>
                        </span>
                    </div>
                </div>
            </div>
        </section>

        <section class="row row-cols-1 row-cols-lg-2 g-4" id="hubGamesGrid" aria-label="Lista de juegos">
            <?php foreach ($games as $game): ?>
                <?php
                    $searchHay = strtolower(implode(' ', array_merge(
                        [(string) $game['name'], (string) $game['slug'], (string) $game['category'], (string) $game['subtitle'], (string) $game['description']],
                        is_array($game['tags'] ?? null) ? $game['tags'] : []
                    )));
                    $patch = is_array($game['patch'] ?? null) ? $game['patch'] : null;
                    $patchVer = $patch['version'] ?? ($game['patchVersion'] ?? null);
                    $isCrimson = ($game['accent'] ?? '') === 'crimson';
                    $borderCls = $isCrimson ? 'border-danger' : 'border-primary';
                    $emblemCls = $isCrimson ? 'text-danger bg-danger bg-opacity-10 border-danger-subtle' : 'text-info bg-primary bg-opacity-10 border-primary-subtle';
                ?>
                <div class="col" data-game-search="<?= esc($searchHay) ?>">
                    <a class="card h-100 text-decoration-none text-body bg-body-tertiary shadow-sm cb-card border-top border-3 <?= $borderCls ?>" href="<?= esc((string) $game['url']) ?>">
                        <div class="card-body d-flex flex-column gap-3 p-4">
                            <div class="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                                <div class="d-flex align-items-center gap-3">
                                    <div class="cb-brand-emblem rounded-3 border <?= $emblemCls ?>" aria-hidden="true">
                                        <?= esc((string) ($game['icon'] ?? '❖')) ?>
                                    </div>
                                    <div>
                                        <div class="small text-uppercase text-body-secondary fw-semibold"><?= esc((string) ($game['category'] ?? 'Juego')) ?></div>
                                        <h3 class="h4 mb-0 fw-bold"><?= esc((string) $game['name']) ?></h3>
                                    </div>
                                </div>
                                <div class="d-flex flex-column align-items-end gap-1">
                                    <?php if (! empty($patchVer)): ?>
                                        <span class="badge text-bg-warning" title="<?= esc(($patch['versionDate'] ?? '') !== '' ? 'Fecha build: ' . $patch['versionDate'] : 'Versión detectada en /extraido') ?>">
                                            Parche <?= esc((string) $patchVer) ?>
                                        </span>
                                    <?php endif; ?>
                                    <code class="small px-2 py-1 rounded bg-dark border border-secondary-subtle">/games/<?= esc((string) $game['slug']) ?></code>
                                </div>
                            </div>

                            <p class="text-body-secondary small mb-0"><?= esc((string) ($game['description'] ?? '')) ?></p>

                            <div class="row row-cols-2 row-cols-sm-4 g-2">
                                <?php foreach (($game['stats'] ?? []) as $st): ?>
                                    <div class="col">
                                        <div class="p-2 rounded bg-dark border border-secondary-subtle text-center">
                                            <div class="fw-bold fs-6"><?= esc(number_format((int) $st['value'], 0, ',', '.')) ?></div>
                                            <div class="small text-body-secondary" style="font-size:0.74rem;"><?= esc((string) $st['label']) ?></div>
                                        </div>
                                    </div>
                                <?php endforeach; ?>
                            </div>

                            <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap pt-2 mt-auto border-top">
                                <div class="d-flex flex-wrap gap-1">
                                    <?php foreach (($game['tags'] ?? []) as $tag): ?>
                                        <span class="badge text-bg-secondary bg-opacity-50 fw-normal"><?= esc((string) $tag) ?></span>
                                    <?php endforeach; ?>
                                </div>
                                <span class="fw-semibold text-warning small">Abrir combinador →</span>
                            </div>
                        </div>
                    </a>
                </div>
            <?php endforeach; ?>
        </section>

        <div class="alert alert-secondary text-center mt-4 d-none" id="hubEmptyState">
            No se encontraron juegos que coincidan con tu búsqueda.
        </div>
    </main>

    <script src="<?= esc(asset_v('assets/vendor/bootstrap/bootstrap.bundle.min.js')) ?>" defer></script>
    <script>
        (() => {
            'use strict';
            const input = document.getElementById('hubGameSearch');
            const grid = document.getElementById('hubGamesGrid');
            const countEl = document.getElementById('hubGameCount');
            const emptyEl = document.getElementById('hubEmptyState');
            const cards = Array.from(grid.querySelectorAll('[data-game-search]'));

            input.addEventListener('input', () => {
                const q = input.value.trim().toLowerCase();
                let visible = 0;
                for (const card of cards) {
                    const match = q === '' || (card.dataset.gameSearch || '').includes(q);
                    card.classList.toggle('d-none', !match);
                    if (match) visible++;
                }
                countEl.textContent = `${visible} juego${visible === 1 ? '' : 's'}`;
                emptyEl.classList.toggle('d-none', visible > 0);
            });
        })();
    </script>
</body>
</html>
