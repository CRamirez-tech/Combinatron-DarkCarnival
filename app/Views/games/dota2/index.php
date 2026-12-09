<!DOCTYPE html>
<html lang="es" data-bs-theme="dark">
<head>
    <?= view('games/_partials/head', ['title' => 'Combinatron — Dota 2']) ?>
</head>
<body data-game="dota2">
    <?= view('games/_partials/topbar', ['gameMeta' => $gameMeta, 'allGames' => $allGames]) ?>

    <main class="container-xxl py-4">
        <!-- Dota 2 KPI Strip -->
        <section class="row row-cols-2 row-cols-lg-4 g-3 mb-4" aria-label="Resumen de Dota 2">
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-danger h-100 cb-card" data-jump-tab="items" data-jump-filter="all">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Ítems Dota 2</div>
                        <div class="fs-3 fw-bold" id="kpiDotaItems"><?= esc((string) ($summary['totalItems'] ?? 0)) ?></div>
                        <div class="small text-body-secondary">Tienda base y consumibles</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-warning h-100 cb-card" data-jump-tab="combiner">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Recetas Dota 2</div>
                        <div class="fs-3 fw-bold" id="kpiDotaRecipes"><?= esc((string) ($summary['craftableRecipes'] ?? 0)) ?></div>
                        <div class="small text-body-secondary"><?= esc((string) ($summary['recipeComponents'] ?? 0)) ?> componentes combinables</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-primary h-100 cb-card" data-jump-tab="neutrals">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Ítems Neutrales</div>
                        <div class="fs-3 fw-bold" id="kpiDotaNeutrals"><?= esc((string) ($summary['totalNeutrals'] ?? 0)) ?></div>
                        <div class="small text-body-secondary" id="kpiDotaNeutralsSub"><?= esc((string) ($summary['neutralArtifacts'] ?? 0)) ?> artefactos · <?= esc((string) ($summary['neutralEnhancements'] ?? 0)) ?> encantamientos</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-info h-100 cb-card" data-jump-tab="heroes">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Héroes Dota 2</div>
                        <div class="fs-3 fw-bold" id="kpiDotaHeroes"><?= esc((string) ($summary['totalHeroes'] ?? 0)) ?></div>
                        <div class="small text-body-secondary">Fuerza · Agilidad · Int · Universal</div>
                    </div>
                </article>
            </div>
        </section>

        <!-- Dota 2 Navigation Tabs -->
        <ul class="nav nav-tabs mb-3" role="tablist" aria-label="Secciones de Dota 2">
            <li class="nav-item" role="presentation">
                <button type="button" class="nav-link active" role="tab" aria-selected="true" data-tab="items">⚔ Ítems Base</button>
            </li>
            <li class="nav-item" role="presentation">
                <button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="combiner">❖ Combinador de Recetas</button>
            </li>
            <li class="nav-item" role="presentation">
                <button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="neutrals">◆ Ítems Neutrales</button>
            </li>
            <li class="nav-item" role="presentation">
                <button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="heroes">⚑ Héroes</button>
            </li>
        </ul>

        <div id="statusBanner" class="alert alert-secondary d-flex align-items-center gap-2 py-2">
            <div class="spinner-border spinner-border-sm text-warning" role="status" aria-hidden="true"></div>
            <span>Cargando catálogo de Dota 2...</span>
        </div>

        <!-- TAB 1: DOTA 2 BASE ITEMS -->
        <section id="tab-items" class="tab-panel">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="itemSearch" class="form-control form-control-sm flex-grow-1" style="max-width:340px" placeholder="Buscar ítem, stat (ej. crit, armor, cooldown) o componente...">
                    <div class="btn-group btn-group-sm flex-wrap" id="itemCategoryPills" role="group" aria-label="Categorías de Dota 2">
                        <button type="button" class="btn btn-warning active" data-filter="all">Todos</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="craftable">❖ Combinables</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="component">Componentes Base</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="consumable">Consumibles / Roshan</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="itemCountLabel">0 ítems</span>
                </div>
            </div>
            <div id="itemsGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>

        <!-- TAB 2: DOTA 2 COMBINER (6 INVENTORY + 3 STASH + 1 NEUTRAL) -->
        <section id="tab-combiner" class="tab-panel d-none">
            <div class="row g-4 align-items-start">
                <aside class="col-lg-4">
                    <div class="card bg-body-tertiary sticky-lg-top" style="top: 84px; z-index: 10;">
                        <div class="card-header d-flex align-items-center justify-content-between gap-2">
                            <h2 class="h6 mb-0 fw-bold">1. Tu Inventario</h2>
                            <div class="btn-group btn-group-sm">
                                <button type="button" class="btn btn-outline-secondary" id="btnUndoCombine" disabled title="Deshacer última acción">↩ Deshacer</button>
                                <button type="button" class="btn btn-outline-secondary" id="btnClearComponents">Limpiar</button>
                            </div>
                        </div>
                        <div class="card-body d-flex flex-column gap-3">
                            <!-- Dota 2 HUD Inventory 6 + 3 + Neutral -->
                            <div class="p-2 rounded bg-dark border border-secondary-subtle d-flex flex-column gap-2">
                                <div class="d-flex align-items-start gap-2">
                                    <div class="flex-grow-1 min-w-0">
                                        <div class="d-flex justify-content-between small text-uppercase text-body-secondary mb-1" style="font-size:0.72rem;">
                                            <span>Inventario</span>
                                            <span class="fw-semibold" id="hudMainCount">0 / 6</span>
                                        </div>
                                        <div class="hud-grid-6" id="hudMainGrid" aria-label="Inventario principal de 6 espacios"></div>
                                    </div>
                                    <div class="d-flex flex-column align-items-center" style="width:82px; flex-shrink:0;">
                                        <div class="small text-uppercase text-body-secondary mb-1" style="font-size:0.72rem;">Neutral</div>
                                        <div id="hudNeutralSlotWrap" class="d-flex flex-column align-items-center"></div>
                                    </div>
                                </div>

                                <div>
                                    <div class="d-flex justify-content-between small text-uppercase text-body-secondary mb-1" style="font-size:0.72rem;">
                                        <span>Stash</span>
                                        <span class="fw-semibold" id="hudStashCount">0 / 3</span>
                                    </div>
                                    <div class="hud-grid-3" id="hudStashGrid" aria-label="Stash de 3 espacios"></div>
                                </div>

                                <div class="p-2 rounded bg-body-tertiary border border-primary-subtle d-none" id="neutralPickerPanel">
                                    <div class="d-flex align-items-center justify-content-between mb-2">
                                        <strong class="small">Elegir Ítem Neutral</strong>
                                        <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" id="btnCloseNeutralPicker">✕</button>
                                    </div>
                                    <input type="search" id="neutralSlotSearch" class="form-control form-control-sm mb-2" placeholder="Buscar ítem neutral...">
                                    <div class="list-group list-group-flush cb-scroll-list-sm" id="neutralPickerList"></div>
                                </div>

                                <div class="alert py-2 px-2 mb-0 small d-none" id="combinerFeedback"></div>
                            </div>

                            <input type="search" id="componentSearch" class="form-control form-control-sm" placeholder="Agregar componente al inventario...">
                            <div class="list-group cb-scroll-list" id="componentPicker"></div>
                        </div>
                    </div>
                </aside>

                <div class="col-lg-8">
                    <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                        <h2 class="h5 mb-0 fw-bold">2. Combinaciones posibles</h2>
                        <span class="badge text-bg-secondary fw-normal" id="combinerCountLabel">Todas las recetas</span>
                    </div>

                    <!-- Ordered Combiner Filter Panel -->
                    <div class="card bg-body-tertiary mb-3">
                        <div class="card-body py-2 px-3 d-flex flex-column gap-2">
                            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                                <input type="search" id="combinerRecipeSearch" class="form-control form-control-sm flex-grow-1" style="max-width:360px" placeholder="Buscar receta o componente...">
                                <div class="btn-group btn-group-sm" id="combinerViewToggle" role="group" aria-label="Modo de visualización">
                                    <button type="button" class="btn btn-warning active" data-view="cards">☷ Tarjetas</button>
                                    <button type="button" class="btn btn-outline-secondary" data-view="tree">🌳 Árbol</button>
                                </div>
                            </div>

                            <div class="d-flex flex-wrap align-items-center gap-3 pt-2 border-top">
                                <div class="d-flex align-items-center gap-2 flex-wrap">
                                    <span class="small text-uppercase text-body-secondary fw-semibold" style="font-size:0.72rem;">Progreso</span>
                                    <div class="btn-group btn-group-sm" id="combinerMatchPills" role="group">
                                        <button type="button" class="btn btn-warning active" data-match="all">Todas</button>
                                        <button type="button" class="btn btn-outline-secondary" data-match="ready">✓ Listas</button>
                                        <button type="button" class="btn btn-outline-secondary" data-match="partial">◐ Con piezas</button>
                                    </div>
                                </div>

                                <div class="d-flex align-items-center gap-2 flex-wrap">
                                    <span class="small text-uppercase text-body-secondary fw-semibold" style="font-size:0.72rem;">Costo</span>
                                    <div class="btn-group btn-group-sm" id="combinerCostPills" role="group">
                                        <button type="button" class="btn btn-warning active" data-cost="all">Cualquiera</button>
                                        <button type="button" class="btn btn-outline-secondary" data-cost="low">≤ 2,500g</button>
                                        <button type="button" class="btn btn-outline-secondary" data-cost="mid">2,500–4,500g</button>
                                        <button type="button" class="btn btn-outline-secondary" data-cost="high">&gt; 4,500g</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div id="combinerGrid" class="row row-cols-1 row-cols-md-2 g-3"></div>

                    <div id="combinerTreeStage" class="card bg-body-tertiary d-none">
                        <div class="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
                            <select id="treeRootSelect" class="form-select form-select-sm" style="max-width:340px" aria-label="Ítem raíz del árbol"></select>
                            <div class="d-flex align-items-center gap-2">
                                <div class="btn-group btn-group-sm" aria-label="Zoom del árbol">
                                    <button type="button" class="btn btn-outline-secondary" id="btnTreeZoomOut" title="Alejar">−</button>
                                    <button type="button" class="btn btn-outline-secondary" id="btnTreeZoomReset" title="Restablecer zoom">100%</button>
                                    <button type="button" class="btn btn-outline-secondary" id="btnTreeZoomIn" title="Acercar">+</button>
                                </div>
                                <button type="button" class="btn btn-sm btn-outline-info" id="btnTreeOpenDrawer">ℹ Ver ficha</button>
                            </div>
                        </div>
                        <div class="card-body d-flex flex-column gap-2">
                            <div id="treePathBar" class="d-flex flex-wrap align-items-center gap-2 small d-none"></div>
                            <div class="gtree-viewport" id="treeViewport">
                                <div class="gtree-canvas" id="treeCanvas"></div>
                            </div>
                            <div class="d-flex flex-wrap align-items-center gap-3 small text-body-secondary">
                                <span><span class="badge text-bg-warning">❖</span> Combinable</span>
                                <span><span class="badge text-bg-success">✓</span> En tu inventario</span>
                                <span><span class="badge text-bg-secondary">•</span> Componente base</span>
                                <span class="ms-auto">Clic en un nodo para centrar o en <strong>ℹ</strong> para ver ficha.</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- TAB 3: NEUTRAL ITEMS -->
        <section id="tab-neutrals" class="tab-panel d-none">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="neutralSearch" class="form-control form-control-sm flex-grow-1" style="max-width:320px" placeholder="Buscar ítem neutral, encantamiento o stat...">
                    <div class="btn-group btn-group-sm" id="neutralKindPills" role="group">
                        <button type="button" class="btn btn-warning active" data-kind="all">Todos</button>
                        <button type="button" class="btn btn-outline-secondary" data-kind="artifact">◆ Artefactos</button>
                        <button type="button" class="btn btn-outline-secondary" data-kind="enhancement">✦ Encantamientos</button>
                    </div>
                    <div class="btn-group btn-group-sm d-none" id="neutralTierPills" role="group">
                        <button type="button" class="btn btn-warning active" data-tier="all">Todos los Tiers</button>
                        <button type="button" class="btn btn-outline-secondary" data-tier="1">T1</button>
                        <button type="button" class="btn btn-outline-secondary" data-tier="2">T2</button>
                        <button type="button" class="btn btn-outline-secondary" data-tier="3">T3</button>
                        <button type="button" class="btn btn-outline-secondary" data-tier="4">T4</button>
                        <button type="button" class="btn btn-outline-secondary" data-tier="5">T5</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="neutralCountLabel">0 ítems neutrales</span>
                </div>
            </div>
            <div id="neutralsGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>

        <!-- TAB 4: DOTA 2 HEROES -->
        <section id="tab-heroes" class="tab-panel d-none">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="heroSearch" class="form-control form-control-sm flex-grow-1" style="max-width:300px" placeholder="Buscar héroe o rol...">
                    <div class="btn-group btn-group-sm flex-wrap" id="heroAttrPills" role="group">
                        <button type="button" class="btn btn-warning active" data-attr="all">Todos</button>
                        <button type="button" class="btn btn-outline-secondary" data-attr="strength">Fuerza</button>
                        <button type="button" class="btn btn-outline-secondary" data-attr="agility">Agilidad</button>
                        <button type="button" class="btn btn-outline-secondary" data-attr="intelligence">Inteligencia</button>
                        <button type="button" class="btn btn-outline-secondary" data-attr="universal">Universal</button>
                        <button type="button" class="btn btn-outline-secondary" data-attr="Melee">Melee</button>
                        <button type="button" class="btn btn-outline-secondary" data-attr="Ranged">Ranged</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="heroCountLabel">0 héroes</span>
                </div>
            </div>
            <div id="heroesGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>
    </main>

    <?= view('games/_partials/drawer') ?>

    <script>
        window.COMBINATRON_CONFIG = {
            gameSlug: 'dota2',
            assetBaseUrl: <?= json_encode(rtrim(base_url(), '/') . '/', JSON_UNESCAPED_SLASHES) ?>,
            catalogUrl: <?= json_encode(site_url('api/games/dota2/catalog'), JSON_UNESCAPED_SLASHES) ?>,
            refreshUrl: <?= json_encode(site_url('api/games/dota2/refresh'), JSON_UNESCAPED_SLASHES) ?>,
            itemUrlBase: <?= json_encode(rtrim(site_url('api/games/dota2/item'), '/') . '/', JSON_UNESCAPED_SLASHES) ?>,
        };
    </script>
    <script src="<?= esc(asset_v('assets/js/core/combinatron-core.js')) ?>" defer></script>
    <script src="<?= esc(asset_v('assets/js/games/dota2.js')) ?>" defer></script>
</body>
</html>
