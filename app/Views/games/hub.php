<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Combinatron — Selector de Juegos</title>
    <link rel="stylesheet" href="<?= esc(base_url('assets/css/combinatron.css')) ?>">
</head>
<body class="hub-body">
    <header class="topbar">
        <div class="topbar-inner">
            <div class="brand">
                <div class="brand-emblem" aria-hidden="true">❖</div>
                <div>
                    <h1>Combinatron</h1>
                    <p class="subtitle">Plataforma modular de ítems, recetas y combinadores por juego</p>
                </div>
            </div>
            <div class="topbar-actions">
                <span class="meta-badge"><?= count($games) ?> juegos disponibles</span>
            </div>
        </div>
    </header>

    <main class="container hub-container">
        <section class="hub-hero">
            <div class="hub-hero-copy">
                <span class="badge badge-craftable">❖ Selector de Juegos</span>
                <h2>Elige un juego para abrir su combinador</h2>
                <p class="muted-text">
                    Cada juego cuenta con su propio módulo, controlador, vistas, scripts y endpoints independientes. Busca un juego de la lista para entrar directamente.
                </p>
            </div>

            <div class="hub-search-bar">
                <div class="search-box hub-search-box">
                    <input
                        type="search"
                        id="hubGameSearch"
                        placeholder="Buscar juego por nombre, modo o etiqueta (ej. Dota 2, Dark Carnival, Neutrales, Antigüedades)..."
                        autocomplete="off"
                    >
                </div>
                <span class="result-meta" id="hubGameCount"><?= count($games) ?> juego<?= count($games) === 1 ? '' : 's' ?></span>
            </div>
        </section>

        <section class="hub-grid" id="hubGamesGrid" aria-label="Lista de juegos">
            <?php foreach ($games as $game): ?>
                <?php
                    $searchHay = strtolower(implode(' ', array_merge(
                        [(string) $game['name'], (string) $game['slug'], (string) $game['category'], (string) $game['subtitle'], (string) $game['description']],
                        is_array($game['tags'] ?? null) ? $game['tags'] : []
                    )));
                    $patch = is_array($game['patch'] ?? null) ? $game['patch'] : null;
                    $patchVer = $patch['version'] ?? ($game['patchVersion'] ?? null);
                ?>
                <a
                    class="hub-game-card accent-<?= esc((string) ($game['accent'] ?? 'gold')) ?>"
                    href="<?= esc((string) $game['url']) ?>"
                    data-game-search="<?= esc($searchHay) ?>"
                >
                    <div class="hub-card-top">
                        <div class="hub-card-title-row">
                            <div class="hub-card-emblem" aria-hidden="true"><?= esc((string) ($game['icon'] ?? '❖')) ?></div>
                            <div>
                                <div class="hub-card-cat"><?= esc((string) ($game['category'] ?? 'Juego')) ?></div>
                                <h3 class="hub-card-name"><?= esc((string) $game['name']) ?></h3>
                            </div>
                        </div>
                        <div class="hub-card-right-badges">
                            <?php if (! empty($patchVer)): ?>
                                <span class="badge badge-patch" title="<?= esc(($patch['versionDate'] ?? '') !== '' ? 'Fecha build: ' . $patch['versionDate'] : 'Versión detectada en /extraido') ?>">
                                    Parche <?= esc((string) $patchVer) ?>
                                </span>
                            <?php endif; ?>
                            <code class="hub-endpoint-pill">/games/<?= esc((string) $game['slug']) ?></code>
                        </div>
                    </div>

                    <p class="hub-card-desc"><?= esc((string) ($game['description'] ?? '')) ?></p>

                    <div class="hub-stats-row">
                        <?php foreach (($game['stats'] ?? []) as $st): ?>
                            <div class="hub-stat-cell">
                                <strong><?= esc(number_format((int) $st['value'], 0, ',', '.')) ?></strong>
                                <span><?= esc((string) $st['label']) ?></span>
                            </div>
                        <?php endforeach; ?>
                    </div>

                    <div class="hub-card-footer">
                        <div class="badges">
                            <?php foreach (($game['tags'] ?? []) as $tag): ?>
                                <span class="badge badge-component"><?= esc((string) $tag) ?></span>
                            <?php endforeach; ?>
                        </div>
                        <span class="hub-open-cta">Abrir combinador →</span>
                    </div>
                </a>
            <?php endforeach; ?>
        </section>

        <div class="empty-state" id="hubEmptyState" hidden>
            No se encontraron juegos que coincidan con tu búsqueda.
        </div>
    </main>

    <script>
        (() => {
            'use strict';
            const input = document.getElementById('hubGameSearch');
            const grid = document.getElementById('hubGamesGrid');
            const countEl = document.getElementById('hubGameCount');
            const emptyEl = document.getElementById('hubEmptyState');
            const cards = Array.from(grid.querySelectorAll('.hub-game-card'));

            function filterGames() {
                const q = input.value.trim().toLowerCase();
                let visible = 0;
                for (const card of cards) {
                    const hay = card.dataset.gameSearch || '';
                    const match = q === '' || hay.includes(q);
                    card.hidden = !match;
                    if (match) visible++;
                }
                countEl.textContent = `${visible} juego${visible === 1 ? '' : 's'}`;
                emptyEl.hidden = visible > 0;
            }

            input.addEventListener('input', filterGames);
        })();
    </script>
</body>
</html>
