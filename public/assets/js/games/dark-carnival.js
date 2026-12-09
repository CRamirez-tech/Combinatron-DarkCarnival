/**
 * Dark Carnival Event Frontend Module (Bootstrap 5.3) — /games/dark-carnival
 */
(() => {
    'use strict';

    const C = window.CombinatronCore;
    const { esc, fmtNum, iconUrl, renderIcon, renderPriceStack, renderDescriptionHtml, setBtnGroupActive, setBtnGroupValue } = C;

    const UNWAVERING_ID = 'item_dark_carnival_unwavering_condition';
    const STORAGE_KEY_ANTIQUES = 'combinatron_crafted_antiques_v1';

    const CATEGORY_LABELS = { craftable: 'Combinable', antique: 'Antigüedad', tome: 'Tomo', tool: 'Socket', consumable: 'Consumible', utility: 'Utilidad', component: 'Componente' };
    const POOL_LABELS = { Hero: 'Héroe', Shard: 'Shard', Scepter: 'Scepter', Souvenir: 'Reliquia', Item: 'Ítem', Eldritch: 'Eldritch', EventNPC: 'Evento NPC' };
    const POOL_BADGES = { Hero: 'text-bg-info', Shard: 'text-bg-primary', Scepter: 'text-bg-warning', Souvenir: 'text-bg-primary', Item: 'text-bg-warning', Eldritch: 'text-bg-success', EventNPC: 'text-bg-danger' };

    function loadCraftedAntiques() {
        try {
            const arr = JSON.parse(window.localStorage.getItem(STORAGE_KEY_ANTIQUES) || '[]');
            return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
        } catch { return new Set(); }
    }

    function saveCraftedAntiques(set) {
        try { window.localStorage.setItem(STORAGE_KEY_ANTIQUES, JSON.stringify([...set])); } catch {}
    }

    const hud = C.createHudInventory({ mainSize: 6, stashSize: 3, specialItemId: UNWAVERING_ID });

    const state = {
        catalog: null,
        itemsById: new Map(),
        relicsById: new Map(),
        affixesById: new Map(),
        heroesById: new Map(),
        craftedAntiques: loadCraftedAntiques(),
        antiqueTrackerStatus: 'all',
        antiqueTrackerHero: '',
        antiqueTrackerQuery: '',
        itemQuery: '',
        itemFilter: 'all',
        itemEventFilter: 'active',
        itemHero: '',
        componentQuery: '',
        recipeQuery: '',
        matchFilter: 'all',
        activeFilter: 'active',
        antiqueFilter: 'all',
        combinerHero: '',
        viewMode: 'cards',
        treeFocusId: null,
        treePathIdx: 0,
        treeZoom: 1,
        relicFilter: 'active',
        relicHero: '',
        relicQuery: '',
        affixPool: 'all',
        affixHero: '',
        affixQuery: '',
        affixLimit: 120,
        heroQuery: '',
        simStatTier: 0,
        simActiveTier: 0,
        simRecipePathIdx: 0,
        simRelicAffixTiers: {},
    };

    const el = {
        generatedAtLabel: document.getElementById('generatedAtLabel'),
        btnRefresh: document.getElementById('btnRefresh'),
        statusBanner: document.getElementById('statusBanner'),

        kpiCraftables: document.getElementById('kpiCraftables'),
        kpiCraftablesSub: document.getElementById('kpiCraftablesSub'),
        kpiAntiques: document.getElementById('kpiAntiques'),
        kpiAntiquesBar: document.getElementById('kpiAntiquesBar'),
        kpiAntiquesSub: document.getElementById('kpiAntiquesSub'),
        tabAntiquesCounter: document.getElementById('tabAntiquesCounter'),
        kpiRelics: document.getElementById('kpiRelics'),
        kpiAffixes: document.getElementById('kpiAffixes'),
        kpiHeroes: document.getElementById('kpiHeroes'),

        itemSearch: document.getElementById('itemSearch'),
        itemHeroSelect: document.getElementById('itemHeroSelect'),
        itemEventPills: document.getElementById('itemEventPills'),
        itemCategoryPills: document.getElementById('itemCategoryPills'),
        itemCountLabel: document.getElementById('itemCountLabel'),
        itemsGrid: document.getElementById('itemsGrid'),

        hudMainGrid: document.getElementById('hudMainGrid'),
        hudStashGrid: document.getElementById('hudStashGrid'),
        hudMainCount: document.getElementById('hudMainCount'),
        hudStashCount: document.getElementById('hudStashCount'),
        dcUnwaveringBar: document.getElementById('dcUnwaveringBar'),
        combinerFeedback: document.getElementById('combinerFeedback'),
        btnUndoCombine: document.getElementById('btnUndoCombine'),
        btnClearComponents: document.getElementById('btnClearComponents'),
        componentSearch: document.getElementById('componentSearch'),
        componentPicker: document.getElementById('componentPicker'),

        combinerCountLabel: document.getElementById('combinerCountLabel'),
        combinerRecipeSearch: document.getElementById('combinerRecipeSearch'),
        combinerMatchPills: document.getElementById('combinerMatchPills'),
        combinerActivePills: document.getElementById('combinerActivePills'),
        combinerAntiquePills: document.getElementById('combinerAntiquePills'),
        combinerHeroSelect: document.getElementById('combinerHeroSelect'),
        combinerViewToggle: document.getElementById('combinerViewToggle'),
        combinerGrid: document.getElementById('combinerGrid'),
        combinerTreeStage: document.getElementById('combinerTreeStage'),
        treeRootSelect: document.getElementById('treeRootSelect'),
        treePathBar: document.getElementById('treePathBar'),
        treeCanvas: document.getElementById('treeCanvas'),
        btnTreeZoomOut: document.getElementById('btnTreeZoomOut'),
        btnTreeZoomReset: document.getElementById('btnTreeZoomReset'),
        btnTreeZoomIn: document.getElementById('btnTreeZoomIn'),
        btnTreeOpenDrawer: document.getElementById('btnTreeOpenDrawer'),

        achievementHero: document.getElementById('achievementHero'),
        achProgressCount: document.getElementById('achProgressCount'),
        achProgressPct: document.getElementById('achProgressPct'),
        achProgressBar: document.getElementById('achProgressBar'),
        btnResetAntiques: document.getElementById('btnResetAntiques'),
        antiqueTrackerSearch: document.getElementById('antiqueTrackerSearch'),
        antiqueTrackerHeroSelect: document.getElementById('antiqueTrackerHeroSelect'),
        antiqueTrackerPills: document.getElementById('antiqueTrackerPills'),
        antiqueTrackerCountLabel: document.getElementById('antiqueTrackerCountLabel'),
        antiquesTrackerGrid: document.getElementById('antiquesTrackerGrid'),

        relicSearch: document.getElementById('relicSearch'),
        relicHeroSelect: document.getElementById('relicHeroSelect'),
        relicFilterPills: document.getElementById('relicFilterPills'),
        relicCountLabel: document.getElementById('relicCountLabel'),
        relicsGrid: document.getElementById('relicsGrid'),

        affixSearch: document.getElementById('affixSearch'),
        affixHeroSelect: document.getElementById('affixHeroSelect'),
        affixPoolPills: document.getElementById('affixPoolPills'),
        affixCountLabel: document.getElementById('affixCountLabel'),
        affixesGrid: document.getElementById('affixesGrid'),

        heroSearch: document.getElementById('heroSearch'),
        heroCountLabel: document.getElementById('heroCountLabel'),
        heroesGrid: document.getElementById('heroesGrid'),
    };

    const status = C.createStatusController(el.statusBanner);
    const drawer = C.createDrawerController((cur, ctx) => {
        if (cur.type === 'item') renderItemDrawer(cur.id, ctx);
        else if (cur.type === 'relic') renderRelicDrawer(cur.id, ctx);
        else if (cur.type === 'hero') renderHeroDrawer(cur.id, ctx);
    });

    const totalHeroesCount = () => (state.catalog ? (state.catalog.heroes || []).length : 29);
    const getAchievementAntiqueIds = () => {
        if (!state.catalog) return [];
        const list = state.catalog.achievements?.discoverAllAntiques || [];
        return list.length > 0 ? list : (state.catalog.items || []).filter((it) => it.isAntique && it.activeInEvent).map((it) => it.id);
    };
    const isAntiqueCrafted = (id) => state.craftedAntiques.has(id);

    function toggleAntiqueCrafted(id, checked) {
        if (checked) state.craftedAntiques.add(id); else state.craftedAntiques.delete(id);
        saveCraftedAntiques(state.craftedAntiques);
        updateAntiqueProgressUI();
        renderItems();
        renderCombiner();
        renderAntiquesTracker();
        if (drawer.getCurrent()?.type === 'item' && drawer.getCurrent()?.id === id) drawer.rerender();
    }

    function updateAntiqueProgressUI() {
        const achIds = getAchievementAntiqueIds();
        const total = achIds.length;
        const done = achIds.filter((id) => state.craftedAntiques.has(id)).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        el.kpiAntiques.textContent = `${done} / ${total}`;
        el.kpiAntiquesBar.style.width = `${pct}%`;
        el.kpiAntiquesSub.textContent = done === total && total > 0 ? '🏆 ¡Logro completado!' : `Faltan ${total - done} · guardado local`;
        el.tabAntiquesCounter.textContent = `${done}/${total}`;
        el.achProgressCount.textContent = `${done} / ${total}`;
        el.achProgressPct.textContent = done === total && total > 0 ? '🏆 ¡100% completado!' : `${pct}% completado · faltan ${total - done}`;
        el.achProgressBar.style.width = `${pct}%`;
        el.achProgressBar.classList.toggle('bg-success', total > 0 && done === total);
        el.achProgressBar.classList.toggle('bg-warning', !(total > 0 && done === total));
    }

    function renderAntiqueCheckbox(item, compact = false) {
        if (!item || !item.isAntique) return '';
        const checked = isAntiqueCrafted(item.id);
        const text = compact ? (checked ? 'Conseguida' : 'Marcar') : (checked ? 'Conseguida ✓' : 'Marcar conseguida');
        return `<label class="btn btn-sm ${checked ? 'btn-success' : 'btn-outline-warning'} d-inline-flex align-items-center gap-1" data-stop-card="1"><input class="form-check-input m-0" type="checkbox" data-toggle-antique="${esc(item.id)}" ${checked ? 'checked' : ''}><span>${text}</span></label>`;
    }

    function renderAvailabilityBadges(entity) {
        const total = totalHeroesCount();
        if (entity.activeInEvent === false) return '<span class="badge text-bg-secondary">⊘ Inactivo</span>';
        if (entity.heroAvailability === 'exclusive') return `<span class="badge text-bg-info">⚑ ${(entity.availableHeroes || []).length}/${total} héroes</span>`;
        return '';
    }

    function renderAvailabilitySection(entity, isRelic = false) {
        const total = totalHeroesCount();
        const active = entity.activeInEvent !== false;
        const statusBadge = active ? '<span class="badge text-bg-success">✓ Activo en Dark Carnival</span>' : '<span class="badge text-bg-secondary">⊘ Inactivo en el evento</span>';
        const extra = entity.inLimitedTimeOffer ? ' <span class="badge text-bg-warning">★ Oferta por tiempo limitado</span>' : '';

        let heroInfo = '';
        if (!active) heroInfo = '<p class="small text-body-secondary mb-0 mt-2">No figura en los pools activos del evento actual.</p>';
        else if (entity.heroAvailability === 'all') heroInfo = `<p class="small text-body-secondary mb-0 mt-2">Disponible para los <strong>${total} héroes</strong> del evento.</p>`;
        else {
            const chips = (list) => list.map((hId) => {
                const h = state.heroesById.get(hId);
                const hName = h ? h.name : hId;
                const hImg = h?.icon ? `<img class="hero-chip-icon" src="${esc(iconUrl(h.icon))}" alt="${esc(hName)}">` : '';
                return `<button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" data-open-hero="${esc(hId)}">${hImg}<span>${esc(hName)}</span></button>`;
            }).join('');
            if (isRelic) {
                const prim = entity.primaryHeroes || [];
                const flex = (entity.flexHeroes || []).filter((id) => !prim.includes(id));
                heroInfo = `<div class="small text-body-secondary mt-2 mb-1">Exclusiva para <strong>${(entity.availableHeroes || []).length}/${total} héroes</strong>:</div>` +
                    (prim.length ? `<div class="small text-body-secondary mb-1">Principal (${prim.length}):</div><div class="d-flex flex-wrap gap-1 mb-2">${chips(prim)}</div>` : '') +
                    (flex.length ? `<div class="small text-body-secondary mb-1">Flexible (${flex.length}):</div><div class="d-flex flex-wrap gap-1">${chips(flex)}</div>` : '');
            } else {
                const list = entity.availableHeroes || [];
                heroInfo = `<div class="small text-body-secondary mt-2 mb-1">Exclusiva para <strong>${list.length}/${total} héroes</strong>:</div><div class="d-flex flex-wrap gap-1">${chips(list)}</div>`;
            }
        }
        return `<section><h3 class="h6 fw-bold mb-2">Disponibilidad en el Evento</h3><div class="p-3 rounded bg-dark border border-secondary-subtle"><div>${statusBadge}${extra}</div>${heroInfo}</div></section>`;
    }

    async function loadCatalog(forceRefresh = false) {
        status.show(forceRefresh ? 'Re-analizando archivos de Dark Carnival...' : 'Cargando catálogo de Dark Carnival...');
        try {
            const data = await C.fetchCatalog(forceRefresh);
            hydrate(data);
            status.hide();
        } catch (err) {
            console.error(err);
            status.show(`No se pudo cargar Dark Carnival: ${err.message}`, true);
        }
    }

    function hydrate(data) {
        state.catalog = data;
        state.itemsById = new Map((data.items || []).map((it) => [it.id, it]));
        state.relicsById = new Map((data.relics || []).map((r) => [r.id, r]));
        state.affixesById = new Map((data.affixes || []).map((a) => [a.id, a]));
        state.heroesById = new Map((data.heroes || []).map((h) => [h.shortId, h]));

        const s = data.summary || {};
        el.kpiCraftables.textContent = s.activeCraftables ?? s.craftableRecipes ?? 0;
        el.kpiCraftablesSub.textContent = `${s.craftableRecipes ?? 0} totales · ${s.inactiveCraftables ?? 0} inactivas`;
        el.kpiRelics.textContent = s.activeRelics ?? s.totalRelics ?? 0;
        el.kpiAffixes.textContent = s.totalAffixes ?? 0;
        el.kpiHeroes.textContent = s.totalHeroes ?? 0;

        if (data.generatedAt) {
            const dt = new Date(data.generatedAt);
            el.generatedAtLabel.innerHTML = `Fuente: <code>/extraido</code> · ${esc(Number.isNaN(dt.getTime()) ? data.generatedAt : dt.toLocaleString())}`;
        }

        const hc = (data.heroes || []).length;
        const affixOpts = [`<option value="">Todos los héroes (${hc})</option>`];
        const genericOpts = [`<option value="">Todos los héroes (${hc})</option>`];
        for (const h of (data.heroes || [])) {
            affixOpts.push(`<option value="${esc(h.shortId)}">${esc(h.name)} (${h.affixCounts.total})</option>`);
            genericOpts.push(`<option value="${esc(h.shortId)}">${esc(h.name)}</option>`);
        }
        el.affixHeroSelect.innerHTML = affixOpts.join('');
        el.itemHeroSelect.innerHTML = genericOpts.join('');
        el.combinerHeroSelect.innerHTML = genericOpts.join('');
        el.relicHeroSelect.innerHTML = genericOpts.join('');
        el.antiqueTrackerHeroSelect.innerHTML = genericOpts.join('');

        updateAntiqueProgressUI();
        renderItems();
        renderCombiner();
        renderAntiquesTracker();
        renderRelics();
        renderAffixes();
        renderHeroes();
    }

    function renderItems() {
        if (!state.catalog) return;
        const q = state.itemQuery.trim().toLowerCase();
        const filtered = (state.catalog.items || []).filter((item) => {
            if (state.itemEventFilter === 'active' && !item.activeInEvent) return false;
            if (state.itemEventFilter === 'inactive' && item.activeInEvent) return false;
            if (state.itemEventFilter === 'exclusive' && item.heroAvailability !== 'exclusive') return false;
            if (state.itemHero !== '' && !(item.availableHeroes || []).includes(state.itemHero)) return false;
            if (state.itemFilter === 'craftable' && (!item.recipe || item.recipe.obsolete)) return false;
            if (state.itemFilter === 'antique' && !item.isAntique) return false;
            if (state.itemFilter === 'tome' && !item.isTome) return false;
            if (state.itemFilter === 'tool' && !['tool', 'consumable', 'utility'].includes(item.category)) return false;
            if (state.itemFilter === 'component' && item.category !== 'component') return false;
            if (state.itemFilter === 'scalable' && !item.hasScaling) return false;
            if (q !== '') {
                if (`${item.name} ${item.id} ${item.notes || ''}`.toLowerCase().includes(q)) return true;
                if ((item.stats || []).some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                if ((item.levelsOverride || []).some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                if (item.recipe && item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(q)))) return true;
                return false;
            }
            return true;
        });

        el.itemCountLabel.textContent = `${filtered.length} ítem${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) {
            el.itemsGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron ítems con esos criterios.</div></div>';
            return;
        }

        el.itemsGrid.innerHTML = filtered.map((item) => {
            const badges = [];
            if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge text-bg-warning">❖ Combinable</span>');
            if (item.isAntique) badges.push('<span class="badge text-bg-warning">★ Antigüedad</span>');
            if (item.isTome) badges.push('<span class="badge text-bg-info">📖 Tomo</span>');
            if (item.id === UNWAVERING_ID) badges.push('<span class="badge text-bg-danger">◈ Especial Inventario</span>');
            if (!item.isAntique && !item.isTome && !(item.recipe && !item.recipe.obsolete)) badges.push(`<span class="badge text-bg-secondary">${esc(CATEGORY_LABELS[item.category] || item.category)}</span>`);
            if (item.hasScaling) badges.push('<span class="badge text-bg-success">⚡ Escalable</span>');
            if ((item.usedIn || []).length > 0) badges.push(`<span class="badge text-bg-dark border border-secondary-subtle">Usado en ${item.usedIn.length}</span>`);
            const ab = renderAvailabilityBadges(item);
            if (ab) badges.push(ab);

            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const chips = item.recipe.paths[0].map((c) => `<span class="badge text-bg-dark border border-secondary-subtle d-inline-flex align-items-center gap-1 fw-normal">${renderIcon(state.itemsById.get(c.id)?.icon, c.name, 'sm')}${esc(c.name)}</span>`).join('<span class="text-body-secondary small">+</span>');
                const rec = item.recipe.cost > 0 ? `<span class="text-body-secondary small">+</span><span class="badge text-bg-dark border border-warning-subtle text-warning fw-normal">Receta (${item.recipe.cost}g)</span>` : '';
                recipeHtml = `<div class="p-2 rounded bg-dark border border-secondary-subtle"><div class="small text-body-secondary mb-1" style="font-size:0.72rem;">Combinación</div><div class="d-flex flex-wrap align-items-center gap-1">${chips}${rec}</div></div>`;
            }

            const statsHtml = (item.stats || []).length > 0
                ? `<div class="d-flex flex-column gap-1 small">${item.stats.slice(0, 4).map((st) => `<div class="d-flex justify-content-between gap-2"><span class="text-body-secondary">${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('')}</div>`
                : '';

            const crafted = item.isAntique && isAntiqueCrafted(item.id);
            const footer = item.isAntique ? `<div class="d-flex align-items-center justify-content-between pt-2 mt-auto border-top">${renderAntiqueCheckbox(item, false)}${item.inAntiqueAchievement ? '<span class="badge text-bg-warning">🏆 Logro</span>' : ''}</div>` : '';

            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card ${item.activeInEvent === false ? 'is-inactive' : ''} ${crafted ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2">
                                <div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(item.icon, item.name, 'item')}<div class="min-w-0"><h3 class="h6 mb-0 fw-semibold text-truncate">${esc(item.name)}</h3><div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(item.id)}</div></div></div>
                                ${renderPriceStack(item)}
                            </div>
                            <div class="d-flex flex-wrap gap-1">${badges.join('')}</div>
                            ${recipeHtml}
                            ${statsHtml}
                            ${footer}
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function renderHud() {
        hud.renderSlots(state.itemsById, el.hudMainGrid, el.hudStashGrid, el.hudMainCount, el.hudStashCount, el.btnUndoCombine);
        const unw = state.itemsById.get(UNWAVERING_ID);
        const mIdx = hud.state.main.indexOf(UNWAVERING_ID);
        const sIdx = hud.state.stash.indexOf(UNWAVERING_ID);
        const eq = mIdx !== -1 || sIdx !== -1;
        const sub = mIdx !== -1 ? `Ocupando Inventario #${mIdx + 1}` : (sIdx !== -1 ? `En Stash #${sIdx + 1}` : 'Ocupa 1 espacio (Vida máx. 1800, +40% Res. Mág.)');

        el.dcUnwaveringBar.innerHTML = `
            <div class="d-flex align-items-center gap-2 min-w-0">
                ${renderIcon(unw?.icon, 'Unwavering Condition', 'sm')}
                <div class="min-w-0">
                    <div class="small fw-semibold text-danger-emphasis text-truncate">Unwavering Condition</div>
                    <div class="text-body-secondary text-truncate" style="font-size:0.7rem;">${esc(sub)}</div>
                </div>
            </div>
            <div class="d-flex align-items-center gap-1 flex-shrink-0">
                <button type="button" class="btn btn-sm ${eq ? 'btn-danger' : 'btn-outline-danger'}" id="btnToggleUnwavering">${eq ? '✓ Quitar' : '+ Equipar'}</button>
                <button type="button" class="btn btn-sm btn-outline-secondary" data-open-item="${UNWAVERING_ID}" title="Ver ficha">ℹ</button>
            </div>`;
    }

    function toggleUnwavering() {
        const mIdx = hud.state.main.indexOf(UNWAVERING_ID);
        if (mIdx !== -1) { hud.clearSlot('main', mIdx); hud.showFeedback(el.combinerFeedback, 'Unwavering Condition retirado.', 'info'); renderCombiner(); return; }
        const sIdx = hud.state.stash.indexOf(UNWAVERING_ID);
        if (sIdx !== -1) { hud.clearSlot('stash', sIdx); hud.showFeedback(el.combinerFeedback, 'Unwavering Condition retirado.', 'info'); renderCombiner(); return; }
        const res = hud.addItem(UNWAVERING_ID, true);
        hud.showFeedback(el.combinerFeedback, res.ok ? '◈ Unwavering Condition equipado (ocupa 1 slot del inventario).' : 'Tus 6 espacios de inventario están llenos.', res.ok ? 'ok' : 'warn');
        renderCombiner();
    }

    function renderCombiner() {
        if (!state.catalog) return;
        renderHud();

        const cq = state.componentQuery.trim().toLowerCase();
        const comps = (state.catalog.recipeComponents || []).filter((c) => !cq || `${c.name} ${c.id}`.toLowerCase().includes(cq));
        el.componentPicker.innerHTML = comps.map((c) => `
            <button type="button" class="list-group-item list-group-item-action d-flex align-items-center justify-content-between py-2 px-2 small" data-add-owned="${esc(c.id)}">
                <span class="d-flex align-items-center gap-2 text-truncate">${renderIcon(c.icon, c.name, 'sm')}<span class="text-truncate">+ ${esc(c.name)}</span></span>
                <span class="badge text-bg-dark border border-secondary-subtle fw-normal">${c.usedInCount}</span>
            </button>`
        ).join('') || '<div class="small text-body-secondary p-2">No hay componentes que coincidan.</div>';

        const ownedList = hud.getOwnedList();
        const ownedCounts = hud.getOwnedCounts();
        const rq = state.recipeQuery.trim().toLowerCase();
        const results = [];

        for (const item of (state.catalog.items || [])) {
            if (!item.recipe || item.recipe.obsolete) continue;
            if (state.activeFilter === 'active' && !item.activeInEvent) continue;
            if (state.activeFilter === 'inactive' && item.activeInEvent) continue;
            if (state.antiqueFilter === 'antique' && !item.isAntique) continue;
            if (state.antiqueFilter === 'antique-missing' && (!item.inAntiqueAchievement || isAntiqueCrafted(item.id))) continue;
            if (state.antiqueFilter === 'non-antique' && item.isAntique) continue;
            if (state.combinerHero !== '' && !(item.availableHeroes || []).includes(state.combinerHero)) continue;
            if (rq !== '') {
                const inName = `${item.name} ${item.id}`.toLowerCase().includes(rq);
                const inParts = item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(rq)));
                if (!inName && !inParts) continue;
            }
            const best = C.evaluateRecipePath(item, ownedCounts);
            if (!best) continue;
            if (state.matchFilter === 'ready' && !best.complete) continue;
            if (state.matchFilter === 'partial' && best.matched.length === 0) continue;
            if (ownedList.length > 0 && state.matchFilter === 'all' && rq === '' && best.matched.length === 0) continue;
            results.push({ item, best });
        }

        results.sort((a, b) => {
            if (a.best.complete !== b.best.complete) return a.best.complete ? -1 : 1;
            if (a.best.progress !== b.best.progress) return b.best.progress - a.best.progress;
            if (a.best.matched.length !== b.best.matched.length) return b.best.matched.length - a.best.matched.length;
            return a.item.name.localeCompare(b.item.name);
        });

        const readyCount = results.filter((r) => r.best.complete).length;
        el.combinerCountLabel.textContent = ownedList.length === 0 ? `${results.length} receta${results.length === 1 ? '' : 's'}` : `${readyCount} lista${readyCount === 1 ? '' : 's'} · ${results.length} coincidencia${results.length === 1 ? '' : 's'}`;

        const isTree = state.viewMode === 'tree';
        el.combinerGrid.classList.toggle('d-none', isTree);
        el.combinerTreeStage.classList.toggle('d-none', !isTree);
        if (isTree) { renderTree(results, ownedCounts); return; }

        if (results.length === 0) {
            el.combinerGrid.innerHTML = `<div class="col-12"><div class="alert alert-secondary text-center">${ownedList.length > 0 ? 'Ninguna receta del evento usa los ítems actuales de tu inventario con estos filtros.' : 'Ninguna receta coincide con los filtros.'}</div></div>`;
            return;
        }

        el.combinerGrid.innerHTML = results.map(({ item, best }) => {
            const pct = Math.round(best.progress * 100);
            const temp = { ...ownedCounts };
            const chips = best.path.map((req) => {
                let has = false;
                if ((temp[req.id] || 0) > 0) { temp[req.id]--; has = true; }
                const cls = ownedList.length === 0 ? 'text-bg-dark border-secondary-subtle' : (has ? 'text-bg-success' : 'text-bg-dark border-secondary-subtle opacity-75');
                const mark = ownedList.length === 0 ? '' : (has ? '✓ ' : '○ ');
                return `<span class="badge border ${cls} d-inline-flex align-items-center gap-1 fw-normal">${renderIcon(state.itemsById.get(req.id)?.icon, req.name, 'sm')}${mark}${esc(req.name)}</span>`;
            }).join('<span class="text-body-secondary small">+</span>');

            const recChip = item.recipe.cost > 0 ? `<span class="text-body-secondary small">+</span><span class="badge text-bg-dark border border-warning-subtle text-warning fw-normal">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>` : '';
            const statusBadge = best.complete ? '<span class="badge text-bg-success">✓ ¡Lista para combinar!</span>' : (ownedList.length > 0 && best.matched.length > 0 ? `<span class="badge text-bg-warning">${best.matched.length}/${best.total} piezas (${pct}%)</span>` : `<span class="badge text-bg-secondary">${best.total} piezas</span>`);
            const depth = C.getRecipeDepth(item.id, state.itemsById);
            const crafted = item.isAntique && isAntiqueCrafted(item.id);
            const combineCls = best.complete ? 'btn btn-sm btn-success fw-semibold' : 'btn btn-sm btn-outline-warning';
            const combineLbl = best.complete ? '⚡ Combinar' : (best.matched.length > 0 ? '⚒ Armar (reemplazar)' : '+ Equipar');

            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card ${best.complete ? 'is-ready' : ''} ${item.activeInEvent === false ? 'is-inactive' : ''} ${crafted ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2">
                                <div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(item.icon, item.name, 'item')}<div class="min-w-0"><h3 class="h6 mb-0 fw-semibold text-truncate">${esc(item.name)}</h3><div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(item.id)}</div></div></div>
                                ${renderPriceStack(item)}
                            </div>
                            <div class="d-flex flex-wrap gap-1">${statusBadge}${item.isAntique ? '<span class="badge text-bg-warning">★ Antigüedad</span>' : ''}${renderAvailabilityBadges(item)}${depth >= 3 ? `<span class="badge text-bg-primary">${depth} gen.</span>` : ''}</div>
                            ${ownedList.length > 0 && best.matched.length > 0 ? `<div class="progress" style="height:5px;"><div class="progress-bar ${best.complete ? 'bg-success' : 'bg-warning'}" style="width:${pct}%"></div></div>` : ''}
                            <div class="d-flex flex-wrap align-items-center gap-1">${chips}${recChip}</div>
                            <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap pt-2 mt-auto border-top">
                                <div class="d-flex align-items-center gap-1 flex-wrap">
                                    <button type="button" class="${combineCls}" data-combine-item="${esc(item.id)}" data-combine-path="${best.pathIdx}" data-stop-card="1">${combineLbl}</button>
                                    ${item.isAntique ? renderAntiqueCheckbox(item, true) : ''}
                                </div>
                                <button type="button" class="btn btn-sm btn-outline-secondary" data-open-tree="${esc(item.id)}" data-stop-card="1">🌳 Árbol</button>
                            </div>
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function openInTree(itemId) {
        if (!state.itemsById.has(itemId)) return;
        drawer.close();
        C.setActiveTab('combiner');
        state.viewMode = 'tree';
        state.treeFocusId = itemId;
        state.treePathIdx = 0;

        const target = state.itemsById.get(itemId);
        if ((state.activeFilter === 'active' && !target.activeInEvent) || (state.activeFilter === 'inactive' && target.activeInEvent)) { state.activeFilter = 'all'; setBtnGroupValue(el.combinerActivePills, 'active', 'all'); }
        if ((state.antiqueFilter === 'antique' && !target.isAntique) || (state.antiqueFilter === 'non-antique' && target.isAntique)) { state.antiqueFilter = 'all'; setBtnGroupValue(el.combinerAntiquePills, 'antique', 'all'); }
        if (state.combinerHero !== '' && !(target.availableHeroes || []).includes(state.combinerHero)) { state.combinerHero = ''; el.combinerHeroSelect.value = ''; }

        setBtnGroupValue(el.combinerViewToggle, 'view', 'tree');
        renderCombiner();
    }

    function renderTree(results, ownedCounts) {
        const ownedList = hud.getOwnedList();
        if (results.length === 0 && !state.treeFocusId) {
            el.treeRootSelect.innerHTML = '<option value="">Sin recetas</option>';
            el.treePathBar.classList.add('d-none');
            el.treeCanvas.innerHTML = '<div class="alert alert-secondary">Ninguna receta coincide con los filtros.</div>';
            return;
        }
        const resultIds = new Set(results.map((r) => r.item.id));
        if (!state.treeFocusId || !state.itemsById.has(state.treeFocusId) || (results.length > 0 && !resultIds.has(state.treeFocusId) && state.itemsById.get(state.treeFocusId).recipe)) {
            const pref = results.find((r) => r.item.id === 'item_treads_of_ermacor') || results[0];
            state.treeFocusId = pref ? pref.item.id : state.treeFocusId;
            state.treePathIdx = 0;
        }
        const buildOpts = (list) => list.map(({ item, best }) => `<option value="${esc(item.id)}"${item.id === state.treeFocusId ? ' selected' : ''}>${esc(item.name)}${ownedList.length > 0 ? (best.complete ? ' ✓ Lista' : ` (${best.matched.length}/${best.total})`) : ''}</option>`).join('');
        let selectHtml = '';
        if (state.treeFocusId && !resultIds.has(state.treeFocusId) && state.itemsById.has(state.treeFocusId)) {
            const f = state.itemsById.get(state.treeFocusId);
            selectHtml += `<optgroup label="Nodo enfocado"><option value="${esc(f.id)}" selected>${esc(f.name)}</option></optgroup>`;
        }
        const ants = results.filter((r) => r.item.isAntique);
        const oth = results.filter((r) => !r.item.isAntique);
        if (ants.length) selectHtml += `<optgroup label="★ Antigüedades (${ants.length})">${buildOpts(ants)}</optgroup>`;
        if (oth.length) selectHtml += `<optgroup label="Otras recetas (${oth.length})">${buildOpts(oth)}</optgroup>`;
        el.treeRootSelect.innerHTML = selectHtml || '<option value="">Sin recetas</option>';

        const focal = state.itemsById.get(state.treeFocusId);
        if (!focal) return;
        const paths = (focal.recipe && !focal.recipe.obsolete) ? focal.recipe.paths : [];
        if (state.treePathIdx >= paths.length) state.treePathIdx = 0;
        if (paths.length > 1) {
            el.treePathBar.classList.remove('d-none');
            el.treePathBar.innerHTML = `<span>Rutas alternativas para <strong>${esc(focal.name)}</strong>:</span><div class="btn-group btn-group-sm">${paths.map((p, idx) => `<button type="button" class="btn ${idx === state.treePathIdx ? 'btn-warning' : 'btn-outline-secondary'}" data-gtree-path="${idx}" title="${esc(p.map((c) => c.name).join(' + '))}">Ruta #${idx + 1}</button>`).join('')}</div>`;
        } else el.treePathBar.classList.add('d-none');

        let evolvedHtml = '';
        if ((focal.usedIn || []).length > 0) {
            evolvedHtml = `<div class="text-center mb-2"><div class="small text-body-secondary text-uppercase fw-semibold mb-1" style="font-size:0.72rem;">▲ Evoluciona en (${focal.usedIn.length})</div><div class="d-flex flex-wrap justify-content-center gap-2">${focal.usedIn.map((u) => `<div class="card bg-body-tertiary border-warning-subtle gtree-node-card p-2 text-start" data-focus-tree="${esc(u.id)}"><div class="d-flex align-items-center justify-content-between gap-2"><div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(state.itemsById.get(u.id)?.icon, u.name, 'tree')}<span class="small fw-semibold text-truncate">${esc(u.name)}</span></div><button type="button" class="btn btn-sm btn-outline-info py-0 px-1 gtree-info-btn" data-open-item="${esc(u.id)}">ℹ</button></div></div>`).join('')}</div><div class="gtree-stem-up"></div></div>`;
        }

        const remOwned = { ...ownedCounts };
        const tree = C.buildRecipeTree(focal.id, state.itemsById);
        function renderBranch(node, isFocal, pathIdx) {
            const obj = state.itemsById.get(node.id);
            const hasRec = node.paths && node.paths.length > 0;
            const isAnt = obj ? obj.isAntique : false;
            let ownedMatch = false;
            if (!isFocal && (remOwned[node.id] || 0) > 0) { remOwned[node.id]--; ownedMatch = true; }
            const borderCls = ownedMatch ? 'border-success' : (isAnt ? 'border-warning' : (hasRec ? 'border-info' : 'border-secondary'));
            const badges = [isAnt ? '<span class="badge text-bg-warning">★</span>' : (hasRec ? '<span class="badge text-bg-info">❖</span>' : '<span class="badge text-bg-secondary">Base</span>')];
            if (ownedMatch) badges.push('<span class="badge text-bg-success">✓</span>');
            const cost = obj?.totalCost || node.cost || 0;
            if (cost > 0) badges.push(`<span class="badge text-bg-dark border border-secondary-subtle">${cost.toLocaleString('es-ES')}g</span>`);
            const activePath = hasRec ? (node.paths[pathIdx] || node.paths[0]) : [];
            const recPill = (hasRec && node.recipeCost > 0) ? `<span class="badge text-bg-dark border border-warning-subtle text-warning mt-1">📜 + Receta ${node.recipeCost.toLocaleString('es-ES')}g</span>` : '';
            const kids = activePath.length > 0 ? `<div class="gtree-children">${activePath.map((ch) => `<div class="gtree-child">${renderBranch(ch, false, 0)}</div>`).join('')}</div>` : '';
            return `<div class="gtree-branch"><div class="card bg-body-tertiary ${borderCls} gtree-node-card ${isFocal ? 'is-focal' : ''} p-2" ${isFocal ? `data-open-item="${esc(node.id)}"` : `data-focus-tree="${esc(node.id)}"`}><div class="d-flex align-items-center justify-content-between gap-2 mb-1"><div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(obj?.icon, node.name, 'tree')}<span class="small fw-semibold text-truncate">${esc(node.name)}</span></div><button type="button" class="btn btn-sm btn-outline-info py-0 px-1 gtree-info-btn" data-open-item="${esc(node.id)}">ℹ</button></div><div class="d-flex flex-wrap gap-1">${badges.join('')}</div></div>${recPill}${kids}</div>`;
        }
        el.treeCanvas.innerHTML = evolvedHtml + renderBranch(tree, true, state.treePathIdx);
        applyZoom();
    }

    function applyZoom() { el.treeCanvas.style.transform = `scale(${state.treeZoom})`; el.btnTreeZoomReset.textContent = `${Math.round(state.treeZoom * 100)}%`; }

    function renderAntiquesTracker() {
        if (!state.catalog) return;
        const achIds = getAchievementAntiqueIds();
        const q = state.antiqueTrackerQuery.trim().toLowerCase();
        const allAch = achIds.map((id) => state.itemsById.get(id)).filter(Boolean);
        const filtered = allAch.filter((item) => {
            const done = isAntiqueCrafted(item.id);
            if (state.antiqueTrackerStatus === 'done' && !done) return false;
            if (state.antiqueTrackerStatus === 'pending' && done) return false;
            if (state.antiqueTrackerHero !== '' && !(item.availableHeroes || []).includes(state.antiqueTrackerHero)) return false;
            if (q !== '') {
                if (`${item.name} ${item.id}`.toLowerCase().includes(q)) return true;
                if (item.recipe && item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(q)))) return true;
                return false;
            }
            return true;
        });
        filtered.sort((a, b) => (isAntiqueCrafted(a.id) !== isAntiqueCrafted(b.id) ? (isAntiqueCrafted(a.id) ? 1 : -1) : a.name.localeCompare(b.name)));
        el.antiqueTrackerCountLabel.textContent = `${filtered.length} de ${allAch.length} antigüedades`;
        if (filtered.length === 0) { el.antiquesTrackerGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No hay antigüedades que coincidan.</div></div>'; return; }

        el.antiquesTrackerGrid.innerHTML = filtered.map((item) => {
            const done = isAntiqueCrafted(item.id);
            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const chips = item.recipe.paths[0].map((c) => `<span class="badge text-bg-dark border border-secondary-subtle d-inline-flex align-items-center gap-1 fw-normal">${renderIcon(state.itemsById.get(c.id)?.icon, c.name, 'sm')}${esc(c.name)}</span>`).join('<span class="text-body-secondary small">+</span>');
                const rec = item.recipe.cost > 0 ? `<span class="text-body-secondary small">+</span><span class="badge text-bg-dark border border-warning-subtle text-warning fw-normal">Receta (${item.recipe.cost}g)</span>` : '';
                recipeHtml = `<div class="p-2 rounded bg-dark border border-secondary-subtle"><div class="d-flex flex-wrap align-items-center gap-1">${chips}${rec}</div></div>`;
            }
            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card ${done ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2"><div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(item.icon, item.name, 'item')}<div class="min-w-0"><h3 class="h6 mb-0 fw-semibold text-truncate">${esc(item.name)}</h3><div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(item.id)}</div></div></div>${renderPriceStack(item)}</div>
                            <div class="d-flex flex-wrap gap-1"><span class="badge text-bg-warning">🏆 Logro</span>${renderAvailabilityBadges(item)}</div>
                            ${recipeHtml}
                            <div class="d-flex align-items-center justify-content-between pt-2 mt-auto border-top">${renderAntiqueCheckbox(item, false)}<button type="button" class="btn btn-sm btn-outline-secondary" data-open-tree="${esc(item.id)}" data-stop-card="1">🌳 Árbol</button></div>
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function renderRelics() {
        if (!state.catalog) return;
        const q = state.relicQuery.trim().toLowerCase();
        const filtered = (state.catalog.relics || []).filter((r) => {
            if (state.relicHero !== '' && !(r.availableHeroes || []).includes(state.relicHero)) return false;
            if (state.relicFilter === 'active' && !r.activeInEvent) return false;
            if (state.relicFilter === 'inactive' && r.activeInEvent) return false;
            if (state.relicFilter === 'hasAffixes' && r.affixes.length === 0) return false;
            if (state.relicFilter === 'activatable' && !r.activatable) return false;
            if (state.relicFilter === 'Melee' && r.restriction !== 'Melee') return false;
            if (state.relicFilter === 'Ranged' && r.restriction !== 'Ranged') return false;
            if (q !== '') {
                if (`${r.name} ${r.id} ${r.heroName || ''}`.toLowerCase().includes(q)) return true;
                if (r.stats.some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                return false;
            }
            return true;
        });
        el.relicCountLabel.textContent = `${filtered.length} reliquia${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) { el.relicsGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron reliquias.</div></div>'; return; }

        el.relicsGrid.innerHTML = filtered.map((r) => {
            const badges = [];
            if (r.affixes.length > 0) badges.push(`<span class="badge text-bg-primary">✧ ${r.affixes.length} affix${r.affixes.length === 1 ? '' : 'es'}</span>`);
            if (r.activatable) badges.push('<span class="badge text-bg-info">⚡ Activable</span>');
            if (r.restriction) badges.push(`<span class="badge text-bg-warning">Solo ${esc(r.restriction)}</span>`);
            if (r.heroName) badges.push(`<span class="badge text-bg-info">⚑ ${esc(r.heroName)}</span>`);
            const ab = renderAvailabilityBadges(r);
            if (ab) badges.push(ab);
            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card ${r.activeInEvent === false ? 'is-inactive' : ''}" data-open-relic="${esc(r.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2"><div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(r.icon, r.name, 'relic')}<div class="min-w-0"><h3 class="h6 mb-0 fw-semibold text-truncate">${esc(r.name)}</h3><div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(r.id)}</div></div></div>${r.cost > 0 ? `<span class="badge text-bg-warning">${r.cost.toLocaleString('es-ES')}g</span>` : ''}</div>
                            <div class="d-flex flex-wrap gap-1">${badges.join('')}</div>
                            <div class="d-flex flex-column gap-1 small">${r.stats.slice(0, 4).map((st) => `<div class="d-flex justify-content-between gap-2"><span class="text-body-secondary">${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('')}</div>
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function renderAffixes() {
        if (!state.catalog) return;
        const q = state.affixQuery.trim().toLowerCase();
        const filtered = (state.catalog.affixes || []).filter((a) => {
            if (state.affixPool !== 'all' && a.pool !== state.affixPool) return false;
            if (state.affixHero !== '' && a.hero !== state.affixHero) return false;
            if (q !== '') {
                const hay = `${a.name} ${a.id} ${a.heroName || ''} ${a.targetName || ''} ${a.eventNpc || ''} ${a.eldritchModifier || ''}`.toLowerCase();
                if (hay.includes(q)) return true;
                if (a.effects.some((ef) => `${ef.label} ${ef.stat}`.toLowerCase().includes(q))) return true;
                return false;
            }
            return true;
        });
        el.affixCountLabel.textContent = `${filtered.length} modificador${filtered.length === 1 ? '' : 'es'}`;
        if (filtered.length === 0) { el.affixesGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron modificadores.</div></div>'; return; }

        const visible = filtered.slice(0, state.affixLimit);
        const cards = visible.map((a) => {
            const badges = [`<span class="badge ${POOL_BADGES[a.pool] || 'text-bg-secondary'}">${esc(POOL_LABELS[a.pool] || a.pool)}</span>`];
            if (a.heroName) badges.push(`<span class="badge text-bg-info">${esc(a.heroName)}</span>`);
            if (a.eventNpc) badges.push(`<span class="badge text-bg-danger">NPC: ${esc(a.eventNpc)}</span>`);
            if (a.targetName) badges.push(`<span class="badge text-bg-secondary">${esc(a.targetName)}</span>`);
            const effs = a.effects.map((ef) => `<div class="d-flex justify-content-between align-items-center gap-2 small"><span class="text-body-secondary">${esc(ef.label)}</span><div class="d-flex gap-1 flex-wrap">${ef.values.map((v) => `<span class="badge text-bg-dark border border-secondary-subtle fw-normal">${esc(v)}</span>`).join('')}</div></div>`).join('');
            const click = (a.pool === 'Souvenir' && a.target && state.relicsById.has(a.target)) ? `data-open-relic="${esc(a.target)}"` : (a.hero && state.heroesById.has(a.hero) ? `data-open-hero="${esc(a.hero)}"` : '');
            return `<div class="col"><article class="card h-100 bg-body-tertiary ${click ? 'cb-card' : ''}" ${click}><div class="card-body d-flex flex-column gap-2 p-3"><div class="d-flex align-items-center gap-2">${renderIcon(a.icon, a.name, a.hero ? 'hero' : (a.pool === 'Souvenir' ? 'relic' : 'item'))}<div class="min-w-0"><h3 class="h6 mb-0 fw-semibold text-truncate">${esc(a.name)}</h3><div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(a.id)}</div></div></div><div class="d-flex flex-wrap gap-1">${badges.join('')}</div>${effs}</div></article></div>`;
        }).join('');
        const more = filtered.length > visible.length ? `<div class="col-12 text-center"><button type="button" class="btn btn-outline-warning" id="btnLoadMoreAffixes">Mostrar más (${visible.length} de ${filtered.length})</button></div>` : '';
        el.affixesGrid.innerHTML = cards + more;
    }

    function renderHeroes() {
        if (!state.catalog) return;
        const q = state.heroQuery.trim().toLowerCase();
        const filtered = (state.catalog.heroes || []).filter((h) => !q || `${h.name} ${h.shortId}`.toLowerCase().includes(q) || (h.customAbilities || []).some((ab) => `${ab.label} ${ab.id}`.toLowerCase().includes(q)));
        el.heroCountLabel.textContent = `${filtered.length} héroe${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) { el.heroesGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron héroes.</div></div>'; return; }

        el.heroesGrid.innerHTML = filtered.map((h) => `
            <div class="col">
                <article class="card h-100 bg-body-tertiary cb-card" data-open-hero="${esc(h.shortId)}">
                    <div class="card-body d-flex flex-column gap-2 p-3">
                        <div class="d-flex justify-content-between align-items-start gap-2"><div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(h.icon, h.name, 'hero')}<div class="min-w-0"><h3 class="h6 mb-0 fw-semibold text-truncate">${esc(h.name)}</h3><div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(h.id)}</div></div></div><span class="badge text-bg-info">${h.affixCounts.total} affixes</span></div>
                        <div class="d-flex flex-wrap gap-1">
                            <span class="badge text-bg-dark border border-secondary-subtle">Base: ${h.affixCounts.Hero || 0}</span>
                            ${h.affixCounts.Shard ? `<span class="badge text-bg-primary">Shard: ${h.affixCounts.Shard}</span>` : ''}
                            ${h.affixCounts.Scepter ? `<span class="badge text-bg-warning">Scepter: ${h.affixCounts.Scepter}</span>` : ''}
                            ${h.tomes.length ? `<span class="badge text-bg-info">Tomos: ${h.tomes.length}</span>` : ''}
                            ${h.relics.length ? `<span class="badge text-bg-primary">Reliquias: ${h.relics.length}</span>` : ''}
                        </div>
                        <div class="small text-body-secondary mt-auto">${h.customAbilities.length > 0 ? `Habilidades DC: ${esc(h.customAbilities.slice(0, 4).map((a) => a.label).join(', '))}` : 'Habilidades estándar con affixes de Dark Carnival.'}</div>
                    </div>
                </article>
            </div>`).join('');
    }

    function renderItemDrawer(itemId, { els, setIcon }) {
        const item = state.itemsById.get(itemId);
        if (!item) return;
        setIcon(item.icon, item.name, 'item');
        els.title.textContent = item.name;
        els.rawId.textContent = item.id;

        const badges = [];
        if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge text-bg-warning">❖ Combinable</span>');
        if (item.isAntique) badges.push('<span class="badge text-bg-warning">★ Antigüedad</span>');
        if (item.isTome) badges.push('<span class="badge text-bg-info">📖 Tomo</span>');
        if (item.id === UNWAVERING_ID) badges.push('<span class="badge text-bg-danger">◈ Especial Inventario</span>');
        if (item.hasScaling) badges.push('<span class="badge text-bg-success">⚡ Escalable</span>');
        const ab = renderAvailabilityBadges(item);
        if (ab) badges.push(ab);
        els.badges.innerHTML = badges.join('');

        const sections = [];
        if (item.isAntique) {
            const achIds = getAchievementAntiqueIds();
            const done = achIds.filter((id) => state.craftedAntiques.has(id)).length;
            sections.push(`<div class="p-3 rounded bg-dark border border-warning-subtle d-flex justify-content-between align-items-center gap-2 flex-wrap"><div><strong class="small">${item.inAntiqueAchievement ? '🏆 Logro: Colección de Antigüedades' : '★ Progreso de Antigüedad'}</strong><div class="small text-body-secondary">${item.inAntiqueAchievement ? `${done}/${achIds.length} conseguidas` : 'Guardado en tu navegador'}</div></div>${renderAntiqueCheckbox(item, false)}</div>`);
        }

        const meta = [];
        const total = item.totalCost || item.cost || 0;
        if (total > 0) meta.push(['Costo Total', `${total.toLocaleString('es-ES')}g`]);
        if (item.recipe && !item.recipe.obsolete) meta.push(['Costo Receta', `${item.recipe.cost.toLocaleString('es-ES')}g`]);
        if (item.cooldown) meta.push(['Cooldown', `${item.cooldown}s`]);
        if (item.manaCost) meta.push(['Maná', item.manaCost]);
        if (item.castRange) meta.push(['Rango', item.castRange]);
        if (meta.length > 0) sections.push(`<div class="row row-cols-2 row-cols-sm-3 g-2">${meta.map(([k, v]) => `<div class="col"><div class="p-2 rounded bg-dark border border-secondary-subtle"><div class="small text-body-secondary">${esc(k)}</div><div class="fw-semibold small">${esc(v)}</div></div></div>`).join('')}</div>`);

        sections.push(renderAvailabilitySection(item, false));
        if (item.notes) sections.push(`<div class="alert alert-secondary small mb-0">${esc(item.notes)}</div>`);

        if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
            const tree = C.buildRecipeTree(item.id, state.itemsById);
            const pathTabs = tree.paths.length > 1 ? `<div class="btn-group btn-group-sm mb-2">${tree.paths.map((_, idx) => `<button type="button" class="btn ${idx === state.simRecipePathIdx ? 'btn-warning' : 'btn-outline-secondary'}" data-recipe-path="${idx}">Ruta #${idx + 1}</button>`).join('')}</div>` : '';
            sections.push(`<section><div class="d-flex justify-content-between align-items-center mb-2"><h3 class="h6 fw-bold mb-0">❖ Árbol de Combinación</h3><button type="button" class="btn btn-sm btn-outline-warning" data-open-tree="${esc(item.id)}">🌳 Ver Árbol</button></div>${pathTabs}${C.renderDrawerTreeHtml(tree, state.itemsById, true, state.simRecipePathIdx)}</section>`);
        }

        if ((item.usedIn || []).length > 0) {
            const chips = item.usedIn.map((u) => `<button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" data-open-item="${esc(u.id)}">${renderIcon(state.itemsById.get(u.id)?.icon, u.name, 'sm')}<span>${esc(u.name)}</span></button>`).join('');
            sections.push(`<section><h3 class="h6 fw-bold mb-2">Se usa para combinar en (${item.usedIn.length})</h3><div class="d-flex flex-wrap gap-1">${chips}</div></section>`);
        }

        const descHtml = renderDescriptionHtml(item);
        const hasStat = (item.stats || []).some((s) => s.scaling === 'stat');
        const hasAct = (item.stats || []).some((s) => s.scaling === 'active');
        let simHtml = '';
        if (hasStat || hasAct) {
            const pcts = [0, 25, 50, 75, 100];
            const grp = (kind, cur, lbl) => `<div class="d-flex justify-content-between align-items-center gap-2 flex-wrap mb-1"><span class="small">${lbl}</span><div class="btn-group btn-group-sm">${pcts.map((p, t) => `<button type="button" class="btn ${cur === t ? 'btn-warning' : 'btn-outline-secondary'}" data-sim-${kind}="${t}">${t === 0 ? 'Base' : `T${t} (+${p}%)`}</button>`).join('')}</div></div>`;
            simHtml = `<div class="p-2 rounded bg-dark border border-secondary-subtle mb-2">${hasStat ? grp('stat', state.simStatTier, 'Stat Bonus:') : ''}${hasAct ? grp('active', state.simActiveTier, 'Active Bonus:') : ''}</div>`;
        }
        const rows = (item.stats || []).map((st) => {
            let val = esc(st.raw);
            const mult = st.scaling === 'stat' ? state.simStatTier * 25 : (st.scaling === 'active' ? state.simActiveTier * 25 : 0);
            if (mult > 0 && st.numeric !== null) val = `<span class="text-decoration-line-through text-body-secondary me-1">${esc(st.raw)}</span><strong class="text-success">${fmtNum(st.numeric * (1 + mult / 100))}</strong>`;
            return `<tr><td class="text-body-secondary">${esc(st.label)}${st.scaling === 'stat' ? ' <span class="badge text-bg-success">Stat</span>' : (st.scaling === 'active' ? ' <span class="badge text-bg-info">Active</span>' : '')}</td><td class="text-end fw-semibold">${val}</td></tr>`;
        }).join('');
        if (rows || descHtml) sections.push(`<section><h3 class="h6 fw-bold mb-2">Características</h3>${descHtml}${simHtml}${rows ? `<table class="table table-dark table-sm mb-0"><tbody>${rows}</tbody></table>` : ''}</section>`);

        els.body.innerHTML = sections.join('');
    }

    function renderRelicDrawer(relicId, { els, setIcon }) {
        const relic = state.relicsById.get(relicId);
        if (!relic) return;
        setIcon(relic.icon, relic.name, 'relic');
        els.title.textContent = relic.name;
        els.rawId.textContent = relic.id;
        els.badges.innerHTML = '<span class="badge text-bg-primary">✦ Reliquia</span>' + (relic.activatable ? ' <span class="badge text-bg-info">⚡ Activable</span>' : '') + (relic.heroName ? ` <span class="badge text-bg-info">⚑ ${esc(relic.heroName)}</span>` : '');

        const linked = relic.affixes.map((id) => state.affixesById.get(id)).filter(Boolean);
        const bonusByStat = {};
        for (const af of linked) {
            const t = state.simRelicAffixTiers[af.id] || 0;
            if (t === 0) continue;
            for (const ef of af.effects) { const n = Number(ef.values[t - 1]); if (!Number.isNaN(n)) bonusByStat[ef.stat] = (bonusByStat[ef.stat] || 0) + n; }
        }
        const sections = [renderAvailabilitySection(relic, true)];
        const rows = relic.stats.map((st) => {
            const b = bonusByStat[st.key] || 0;
            let val = esc(st.raw);
            if (b !== 0 && st.numeric !== null) val = `<span class="text-decoration-line-through text-body-secondary me-1">${esc(st.raw)}</span><strong class="text-success">${fmtNum(st.affixPercentReduction ? st.numeric - b : st.numeric + b)}</strong>`;
            return `<tr><td class="text-body-secondary">${esc(st.label)}</td><td class="text-end fw-semibold">${val}</td></tr>`;
        }).join('');
        sections.push(`<section><h3 class="h6 fw-bold mb-2">Características</h3>${renderDescriptionHtml(relic)}${rows ? `<table class="table table-dark table-sm mb-0"><tbody>${rows}</tbody></table>` : ''}</section>`);

        if (linked.length > 0) {
            const cards = linked.map((af) => {
                const cur = state.simRelicAffixTiers[af.id] || 0;
                const btns = [0, 1, 2, 3, 4].map((t) => `<button type="button" class="btn ${cur === t ? 'btn-warning' : 'btn-outline-secondary'}" data-relic-affix="${esc(af.id)}" data-tier="${t}">${t === 0 ? 'Off' : `T${t}`}</button>`).join('');
                const effs = af.effects.map((ef) => `<div class="d-flex justify-content-between small mt-1"><span class="text-body-secondary">${esc(ef.label)}</span><span>${ef.values.join(' / ')}</span></div>`).join('');
                return `<div class="p-2 rounded bg-dark border border-secondary-subtle mb-2"><div class="d-flex justify-content-between align-items-center gap-2"><strong class="small">${esc(af.name)}</strong><div class="btn-group btn-group-sm">${btns}</div></div>${effs}</div>`;
            }).join('');
            sections.push(`<section><h3 class="h6 fw-bold mb-2">✧ Modificadores (Simulador T1–T4)</h3>${cards}</section>`);
        }
        els.body.innerHTML = sections.join('');
    }

    function renderHeroDrawer(shortId, { els, setIcon }) {
        const hero = state.heroesById.get(shortId);
        if (!hero) return;
        setIcon(hero.icon, hero.name, 'hero');
        els.title.textContent = hero.name;
        els.rawId.textContent = hero.id;
        els.badges.innerHTML = `<span class="badge text-bg-info">⚑ Héroe Dark Carnival</span> <span class="badge text-bg-secondary">${hero.affixCounts.total} affixes</span>`;

        const sections = [];
        if (hero.customAbilities.length > 0) {
            sections.push(`<section><h3 class="h6 fw-bold mb-2">Habilidades Personalizadas</h3><table class="table table-dark table-sm mb-0"><tbody>${hero.customAbilities.map((ab) => `<tr><td class="text-body-secondary">${esc(ab.slot)}</td><td>${esc(ab.label)}</td></tr>`).join('')}</tbody></table></section>`);
        }
        const heroAntiques = state.catalog.items.filter((it) => it.isAntique && (it.directHeroes || []).includes(shortId));
        if (heroAntiques.length > 0) sections.push(`<section><h3 class="h6 fw-bold mb-2">★ Antigüedades (${heroAntiques.length})</h3><div class="d-flex flex-wrap gap-1">${heroAntiques.map((it) => `<button type="button" class="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1" data-open-item="${esc(it.id)}">${renderIcon(it.icon, it.name, 'sm')}<span>${esc(it.name)}</span></button>`).join('')}</div></section>`);
        if (hero.relics.length > 0) sections.push(`<section><h3 class="h6 fw-bold mb-2">Reliquias Exclusivas</h3><div class="d-flex flex-wrap gap-1">${hero.relics.map((r) => `<button type="button" class="btn btn-sm btn-outline-info" data-open-relic="${esc(r.id)}">✦ ${esc(r.name)}</button>`).join('')}</div></section>`);
        const heroAffixes = state.catalog.affixes.filter((a) => a.hero === shortId);
        if (heroAffixes.length > 0) sections.push(`<section><h3 class="h6 fw-bold mb-2">Modificadores (${heroAffixes.length})</h3>${heroAffixes.map((af) => `<div class="p-2 rounded bg-dark border border-secondary-subtle mb-2"><div class="d-flex justify-content-between"><strong class="small">${esc(af.name)}</strong><span class="badge ${POOL_BADGES[af.pool] || 'text-bg-secondary'}">${esc(POOL_LABELS[af.pool] || af.pool)}</span></div>${af.effects.map((ef) => `<div class="d-flex justify-content-between small mt-1"><span class="text-body-secondary">${esc(ef.label)}</span><span>${ef.values.join(' / ')}</span></div>`).join('')}</div>`).join('')}</section>`);
        els.body.innerHTML = sections.join('');
    }

    function bindEvents() {
        document.querySelectorAll('.nav-link[data-tab]').forEach((btn) => btn.addEventListener('click', () => C.setActiveTab(btn.dataset.tab)));
        document.querySelectorAll('[data-jump-tab]').forEach((card) => card.addEventListener('click', () => C.setActiveTab(card.dataset.jumpTab)));
        el.btnRefresh.addEventListener('click', () => loadCatalog(true));

        el.itemSearch.addEventListener('input', (e) => { state.itemQuery = e.target.value; renderItems(); });
        el.itemHeroSelect.addEventListener('change', (e) => { state.itemHero = e.target.value; renderItems(); });
        el.itemEventPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.itemEventFilter = b.dataset.event; setBtnGroupActive(el.itemEventPills, b); renderItems(); });
        el.itemCategoryPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.itemFilter = b.dataset.filter; setBtnGroupActive(el.itemCategoryPills, b); renderItems(); });

        el.componentSearch.addEventListener('input', (e) => { state.componentQuery = e.target.value; renderCombiner(); });
        el.combinerRecipeSearch.addEventListener('input', (e) => { state.recipeQuery = e.target.value; renderCombiner(); });
        el.btnUndoCombine.addEventListener('click', () => { if (hud.undo()) { hud.showFeedback(el.combinerFeedback, '↩ Último cambio deshecho.', 'info'); renderCombiner(); } });
        el.btnClearComponents.addEventListener('click', () => { if (hud.clearAll()) { hud.showFeedback(el.combinerFeedback, 'Inventario limpiado.', 'info'); renderCombiner(); } });
        el.componentPicker.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-owned]');
            if (!btn) return;
            const res = hud.addItem(btn.dataset.addOwned, false);
            if (!res.ok) hud.showFeedback(el.combinerFeedback, 'Inventario (6/6) y Stash (3/3) llenos.', 'warn');
            else if (res.zone === 'stash') hud.showFeedback(el.combinerFeedback, `${state.itemsById.get(btn.dataset.addOwned)?.name || btn.dataset.addOwned} agregado al Stash.`, 'info');
            renderCombiner();
        });

        el.combinerMatchPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.matchFilter = b.dataset.match; setBtnGroupActive(el.combinerMatchPills, b); renderCombiner(); });
        el.combinerActivePills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.activeFilter = b.dataset.active; setBtnGroupActive(el.combinerActivePills, b); renderCombiner(); });
        el.combinerAntiquePills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.antiqueFilter = b.dataset.antique; setBtnGroupActive(el.combinerAntiquePills, b); renderCombiner(); });
        el.combinerHeroSelect.addEventListener('change', (e) => { state.combinerHero = e.target.value; renderCombiner(); });
        el.combinerViewToggle.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.viewMode = b.dataset.view; setBtnGroupActive(el.combinerViewToggle, b); renderCombiner(); });
        el.treeRootSelect.addEventListener('change', (e) => { if (e.target.value) { state.treeFocusId = e.target.value; state.treePathIdx = 0; renderCombiner(); } });
        el.btnTreeZoomOut.addEventListener('click', () => { state.treeZoom = Math.max(0.55, Number((state.treeZoom - 0.1).toFixed(2))); applyZoom(); });
        el.btnTreeZoomReset.addEventListener('click', () => { state.treeZoom = 1; applyZoom(); });
        el.btnTreeZoomIn.addEventListener('click', () => { state.treeZoom = Math.min(1.4, Number((state.treeZoom + 0.1).toFixed(2))); applyZoom(); });
        el.btnTreeOpenDrawer.addEventListener('click', () => { if (state.treeFocusId) drawer.open({ type: 'item', id: state.treeFocusId }); });

        el.antiqueTrackerSearch.addEventListener('input', (e) => { state.antiqueTrackerQuery = e.target.value; renderAntiquesTracker(); });
        el.antiqueTrackerHeroSelect.addEventListener('change', (e) => { state.antiqueTrackerHero = e.target.value; renderAntiquesTracker(); });
        el.antiqueTrackerPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.antiqueTrackerStatus = b.dataset.status; setBtnGroupActive(el.antiqueTrackerPills, b); renderAntiquesTracker(); });
        el.btnResetAntiques.addEventListener('click', () => {
            if (state.craftedAntiques.size === 0 || !window.confirm('¿Reiniciar todo tu progreso guardado de antigüedades?')) return;
            state.craftedAntiques.clear(); saveCraftedAntiques(state.craftedAntiques); updateAntiqueProgressUI(); renderItems(); renderCombiner(); renderAntiquesTracker();
        });

        el.relicSearch.addEventListener('input', (e) => { state.relicQuery = e.target.value; renderRelics(); });
        el.relicHeroSelect.addEventListener('change', (e) => { state.relicHero = e.target.value; renderRelics(); });
        el.relicFilterPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.relicFilter = b.dataset.filter; setBtnGroupActive(el.relicFilterPills, b); renderRelics(); });

        el.affixSearch.addEventListener('input', (e) => { state.affixQuery = e.target.value; state.affixLimit = 120; renderAffixes(); });
        el.affixHeroSelect.addEventListener('change', (e) => { state.affixHero = e.target.value; state.affixLimit = 120; renderAffixes(); });
        el.affixPoolPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.affixPool = b.dataset.pool; state.affixLimit = 120; setBtnGroupActive(el.affixPoolPills, b); renderAffixes(); });

        el.heroSearch.addEventListener('input', (e) => { state.heroQuery = e.target.value; renderHeroes(); });

        document.addEventListener('change', (e) => { const cb = e.target.closest('input[data-toggle-antique]'); if (cb) toggleAntiqueCrafted(cb.dataset.toggleAntique, cb.checked); });

        document.addEventListener('click', (e) => {
            const combineBtn = e.target.closest('[data-combine-item]');
            if (combineBtn) {
                e.stopPropagation();
                const item = state.itemsById.get(combineBtn.dataset.combineItem);
                const res = hud.combineRecipe(item, Number(combineBtn.dataset.combinePath || 0));
                if (!res.ok) hud.showFeedback(el.combinerFeedback, 'No hay espacio libre en tu inventario ni Stash.', 'warn');
                else hud.showFeedback(el.combinerFeedback, res.consumedNames.length > 0 ? `✓ Combinaste ${item.name} (consumió: ${res.consumedNames.join(', ')})` : `✓ Agregaste ${item.name} al inventario.`, 'ok');
                renderCombiner();
                return;
            }
            const clearBtn = e.target.closest('[data-clear-slot]');
            if (clearBtn) { e.stopPropagation(); const [z, i] = clearBtn.dataset.clearSlot.split(':'); hud.clearSlot(z, Number(i)); renderCombiner(); return; }
            if (e.target.closest('#btnToggleUnwavering')) { e.stopPropagation(); toggleUnwavering(); return; }
            const openTree = e.target.closest('[data-open-tree]');
            if (openTree) { e.stopPropagation(); openInTree(openTree.dataset.openTree); return; }
            if (e.target.closest('[data-stop-card]') || e.target.closest('input[data-toggle-antique]')) return;
            if (e.target.closest('#btnLoadMoreAffixes')) { state.affixLimit += 120; renderAffixes(); return; }
            const recPath = e.target.closest('[data-recipe-path]');
            if (recPath) { state.simRecipePathIdx = Number(recPath.dataset.recipePath); drawer.rerender(); return; }
            const simStat = e.target.closest('[data-sim-stat]');
            if (simStat) { state.simStatTier = Number(simStat.dataset.simStat); drawer.rerender(); return; }
            const simAct = e.target.closest('[data-sim-active]');
            if (simAct) { state.simActiveTier = Number(simAct.dataset.simActive); drawer.rerender(); return; }
            const relAf = e.target.closest('[data-relic-affix]');
            if (relAf) { state.simRelicAffixTiers[relAf.dataset.relicAffix] = Number(relAf.dataset.tier); drawer.rerender(); return; }
            const gPath = e.target.closest('[data-gtree-path]');
            if (gPath) { state.treePathIdx = Number(gPath.dataset.gtreePath); renderCombiner(); return; }
            const info = e.target.closest('.gtree-info-btn[data-open-item]');
            if (info) { e.stopPropagation(); state.simStatTier = 0; state.simActiveTier = 0; state.simRecipePathIdx = 0; drawer.open({ type: 'item', id: info.dataset.openItem }); return; }
            const focus = e.target.closest('[data-focus-tree]');
            if (focus) { state.treeFocusId = focus.dataset.focusTree; state.treePathIdx = 0; renderCombiner(); return; }
            const openI = e.target.closest('[data-open-item]');
            if (openI) { state.simStatTier = 0; state.simActiveTier = 0; state.simRecipePathIdx = 0; drawer.open({ type: 'item', id: openI.dataset.openItem }); return; }
            const openR = e.target.closest('[data-open-relic]');
            if (openR) { state.simRelicAffixTiers = {}; drawer.open({ type: 'relic', id: openR.dataset.openRelic }); return; }
            const openH = e.target.closest('[data-open-hero]');
            if (openH) { drawer.open({ type: 'hero', id: openH.dataset.openHero }); }
        });
    }

    bindEvents();
    loadCatalog(false);
})();
