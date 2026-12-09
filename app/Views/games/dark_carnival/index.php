<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Combinatron — Dark Carnival</title>
    <link rel="stylesheet" href="<?= esc(base_url('assets/css/combinatron.css')) ?>">
</head>
<body data-game="dark_carnival">
    <?= view('games/_partials/topbar', ['gameMeta' => $gameMeta, 'allGames' => $allGames]) ?>

    <main class="container">
        <!-- Dark Carnival KPI Strip -->
        <section class="kpi-grid" aria-label="Resumen de Dark Carnival">
            <article class="kpi-card kpi-gold" data-jump-tab="combiner">
                <span class="kpi-label">Recetas del Evento</span>
                <strong class="kpi-value" id="kpiCraftables"><?= esc((string) ($summary['activeCraftables'] ?? $summary['craftableRecipes'] ?? 0)) ?></strong>
                <span class="kpi-sub" id="kpiCraftablesSub"><?= esc((string) ($summary['craftableRecipes'] ?? 0)) ?> totales · <?= esc((string) ($summary['inactiveCraftables'] ?? 0)) ?> inactivas</span>
            </article>
            <article class="kpi-card kpi-amber" data-jump-tab="antiques">
                <span class="kpi-label">🏆 Logro Antigüedades</span>
                <strong class="kpi-value" id="kpiAntiques">0 / <?= esc((string) ($summary['achievementAntiques'] ?? 21)) ?></strong>
                <div class="kpi-mini-bar"><div class="kpi-mini-fill" id="kpiAntiquesBar" style="width:0%"></div></div>
                <span class="kpi-sub" id="kpiAntiquesSub"><?= esc((string) ($summary['activeAntiques'] ?? 0)) ?> activas · progreso guardado</span>
            </article>
            <article class="kpi-card kpi-purple" data-jump-tab="relics">
                <span class="kpi-label">Reliquias Activas</span>
                <strong class="kpi-value" id="kpiRelics"><?= esc((string) ($summary['activeRelics'] ?? $summary['totalRelics'] ?? 0)) ?></strong>
                <span class="kpi-sub"><?= esc((string) ($summary['affixPools']['Souvenir'] ?? 0)) ?> affixes de reliquia</span>
            </article>
            <article class="kpi-card kpi-emerald" data-jump-tab="affixes">
                <span class="kpi-label">Modificadores (Affixes)</span>
                <strong class="kpi-value" id="kpiAffixes"><?= esc((string) ($summary['totalAffixes'] ?? 0)) ?></strong>
                <span class="kpi-sub">7 pools (Héroe, Shard, Eldritch...)</span>
            </article>
            <article class="kpi-card kpi-sky" data-jump-tab="heroes">
                <span class="kpi-label">Héroes del Evento</span>
                <strong class="kpi-value" id="kpiHeroes"><?= esc((string) ($summary['totalHeroes'] ?? 0)) ?></strong>
                <span class="kpi-sub"><?= esc((string) ($summary['tomes'] ?? 0)) ?> tomos de habilidad</span>
            </article>
        </section>

        <!-- Dark Carnival Navigation Tabs -->
        <nav class="tabs" role="tablist" aria-label="Secciones de Dark Carnival">
            <button type="button" class="tab active" role="tab" aria-selected="true" data-tab="items">
                ⚔ Ítems y Características
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="combiner">
                ❖ Combinador de Recetas
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="antiques">
                🏆 Logro Antigüedades <span class="tab-counter" id="tabAntiquesCounter">0/21</span>
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="relics">
                ✦ Reliquias
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="affixes">
                ✧ Modificadores (Affixes)
            </button>
            <button type="button" class="tab" role="tab" aria-selected="false" data-tab="heroes">
                ⚑ Héroes
            </button>
        </nav>

        <div id="statusBanner" class="status-banner">
            <div class="spinner" aria-hidden="true"></div>
            <span>Cargando catálogo de Dark Carnival...</span>
        </div>

        <!-- TAB 1: DARK CARNIVAL ITEMS -->
        <section id="tab-items" class="tab-panel active">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="itemSearch" placeholder="Buscar ítem, stat (ej. spell amp, lifesteal, cooldown) o componente...">
                </div>
                <select id="itemHeroSelect" class="select-input" aria-label="Filtrar ítems por héroe">
                    <option value="">Todos los héroes</option>
                </select>
                <div class="filter-pills" id="itemEventPills" role="group" aria-label="Estado en el evento">
                    <button type="button" class="pill active" data-event="active">✓ Activos</button>
                    <button type="button" class="pill" data-event="all">Todos</button>
                    <button type="button" class="pill" data-event="exclusive">⚑ Exclusivos de héroe</button>
                    <button type="button" class="pill" data-event="inactive">⊘ Inactivos</button>
                </div>
                <div class="filter-pills" id="itemCategoryPills">
                    <button type="button" class="pill active" data-filter="all">Todas las categorías</button>
                    <button type="button" class="pill" data-filter="craftable">Combinables</button>
                    <button type="button" class="pill" data-filter="antique">Antigüedades</button>
                    <button type="button" class="pill" data-filter="tome">Tomos</button>
                    <button type="button" class="pill" data-filter="tool">Sockets / Utilidad</button>
                    <button type="button" class="pill" data-filter="component">Componentes</button>
                    <button type="button" class="pill" data-filter="scalable">Con Escalado</button>
                </div>
                <div class="result-meta" id="itemCountLabel">0 ítems</div>
            </div>
            <div id="itemsGrid" class="card-grid"></div>
        </section>

        <!-- TAB 2: DARK CARNIVAL COMBINER (6 INVENTORY + 3 STASH + UNWAVERING CONDITION) -->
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
                        <div class="hud-section-main">
                            <div class="hud-section-label">
                                <span>Inventario</span>
                                <span class="hud-slot-counter" id="hudMainCount">0 / 6</span>
                            </div>
                            <div class="hud-grid hud-grid-6" id="hudMainGrid" aria-label="Inventario principal de 6 espacios"></div>
                        </div>

                        <div class="hud-section-stash">
                            <div class="hud-section-label">
                                <span>Stash</span>
                                <span class="hud-slot-counter" id="hudStashCount">0 / 3</span>
                            </div>
                            <div class="hud-grid hud-grid-3" id="hudStashGrid" aria-label="Stash de 3 espacios"></div>
                        </div>

                        <div class="dc-special-slot-bar" id="dcUnwaveringBar"></div>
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
                        <span class="result-meta" id="combinerCountLabel">Todas las recetas activas</span>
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
                                <span class="filter-group-label">Evento</span>
                                <div class="filter-pills" id="combinerActivePills" role="group" aria-label="Estado en el evento">
                                    <button type="button" class="pill active" data-active="active">✓ Activas</button>
                                    <button type="button" class="pill" data-active="all">Todas</button>
                                    <button type="button" class="pill" data-active="inactive">⊘ Inactivas</button>
                                </div>
                            </div>

                            <div class="filter-group">
                                <span class="filter-group-label">Categoría</span>
                                <div class="filter-pills" id="combinerAntiquePills" role="group" aria-label="Tipo de receta">
                                    <button type="button" class="pill active" data-antique="all">Todas</button>
                                    <button type="button" class="pill" data-antique="antique">★ Antigüedades</button>
                                    <button type="button" class="pill" data-antique="antique-missing">☐ Pendientes logro</button>
                                    <button type="button" class="pill" data-antique="non-antique">Otras</button>
                                </div>
                            </div>

                            <div class="filter-group">
                                <span class="filter-group-label">Héroe</span>
                                <select id="combinerHeroSelect" class="select-input select-compact" aria-label="Filtrar combinaciones por héroe">
                                    <option value="">Todos los héroes</option>
                                </select>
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
                            <span><i class="legend-dot dot-antique"></i> Antigüedad</span>
                            <span><i class="legend-dot dot-craftable"></i> Combinable</span>
                            <span><i class="legend-dot dot-owned"></i> En tu inventario</span>
                            <span><i class="legend-dot dot-base"></i> Componente base</span>
                            <span class="legend-tip">Haz clic en un nodo para explorar su árbol o en <strong>ℹ</strong> para ver estadísticas.</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- TAB 3: ANTIQUES ACHIEVEMENT TRACKER -->
        <section id="tab-antiques" class="tab-panel">
            <div class="achievement-hero" id="achievementHero">
                <div class="achievement-hero-top">
                    <div>
                        <span class="badge badge-antique">🏆 Logro oficial de Dark Carnival</span>
                        <h2>Colección de Antigüedades</h2>
                        <p class="muted-text">Marca cada antigüedad que ya hayas armado en el evento. Tu progreso se guarda automáticamente en este navegador (<code>localStorage</code>).</p>
                    </div>
                    <div class="achievement-score-box">
                        <strong id="achProgressCount">0 / 21</strong>
                        <span id="achProgressPct">0% completado</span>
                        <button type="button" class="btn btn-sm btn-ghost" id="btnResetAntiques">Reiniciar progreso</button>
                    </div>
                </div>
                <div class="progress-bar progress-bar-lg">
                    <div class="progress-fill" id="achProgressBar" style="width:0%"></div>
                </div>
            </div>

            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="antiqueTrackerSearch" placeholder="Buscar antigüedad o componente...">
                </div>
                <select id="antiqueTrackerHeroSelect" class="select-input" aria-label="Filtrar antigüedades por héroe">
                    <option value="">Todos los héroes</option>
                </select>
                <div class="filter-pills" id="antiqueTrackerPills" role="group" aria-label="Estado de progreso">
                    <button type="button" class="pill active" data-status="all">Todas (21)</button>
                    <button type="button" class="pill" data-status="pending">☐ Pendientes</button>
                    <button type="button" class="pill" data-status="done">✓ Conseguidas</button>
                </div>
                <div class="result-meta" id="antiqueTrackerCountLabel">0 antigüedades</div>
            </div>

            <div id="antiquesTrackerGrid" class="card-grid card-grid-wide"></div>
        </section>

        <!-- TAB 4: RELICS -->
        <section id="tab-relics" class="tab-panel">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="relicSearch" placeholder="Buscar reliquia, stat o héroe...">
                </div>
                <select id="relicHeroSelect" class="select-input" aria-label="Filtrar reliquias por héroe">
                    <option value="">Todos los héroes</option>
                </select>
                <div class="filter-pills" id="relicFilterPills">
                    <button type="button" class="pill active" data-filter="active">✓ Activas</button>
                    <button type="button" class="pill" data-filter="all">Todas</button>
                    <button type="button" class="pill" data-filter="hasAffixes">Con Modificadores</button>
                    <button type="button" class="pill" data-filter="activatable">Activables</button>
                    <button type="button" class="pill" data-filter="Melee">Solo Melee</button>
                    <button type="button" class="pill" data-filter="Ranged">Solo Ranged</button>
                    <button type="button" class="pill" data-filter="inactive">⊘ Inactivas</button>
                </div>
                <div class="result-meta" id="relicCountLabel">0 reliquias</div>
            </div>
            <div id="relicsGrid" class="card-grid"></div>
        </section>

        <!-- TAB 5: AFFIXES -->
        <section id="tab-affixes" class="tab-panel">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="affixSearch" placeholder="Buscar modificador, habilidad, reliquia o stat...">
                </div>
                <select id="affixHeroSelect" class="select-input" aria-label="Filtrar por héroe">
                    <option value="">Todos los héroes</option>
                </select>
                <div class="filter-pills" id="affixPoolPills">
                    <button type="button" class="pill active" data-pool="all">Todos</button>
                    <button type="button" class="pill" data-pool="Hero">Héroe</button>
                    <button type="button" class="pill" data-pool="Shard">Shard</button>
                    <button type="button" class="pill" data-pool="Scepter">Scepter</button>
                    <button type="button" class="pill" data-pool="Souvenir">Reliquia</button>
                    <button type="button" class="pill" data-pool="Item">Ítem / Soporte</button>
                    <button type="button" class="pill" data-pool="Eldritch">Eldritch</button>
                    <button type="button" class="pill" data-pool="EventNPC">Evento NPC</button>
                </div>
                <div class="result-meta" id="affixCountLabel">0 modificadores</div>
            </div>
            <div id="affixesGrid" class="card-grid card-grid-wide"></div>
        </section>

        <!-- TAB 6: DARK CARNIVAL HEROES -->
        <section id="tab-heroes" class="tab-panel">
            <div class="toolbar">
                <div class="search-box">
                    <input type="search" id="heroSearch" placeholder="Buscar héroe o habilidad personalizada...">
                </div>
                <div class="result-meta" id="heroCountLabel">0 héroes</div>
            </div>
            <div id="heroesGrid" class="card-grid"></div>
        </section>
    </main>

    <?= view('games/_partials/drawer') ?>

    <script>
        window.COMBINATRON_CONFIG = {
            gameSlug: 'dark-carnival',
            assetBaseUrl: <?= json_encode(rtrim(base_url(), '/') . '/', JSON_UNESCAPED_SLASHES) ?>,
            catalogUrl: <?= json_encode(site_url('api/games/dark-carnival/catalog'), JSON_UNESCAPED_SLASHES) ?>,
            refreshUrl: <?= json_encode(site_url('api/games/dark-carnival/refresh'), JSON_UNESCAPED_SLASHES) ?>,
            itemUrlBase: <?= json_encode(rtrim(site_url('api/games/dark-carnival/item'), '/') . '/', JSON_UNESCAPED_SLASHES) ?>,
        };
    </script>
    <script src="<?= esc(base_url('assets/js/core/combinatron-core.js')) ?>" defer></script>
    <script src="<?= esc(base_url('assets/js/games/dark-carnival.js')) ?>" defer></script>
</body>
</html>
