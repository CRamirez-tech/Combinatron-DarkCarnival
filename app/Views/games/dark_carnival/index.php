<!DOCTYPE html>
<html lang="es" data-bs-theme="dark">
<head>
    <?= view('games/_partials/head', ['title' => 'Combinatron — Dark Carnival']) ?>
</head>
<body data-game="dark_carnival">
    <?= view('games/_partials/topbar', ['gameMeta' => $gameMeta, 'allGames' => $allGames]) ?>

    <main class="container-xxl py-4">
        <!-- Dark Carnival KPI Strip -->
        <section class="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3 mb-4" aria-label="Resumen de Dark Carnival">
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-warning h-100 cb-card" data-jump-tab="combiner">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Recetas del Evento</div>
                        <div class="fs-3 fw-bold" id="kpiCraftables"><?= esc((string) ($summary['activeCraftables'] ?? $summary['craftableRecipes'] ?? 0)) ?></div>
                        <div class="small text-body-secondary" id="kpiCraftablesSub"><?= esc((string) ($summary['craftableRecipes'] ?? 0)) ?> totales · <?= esc((string) ($summary['inactiveCraftables'] ?? 0)) ?> inactivas</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-warning h-100 cb-card" data-jump-tab="antiques">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">🏆 Logro Antigüedades</div>
                        <div class="fs-3 fw-bold" id="kpiAntiques">0 / <?= esc((string) ($summary['achievementAntiques'] ?? 21)) ?></div>
                        <div class="progress my-1" style="height:6px;"><div class="progress-bar bg-warning" id="kpiAntiquesBar" style="width:0%"></div></div>
                        <div class="small text-body-secondary" id="kpiAntiquesSub"><?= esc((string) ($summary['activeAntiques'] ?? 0)) ?> activas · guardado local</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-primary h-100 cb-card" data-jump-tab="relics">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Reliquias Activas</div>
                        <div class="fs-3 fw-bold" id="kpiRelics"><?= esc((string) ($summary['activeRelics'] ?? $summary['totalRelics'] ?? 0)) ?></div>
                        <div class="small text-body-secondary"><?= esc((string) ($summary['affixPools']['Souvenir'] ?? 0)) ?> affixes de reliquia</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-success h-100 cb-card" data-jump-tab="affixes">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Modificadores</div>
                        <div class="fs-3 fw-bold" id="kpiAffixes"><?= esc((string) ($summary['totalAffixes'] ?? 0)) ?></div>
                        <div class="small text-body-secondary">7 pools (Héroe, Shard, Eldritch...)</div>
                    </div>
                </article>
            </div>
            <div class="col">
                <article class="card bg-body-tertiary border-top border-3 border-info h-100 cb-card" data-jump-tab="heroes">
                    <div class="card-body py-3">
                        <div class="small text-body-secondary">Héroes del Evento</div>
                        <div class="fs-3 fw-bold" id="kpiHeroes"><?= esc((string) ($summary['totalHeroes'] ?? 0)) ?></div>
                        <div class="small text-body-secondary"><?= esc((string) ($summary['tomes'] ?? 0)) ?> tomos de habilidad</div>
                    </div>
                </article>
            </div>
        </section>

        <!-- Dark Carnival Navigation Tabs -->
        <ul class="nav nav-tabs mb-3 flex-wrap" role="tablist" aria-label="Secciones de Dark Carnival">
            <li class="nav-item" role="presentation"><button type="button" class="nav-link active" role="tab" aria-selected="true" data-tab="items">⚔ Ítems</button></li>
            <li class="nav-item" role="presentation"><button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="combiner">❖ Combinador</button></li>
            <li class="nav-item" role="presentation"><button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="antiques">🏆 Antigüedades <span class="badge text-bg-warning ms-1" id="tabAntiquesCounter">0/21</span></button></li>
            <li class="nav-item" role="presentation"><button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="relics">✦ Reliquias</button></li>
            <li class="nav-item" role="presentation"><button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="affixes">✧ Modificadores</button></li>
            <li class="nav-item" role="presentation"><button type="button" class="nav-link" role="tab" aria-selected="false" data-tab="heroes">⚑ Héroes</button></li>
        </ul>

        <div id="statusBanner" class="alert alert-secondary d-flex align-items-center gap-2 py-2">
            <div class="spinner-border spinner-border-sm text-warning" role="status" aria-hidden="true"></div>
            <span>Cargando catálogo de Dark Carnival...</span>
        </div>

        <!-- TAB 1: DARK CARNIVAL ITEMS -->
        <section id="tab-items" class="tab-panel">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="itemSearch" class="form-control form-control-sm flex-grow-1" style="max-width:290px" placeholder="Buscar ítem, stat o componente...">
                    <select id="itemHeroSelect" class="form-select form-select-sm" style="max-width:200px" aria-label="Filtrar ítems por héroe">
                        <option value="">Todos los héroes</option>
                    </select>
                    <div class="btn-group btn-group-sm" id="itemEventPills" role="group">
                        <button type="button" class="btn btn-warning active" data-event="active">✓ Activos</button>
                        <button type="button" class="btn btn-outline-secondary" data-event="all">Todos</button>
                        <button type="button" class="btn btn-outline-secondary" data-event="exclusive">⚑ Exclusivos</button>
                        <button type="button" class="btn btn-outline-secondary" data-event="inactive">⊘ Inactivos</button>
                    </div>
                    <div class="btn-group btn-group-sm flex-wrap" id="itemCategoryPills" role="group">
                        <button type="button" class="btn btn-warning active" data-filter="all">Todas</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="craftable">Combinables</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="antique">Antigüedades</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="tome">Tomos</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="tool">Sockets</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="component">Componentes</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="scalable">Escalables</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="itemCountLabel">0 ítems</span>
                </div>
            </div>
            <div id="itemsGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>

        <!-- TAB 2: DARK CARNIVAL COMBINER (6 INVENTORY + 3 STASH + UNWAVERING CONDITION) -->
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
                            <div class="p-2 rounded bg-dark border border-secondary-subtle d-flex flex-column gap-2">
                                <div>
                                    <div class="d-flex justify-content-between small text-uppercase text-body-secondary mb-1" style="font-size:0.72rem;">
                                        <span>Inventario</span>
                                        <span class="fw-semibold" id="hudMainCount">0 / 6</span>
                                    </div>
                                    <div class="hud-grid-6" id="hudMainGrid" aria-label="Inventario principal de 6 espacios"></div>
                                </div>

                                <div>
                                    <div class="d-flex justify-content-between small text-uppercase text-body-secondary mb-1" style="font-size:0.72rem;">
                                        <span>Stash</span>
                                        <span class="fw-semibold" id="hudStashCount">0 / 3</span>
                                    </div>
                                    <div class="hud-grid-3" id="hudStashGrid" aria-label="Stash de 3 espacios"></div>
                                </div>

                                <div class="p-2 rounded border border-danger-subtle bg-danger bg-opacity-10 d-flex align-items-center justify-content-between gap-2" id="dcUnwaveringBar"></div>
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
                        <span class="badge text-bg-secondary fw-normal" id="combinerCountLabel">Todas las recetas activas</span>
                    </div>

                    <div class="card bg-body-tertiary mb-3">
                        <div class="card-body py-2 px-3 d-flex flex-column gap-2">
                            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                                <input type="search" id="combinerRecipeSearch" class="form-control form-control-sm flex-grow-1" style="max-width:360px" placeholder="Buscar receta o componente...">
                                <div class="btn-group btn-group-sm" id="combinerViewToggle" role="group">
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
                                    <span class="small text-uppercase text-body-secondary fw-semibold" style="font-size:0.72rem;">Evento</span>
                                    <div class="btn-group btn-group-sm" id="combinerActivePills" role="group">
                                        <button type="button" class="btn btn-warning active" data-active="active">✓ Activas</button>
                                        <button type="button" class="btn btn-outline-secondary" data-active="all">Todas</button>
                                        <button type="button" class="btn btn-outline-secondary" data-active="inactive">⊘ Inactivas</button>
                                    </div>
                                </div>

                                <div class="d-flex align-items-center gap-2 flex-wrap">
                                    <span class="small text-uppercase text-body-secondary fw-semibold" style="font-size:0.72rem;">Categoría</span>
                                    <div class="btn-group btn-group-sm flex-wrap" id="combinerAntiquePills" role="group">
                                        <button type="button" class="btn btn-warning active" data-antique="all">Todas</button>
                                        <button type="button" class="btn btn-outline-secondary" data-antique="antique">★ Antigüedades</button>
                                        <button type="button" class="btn btn-outline-secondary" data-antique="antique-missing">☐ Pendientes</button>
                                        <button type="button" class="btn btn-outline-secondary" data-antique="non-antique">Otras</button>
                                    </div>
                                </div>

                                <div class="d-flex align-items-center gap-2">
                                    <span class="small text-uppercase text-body-secondary fw-semibold" style="font-size:0.72rem;">Héroe</span>
                                    <select id="combinerHeroSelect" class="form-select form-select-sm" style="max-width:190px" aria-label="Filtrar combinaciones por héroe">
                                        <option value="">Todos los héroes</option>
                                    </select>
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
                                <span><span class="badge text-bg-warning">★</span> Antigüedad</span>
                                <span><span class="badge text-bg-info">❖</span> Combinable</span>
                                <span><span class="badge text-bg-success">✓</span> En tu inventario</span>
                                <span><span class="badge text-bg-secondary">•</span> Componente base</span>
                                <span class="ms-auto">Clic en un nodo para centrar o en <strong>ℹ</strong> para ver ficha.</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <!-- TAB 3: ANTIQUES ACHIEVEMENT TRACKER -->
        <section id="tab-antiques" class="tab-panel d-none">
            <div class="card bg-body-tertiary border-warning-subtle mb-3" id="achievementHero">
                <div class="card-body">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-2">
                        <div>
                            <span class="badge text-bg-warning mb-1">🏆 Logro oficial de Dark Carnival</span>
                            <h2 class="h4 mb-1 fw-bold">Colección de Antigüedades</h2>
                            <p class="small text-body-secondary mb-0">Marca cada antigüedad que ya hayas armado en el evento. Tu progreso se guarda automáticamente en <code>localStorage</code>.</p>
                        </div>
                        <div class="text-md-end">
                            <div class="fs-3 fw-bold text-warning" id="achProgressCount">0 / 21</div>
                            <div class="small text-body-secondary mb-2" id="achProgressPct">0% completado</div>
                            <button type="button" class="btn btn-sm btn-outline-danger" id="btnResetAntiques">Reiniciar progreso</button>
                        </div>
                    </div>
                    <div class="progress" style="height:10px;"><div class="progress-bar bg-warning" id="achProgressBar" style="width:0%"></div></div>
                </div>
            </div>

            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="antiqueTrackerSearch" class="form-control form-control-sm flex-grow-1" style="max-width:300px" placeholder="Buscar antigüedad o componente...">
                    <select id="antiqueTrackerHeroSelect" class="form-select form-select-sm" style="max-width:200px" aria-label="Filtrar antigüedades por héroe">
                        <option value="">Todos los héroes</option>
                    </select>
                    <div class="btn-group btn-group-sm" id="antiqueTrackerPills" role="group">
                        <button type="button" class="btn btn-warning active" data-status="all">Todas (21)</button>
                        <button type="button" class="btn btn-outline-secondary" data-status="pending">☐ Pendientes</button>
                        <button type="button" class="btn btn-outline-secondary" data-status="done">✓ Conseguidas</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="antiqueTrackerCountLabel">0 antigüedades</span>
                </div>
            </div>
            <div id="antiquesTrackerGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>

        <!-- TAB 4: RELICS -->
        <section id="tab-relics" class="tab-panel d-none">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="relicSearch" class="form-control form-control-sm flex-grow-1" style="max-width:280px" placeholder="Buscar reliquia, stat o héroe...">
                    <select id="relicHeroSelect" class="form-select form-select-sm" style="max-width:200px" aria-label="Filtrar reliquias por héroe">
                        <option value="">Todos los héroes</option>
                    </select>
                    <div class="btn-group btn-group-sm flex-wrap" id="relicFilterPills" role="group">
                        <button type="button" class="btn btn-warning active" data-filter="active">✓ Activas</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="all">Todas</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="hasAffixes">Con Affixes</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="activatable">Activables</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="Melee">Melee</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="Ranged">Ranged</button>
                        <button type="button" class="btn btn-outline-secondary" data-filter="inactive">⊘ Inactivas</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="relicCountLabel">0 reliquias</span>
                </div>
            </div>
            <div id="relicsGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>

        <!-- TAB 5: AFFIXES -->
        <section id="tab-affixes" class="tab-panel d-none">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="affixSearch" class="form-control form-control-sm flex-grow-1" style="max-width:280px" placeholder="Buscar modificador, habilidad, reliquia o stat...">
                    <select id="affixHeroSelect" class="form-select form-select-sm" style="max-width:210px" aria-label="Filtrar por héroe">
                        <option value="">Todos los héroes</option>
                    </select>
                    <div class="btn-group btn-group-sm flex-wrap" id="affixPoolPills" role="group">
                        <button type="button" class="btn btn-warning active" data-pool="all">Todos</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="Hero">Héroe</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="Shard">Shard</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="Scepter">Scepter</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="Souvenir">Reliquia</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="Item">Ítem</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="Eldritch">Eldritch</button>
                        <button type="button" class="btn btn-outline-secondary" data-pool="EventNPC">Evento NPC</button>
                    </div>
                    <span class="ms-auto small text-body-secondary" id="affixCountLabel">0 modificadores</span>
                </div>
            </div>
            <div id="affixesGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
        </section>

        <!-- TAB 6: DARK CARNIVAL HEROES -->
        <section id="tab-heroes" class="tab-panel d-none">
            <div class="card bg-body-tertiary mb-3">
                <div class="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-2">
                    <input type="search" id="heroSearch" class="form-control form-control-sm flex-grow-1" style="max-width:340px" placeholder="Buscar héroe o habilidad personalizada...">
                    <span class="ms-auto small text-body-secondary" id="heroCountLabel">0 héroes</span>
                </div>
            </div>
            <div id="heroesGrid" class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3"></div>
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
    <script src="<?= esc(asset_v('assets/js/core/combinatron-core.js')) ?>" defer></script>
    <script src="<?= esc(asset_v('assets/js/games/dark-carnival.js')) ?>" defer></script>
</body>
</html>
