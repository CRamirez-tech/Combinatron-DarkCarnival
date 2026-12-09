<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Combinatron — Dota 2</title>
    <link rel="stylesheet" href="<?= esc(base_url('assets/css/combinatron.css')) ?>">
</head>
<body data-game="dota2">
    <?= view('games/_partials/topbar', ['gameMeta' => $gameMeta, 'allGames' => $allGames]) ?>

    <main class="container">
        <!-- Dota 2 KPI Strip -->
        <section class="kpi-grid kpi-grid-4" aria-label="Resumen de Dota 2">
            <article class="kpi-card kpi-crimson" data-jump-tab="items" data-jump-filter="all">
                <span class="kpi-label">Ítems Dota 2</span>
                <strong class="kpi-value" id="kpiDotaItems"><?= esc((string) ($summary['totalItems'] ?? 0)) ?></strong>
                <span class="kpi-sub">Tienda base y consumibles</span>
            </article>
            <article class="kpi-card kpi-gold" data-jump-tab="combiner">
                <span class="kpi-label">Recetas Dota 2</span>
                <strong class="kpi-value" id="kpiDotaRecipes"><?= esc((string) ($summary['craftableRecipes'] ?? 0)) ?></strong>
                <span class="kpi-sub"><?= esc((string) ($summary['recipeComponents'] ?? 0)) ?> componentes combinables</span>
            </article>
            <article class="kpi-card kpi-purple" data-jump-tab="neutrals">
                <span class="kpi-label">Ítems Neutrales</span>
                <strong class="kpi-value" id="kpiDotaNeutrals"><?= esc((string) ($summary['totalNeutrals'] ?? 0)) ?></strong>
                <span class="kpi-sub" id="kpiDotaNeutralsSub"><?= esc((string) ($summary['neutralArtifacts'] ?? 0)) ?> artefactos · <?= esc((string) ($summary['neutralEnhancements'] ?? 0)) ?> encantamientos</span>
            </article>
            <article class="kpi-card kpi-sky" data-jump-tab="heroes">
                <span class="kpi-label">Héroes Dota 2</span>
                <strong class="kpi-value" id="kpiDotaHeroes"><?= esc((string) ($summary['totalHeroes'] ?? 0)) ?></strong>
                <span class="kpi-sub">Fuerza · Agilidad · Int · Universal</span>
            </article>
        </section>

        <!-- Dota 2 Navigation Tabs -->
        <nav class="tabs" role="tablist" aria-label="Secciones de Dota 2">
            <button type="button" class="tab active" role="tab" aria-selected="true" data-tab="items">
                ⚔ Ítems Base
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="combiner">
                ❖ Combinador de Recetas
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="neutrals">
                ◆ Ítems Neutrales
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="heroes">
                ⚑ Héroes
            </button>
        </nav>

        <div id="statusBanner" class="status-banner">
            <div class="spinner" aria-hidden="true"></div>
            <span>Cargando catálogo de Dota 2...</span>
        </div>

        <!-- TAB 1: DOTA 2 BASE ITEMS -->
        <section id="tab-items" class="tab-panel active">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="itemSearch" placeholder="Buscar ítem, stat (ej. crit, armor, cooldown) o componente...">
                </div>
                <div class="filter-pills" id="itemCategoryPills" role="group" aria-label="Categorías de Dota 2">
                    <button type="button" class="pill active" data-filter="all">Todos</button>
                    <button type="button" class="pill" data-filter="craftable">❖ Combinables</button>
                    <button type="button" class="pill" data-filter="component">Componentes Base</button>
                    <button type="button" class="pill" data-filter="consumable">Consumibles / Roshan</button>
                </div>
                <div class="result-meta" id="itemCountLabel">0 ítems</div>
            </div>
            <div id="itemsGrid" class="card-grid"></div>
        </section>

        <!-- TAB 2: DOTA 2 COMBINER (6 INVENTORY + 3 STASH + 1 NEUTRAL) -->
        <section id="tab-combiner" class="tab-panel">
            <div class="combiner-layout">
                <aside class="combiner-sidebar">
                    <div class="panel-header">
                        <h2>1. Tu Inventario</h2>
                        <div class="hud-header-actions">
                            <button type="button" class="btn btn-sm btn-ghost" id="btnUndoCombine" disabled title="Deshacer última acción">↩ Deshacer</button>
                            <button type="button" class="btn btn-sm btn-ghost" id="btnClearComponents">Limpiar</button>
                        </div>
                    </div>

                    <div class="hud-inventory-box">
                        <div class="hud-top-row">
                            <div class="hud-section-main">
                                <div class="hud-section-label">
                                    <span>Inventario</span>
                                    <span class="hud-slot-counter" id="hudMainCount">0 / 6</span>
                                </div>
                                <div class="hud-grid hud-grid-6" id="hudMainGrid" aria-label="Inventario principal de 6 espacios"></div>
                            </div>

                            <div class="hud-section-neutral">
                                <div class="hud-section-label"><span>Neutral</span></div>
                                <div id="hudNeutralSlotWrap"></div>
                            </div>
                        </div>

                        <div class="hud-section-stash">
                            <div class="hud-section-label">
                                <span>Stash</span>
                                <span class="hud-slot-counter" id="hudStashCount">0 / 3</span>
                            </div>
                            <div class="hud-grid hud-grid-3" id="hudStashGrid" aria-label="Stash de 3 espacios"></div>
                        </div>

                        <div class="neutral-picker-panel" id="neutralPickerPanel" hidden>
                            <div class="neutral-picker-head">
                                <strong>Elegir Ítem Neutral</strong>
                                <button type="button" class="btn btn-sm btn-ghost" id="btnCloseNeutralPicker">✕</button>
                            </div>
                            <div class="search-box compact">
                                <input type="search" id="neutralSlotSearch" placeholder="Buscar ítem neutral...">
                            </div>
                            <div class="neutral-picker-list" id="neutralPickerList"></div>
                        </div>

                        <div class="hud-feedback" id="combinerFeedback" hidden></div>
                    </div>

                    <div class="search-box compact">
                        <input type="search" id="componentSearch" placeholder="Agregar componente al inventario...">
                    </div>
                    <div class="component-picker" id="componentPicker"></div>
                </aside>

                <div class="combiner-results">
                    <div class="panel-header">
                        <h2>2. Combinaciones posibles</h2>
                        <span class="result-meta" id="combinerCountLabel">Todas las recetas</span>
                    </div>

                    <div class="combiner-filter-panel">
                        <div class="combiner-filter-top">
                            <div class="search-box compact combiner-recipe-search">
                                <input type="search" id="combinerRecipeSearch" placeholder="Buscar receta o componente...">
                            </div>
                            <div class="view-toggle" id="combinerViewToggle" role="group" aria-label="Modo de visualización">
                                <button type="button" class="view-btn active" data-view="cards">☷ Tarjetas</button>
                                <button type="button" class="view-btn" data-view="tree">🌳 Árbol</button>
                            </div>
                        </div>

                        <div class="combiner-filter-rows">
                            <div class="filter-group">
                                <span class="filter-group-label">Progreso</span>
                                <div class="filter-pills" id="combinerMatchPills" role="group" aria-label="Progreso con tu inventario">
                                    <button type="button" class="pill active" data-match="all">Todas</button>
                                    <button type="button" class="pill" data-match="ready">✓ Listas</button>
                                    <button type="button" class="pill" data-match="partial">◐ Con piezas</button>
                                </div>
                            </div>

                            <div class="filter-group">
                                <span class="filter-group-label">Costo</span>
                                <div class="filter-pills" id="combinerCostPills" role="group" aria-label="Filtrar por costo de oro">
                                    <button type="button" class="pill active" data-cost="all">Cualquiera</button>
                                    <button type="button" class="pill" data-cost="low">≤ 2,500g</button>
                                    <button type="button" class="pill" data-cost="mid">2,500–4,500g</button>
                                    <button type="button" class="pill" data-cost="high">&gt; 4,500g</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div id="combinerGrid" class="combiner-list"></div>

                    <div id="combinerTreeStage" class="gtree-stage" hidden>
                        <div class="gtree-toolbar">
                            <div class="gtree-select-wrap">
                                <label for="treeRootSelect" class="sr-only">Ítem raíz del árbol</label>
                                <select id="treeRootSelect" class="select-input gtree-select"></select>
                            </div>
                            <div class="gtree-actions">
                                <div class="tier-btn-group" aria-label="Zoom del árbol">
                                    <button type="button" class="tier-btn" id="btnTreeZoomOut" title="Alejar">−</button>
                                    <button type="button" class="tier-btn" id="btnTreeZoomReset" title="Restablecer zoom">100%</button>
                                    <button type="button" class="tier-btn" id="btnTreeZoomIn" title="Acercar">+</button>
                                </div>
                                <button type="button" class="btn btn-sm" id="btnTreeOpenDrawer">ℹ Ver ficha</button>
                            </div>
                        </div>

                        <div id="treePathBar" class="gtree-path-bar" hidden></div>

                        <div class="gtree-viewport" id="treeViewport">
                            <div class="gtree-canvas" id="treeCanvas"></div>
                        </div>

                        <div class="gtree-legend">
                            <span><i class="legend-dot dot-craftable"></i> Combinable</span>
                            <span><i class="legend-dot dot-owned"></i> En tu inventario</span>
                            <span><i class="legend-dot dot-base"></i> Componente base</span>
                            <span class="legend-tip">Haz clic en un nodo para explorar su árbol o en <strong>ℹ</strong> para ver estadísticas.</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- TAB 3: NEUTRAL ITEMS -->
        <section id="tab-neutrals" class="tab-panel">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="neutralSearch" placeholder="Buscar ítem neutral, encantamiento o stat...">
                </div>
                <div class="filter-pills" id="neutralKindPills" role="group" aria-label="Tipo de ítem neutral">
                    <button type="button" class="pill active" data-kind="all">Todos</button>
                    <button type="button" class="pill" data-kind="artifact">◆ Artefactos</button>
                    <button type="button" class="pill" data-kind="enhancement">✦ Encantamientos</button>
                </div>
                <div class="filter-pills" id="neutralTierPills" hidden role="group" aria-label="Tier de ítem neutral">
                    <button type="button" class="pill active" data-tier="all">Todos los Tiers</button>
                    <button type="button" class="pill" data-tier="1">Tier 1</button>
                    <button type="button" class="pill" data-tier="2">Tier 2</button>
                    <button type="button" class="pill" data-tier="3">Tier 3</button>
                    <button type="button" class="pill" data-tier="4">Tier 4</button>
                    <button type="button" class="pill" data-tier="5">Tier 5</button>
                </div>
                <div class="result-meta" id="neutralCountLabel">0 ítems neutrales</div>
            </div>
            <div id="neutralsGrid" class="card-grid"></div>
        </section>

        <!-- TAB 4: DOTA 2 HEROES -->
        <section id="tab-heroes" class="tab-panel">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="heroSearch" placeholder="Buscar héroe o rol...">
                </div>
                <div class="filter-pills" id="heroAttrPills" role="group" aria-label="Filtrar héroes por atributo">
                    <button type="button" class="pill active" data-attr="all">Todos</button>
                    <button type="button" class="pill" data-attr="strength">Fuerza</button>
                    <button type="button" class="pill" data-attr="agility">Agilidad</button>
                    <button type="button" class="pill" data-attr="intelligence">Inteligencia</button>
                    <button type="button" class="pill" data-attr="universal">Universal</button>
                    <button type="button" class="pill" data-attr="Melee">Melee</button>
                    <button type="button" class="pill" data-attr="Ranged">Ranged</button>
                </div>
                <div class="result-meta" id="heroCountLabel">0 héroes</div>
            </div>
            <div id="heroesGrid" class="card-grid"></div>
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
    <script src="<?= esc(base_url('assets/js/core/combinatron-core.js')) ?>" defer></script>
    <script src="<?= esc(base_url('assets/js/games/dota2.js')) ?>" defer></script>
</body>
</html>
