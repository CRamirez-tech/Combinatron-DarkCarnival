/**
 * Dota 2 Base Frontend Module (Bootstrap 5.3) — /games/dota2
 */
(() => {
    'use strict';

    const C = window.CombinatronCore;
    const { esc, renderIcon, renderPriceStack, renderDescriptionHtml, setBtnGroupActive, setBtnGroupValue } = C;

    const CATEGORY_LABELS = {
        craftable: 'Combinable',
        component: 'Componente Base',
        consumable: 'Consumible / Roshan',
    };

    const ATTR_LABELS = {
        strength: 'Fuerza',
        agility: 'Agilidad',
        intelligence: 'Inteligencia',
        universal: 'Universal',
    };

    const ATTR_BADGES = {
        strength: 'text-bg-danger',
        agility: 'text-bg-success',
        intelligence: 'text-bg-info',
        universal: 'text-bg-warning',
    };

    const hud = C.createHudInventory({ mainSize: 6, stashSize: 3 });

    const state = {
        catalog: null,
        itemsById: new Map(),
        neutralsById: new Map(),
        heroesById: new Map(),
        itemQuery: '',
        itemFilter: 'all',
        componentQuery: '',
        recipeQuery: '',
        matchFilter: 'all',
        costFilter: 'all',
        viewMode: 'cards',
        treeFocusId: null,
        treePathIdx: 0,
        treeZoom: 1,
        neutralQuery: '',
        neutralKind: 'all',
        neutralTier: 'all',
        neutralSlotSearch: '',
        neutralPickerOpen: false,
        heroQuery: '',
        heroAttrFilter: 'all',
        simRecipePathIdx: 0,
    };

    const el = {
        patchBadge: document.getElementById('gamePatchBadge'),
        generatedAtLabel: document.getElementById('generatedAtLabel'),
        btnRefresh: document.getElementById('btnRefresh'),
        statusBanner: document.getElementById('statusBanner'),

        kpiItems: document.getElementById('kpiDotaItems'),
        kpiRecipes: document.getElementById('kpiDotaRecipes'),
        kpiNeutrals: document.getElementById('kpiDotaNeutrals'),
        kpiNeutralsSub: document.getElementById('kpiDotaNeutralsSub'),
        kpiHeroes: document.getElementById('kpiDotaHeroes'),

        itemSearch: document.getElementById('itemSearch'),
        itemCategoryPills: document.getElementById('itemCategoryPills'),
        itemCountLabel: document.getElementById('itemCountLabel'),
        itemsGrid: document.getElementById('itemsGrid'),

        hudMainGrid: document.getElementById('hudMainGrid'),
        hudStashGrid: document.getElementById('hudStashGrid'),
        hudMainCount: document.getElementById('hudMainCount'),
        hudStashCount: document.getElementById('hudStashCount'),
        hudNeutralSlotWrap: document.getElementById('hudNeutralSlotWrap'),
        neutralPickerPanel: document.getElementById('neutralPickerPanel'),
        btnCloseNeutralPicker: document.getElementById('btnCloseNeutralPicker'),
        neutralSlotSearch: document.getElementById('neutralSlotSearch'),
        neutralPickerList: document.getElementById('neutralPickerList'),
        combinerFeedback: document.getElementById('combinerFeedback'),
        btnUndoCombine: document.getElementById('btnUndoCombine'),
        btnClearComponents: document.getElementById('btnClearComponents'),
        componentSearch: document.getElementById('componentSearch'),
        componentPicker: document.getElementById('componentPicker'),

        combinerCountLabel: document.getElementById('combinerCountLabel'),
        combinerRecipeSearch: document.getElementById('combinerRecipeSearch'),
        combinerMatchPills: document.getElementById('combinerMatchPills'),
        combinerCostPills: document.getElementById('combinerCostPills'),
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

        neutralSearch: document.getElementById('neutralSearch'),
        neutralKindPills: document.getElementById('neutralKindPills'),
        neutralTierPills: document.getElementById('neutralTierPills'),
        neutralCountLabel: document.getElementById('neutralCountLabel'),
        neutralsGrid: document.getElementById('neutralsGrid'),

        heroSearch: document.getElementById('heroSearch'),
        heroAttrPills: document.getElementById('heroAttrPills'),
        heroCountLabel: document.getElementById('heroCountLabel'),
        heroesGrid: document.getElementById('heroesGrid'),
    };

    const status = C.createStatusController(el.statusBanner);
    const drawer = C.createDrawerController((cur, ctx) => {
        if (cur.type === 'item') renderItemDrawer(cur.id, ctx);
        else if (cur.type === 'neutral') renderNeutralDrawer(cur.id, ctx);
        else if (cur.type === 'hero') renderHeroDrawer(cur.id, ctx);
    });

    async function loadCatalog(forceRefresh = false) {
        status.show(forceRefresh ? 'Re-analizando archivos de Dota 2...' : 'Cargando catálogo de Dota 2...');
        try {
            const data = await C.fetchCatalog(forceRefresh);
            hydrate(data);
            status.hide();
        } catch (err) {
            console.error(err);
            status.show(`No se pudo cargar Dota 2: ${err.message}`, true);
        }
    }

    function hydrate(data) {
        state.catalog = data;
        state.itemsById = new Map((data.items || []).map((it) => [it.id, it]));
        state.neutralsById = new Map((data.neutrals || []).map((n) => [n.id, n]));
        state.heroesById = new Map((data.heroes || []).map((h) => [h.shortId, h]));

        const s = data.summary || {};
        el.kpiItems.textContent = s.totalItems ?? 0;
        el.kpiRecipes.textContent = s.craftableRecipes ?? 0;
        el.kpiNeutrals.textContent = s.totalNeutrals ?? 0;
        el.kpiNeutralsSub.textContent = `${s.neutralArtifacts ?? 0} artefactos · ${s.neutralEnhancements ?? 0} encantamientos`;
        el.kpiHeroes.textContent = s.totalHeroes ?? 0;
        el.neutralTierPills.classList.toggle('d-none', !s.hasNeutralTiers);

        const patch = data.patch || null;
        if (el.patchBadge && patch && patch.version) {
            el.patchBadge.hidden = false;
            el.patchBadge.textContent = `Parche ${patch.version}`;
            const meta = [patch.clientVersion ? `Build ${patch.clientVersion}` : '', patch.versionDate || '', patch.source ? `Fuente: ${patch.source}` : ''].filter(Boolean);
            if (meta.length > 0) el.patchBadge.title = meta.join(' · ');
        }

        if (data.generatedAt) {
            const dt = new Date(data.generatedAt);
            el.generatedAtLabel.innerHTML = `Fuente: <code>/extraido</code> · ${esc(Number.isNaN(dt.getTime()) ? data.generatedAt : dt.toLocaleString())}`;
        }

        renderItems();
        renderCombiner();
        renderNeutrals();
        renderHeroes();
    }

    function renderItems() {
        if (!state.catalog) return;
        const q = state.itemQuery.trim().toLowerCase();
        const f = state.itemFilter;

        const filtered = (state.catalog.items || []).filter((item) => {
            if (f === 'craftable' && (!item.recipe || item.recipe.obsolete)) return false;
            if (f === 'component' && item.category !== 'component') return false;
            if (f === 'consumable' && item.category !== 'consumable') return false;
            if (q !== '') {
                if (`${item.name} ${item.id}`.toLowerCase().includes(q)) return true;
                if ((item.stats || []).some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                if (item.recipe && item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(q)))) return true;
                return false;
            }
            return true;
        });

        el.itemCountLabel.textContent = `${filtered.length} ítem${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) {
            el.itemsGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron ítems de Dota 2 con esos criterios.</div></div>';
            return;
        }

        el.itemsGrid.innerHTML = filtered.map((item) => {
            const badges = [];
            if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge text-bg-warning">❖ Combinable</span>');
            else badges.push(`<span class="badge text-bg-secondary">${esc(CATEGORY_LABELS[item.category] || item.category)}</span>`);
            if ((item.usedIn || []).length > 0) badges.push(`<span class="badge text-bg-dark border border-secondary-subtle">Usado en ${item.usedIn.length}</span>`);

            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const chips = item.recipe.paths[0].map((c) => {
                    const cItem = state.itemsById.get(c.id);
                    return `<span class="badge text-bg-dark border border-secondary-subtle d-inline-flex align-items-center gap-1 fw-normal">${renderIcon(cItem?.icon, c.name, 'sm')}${esc(c.name)}</span>`;
                }).join('<span class="text-body-secondary small">+</span>');
                const rec = item.recipe.cost > 0 ? `<span class="text-body-secondary small">+</span><span class="badge text-bg-dark border border-warning-subtle text-warning fw-normal">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>` : '';
                const alt = item.recipe.paths.length > 1 ? ` (+${item.recipe.paths.length - 1} rutas)` : '';
                recipeHtml = `<div class="p-2 rounded bg-dark border border-secondary-subtle"><div class="small text-body-secondary mb-1" style="font-size:0.72rem;">Receta${alt}</div><div class="d-flex flex-wrap align-items-center gap-1">${chips}${rec}</div></div>`;
            }

            const statsHtml = (item.stats || []).length > 0
                ? `<div class="d-flex flex-column gap-1 small">${item.stats.slice(0, 4).map((st) => `<div class="d-flex justify-content-between gap-2"><span class="text-body-secondary">${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('')}${item.stats.length > 4 ? `<div class="text-body-secondary" style="font-size:0.75rem;">+${item.stats.length - 4} más...</div>` : ''}</div>`
                : '';

            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card" data-open-item="${esc(item.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2">
                                <div class="d-flex align-items-center gap-2 min-w-0">
                                    ${renderIcon(item.icon, item.name, 'item')}
                                    <div class="min-w-0">
                                        <h3 class="h6 mb-0 fw-semibold text-truncate">${esc(item.name)}</h3>
                                        <div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(item.id)}</div>
                                    </div>
                                </div>
                                ${renderPriceStack(item)}
                            </div>
                            <div class="d-flex flex-wrap gap-1">${badges.join('')}</div>
                            ${recipeHtml}
                            ${statsHtml}
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function renderHud() {
        hud.renderSlots(state.itemsById, el.hudMainGrid, el.hudStashGrid, el.hudMainCount, el.hudStashCount, el.btnUndoCombine);

        const neutralItem = hud.state.neutral ? state.neutralsById.get(hud.state.neutral) : null;
        if (neutralItem) {
            el.hudNeutralSlotWrap.innerHTML = `
                <div class="hud-neutral-slot is-filled" title="${esc(neutralItem.name)}">
                    <button type="button" class="hud-neutral-btn" id="btnToggleNeutralPicker" title="Cambiar ítem neutral">
                        ${renderIcon(neutralItem.icon, neutralItem.name, 'slot')}
                    </button>
                    <button type="button" class="hud-slot-remove" data-clear-slot="neutral:0" title="Quitar ${esc(neutralItem.name)}">✕</button>
                    <button type="button" class="hud-neutral-info" data-open-neutral="${esc(neutralItem.id)}" title="Ver ficha">ℹ</button>
                </div>
                <div class="small text-truncate text-center mt-1" style="max-width:80px;font-size:0.7rem;" title="${esc(neutralItem.name)}">${esc(neutralItem.name)}</div>`;
        } else {
            el.hudNeutralSlotWrap.innerHTML = `
                <div class="hud-neutral-slot">
                    <button type="button" class="hud-neutral-btn" id="btnToggleNeutralPicker" title="Elegir ítem neutral">
                        <span class="fs-5">◆</span>
                    </button>
                </div>
                <div class="small text-body-secondary text-center mt-1" style="font-size:0.7rem;">Elegir</div>`;
        }

        el.neutralPickerPanel.classList.toggle('d-none', !state.neutralPickerOpen);
        if (state.neutralPickerOpen) renderNeutralPickerList();
    }

    function renderNeutralPickerList() {
        if (!state.catalog) return;
        const q = state.neutralSlotSearch.trim().toLowerCase();
        const list = (state.catalog.neutrals || []).filter((n) => !q || `${n.name} ${n.id}`.toLowerCase().includes(q)).slice(0, 60);
        el.neutralPickerList.innerHTML = list.map((n) => `
            <button type="button" class="list-group-item list-group-item-action d-flex align-items-center justify-content-between py-1 px-2 small ${hud.state.neutral === n.id ? 'active' : ''}" data-equip-neutral="${esc(n.id)}">
                <span class="d-flex align-items-center gap-2 text-truncate">${renderIcon(n.icon, n.name, 'sm')}<span class="text-truncate">${esc(n.name)}</span></span>
                <span class="badge text-bg-secondary ms-1">${n.neutralKind === 'enhancement' ? 'Enc.' : 'Art.'}</span>
            </button>`
        ).join('') || '<div class="small text-body-secondary p-2">Sin ítems neutrales coincidentes.</div>';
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

            const cost = item.totalCost || item.cost || 0;
            if (state.costFilter === 'low' && cost > 2500) continue;
            if (state.costFilter === 'mid' && (cost <= 2500 || cost > 4500)) continue;
            if (state.costFilter === 'high' && cost <= 4500) continue;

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
        el.combinerCountLabel.textContent = ownedList.length === 0
            ? `${results.length} receta${results.length === 1 ? '' : 's'}`
            : `${readyCount} lista${readyCount === 1 ? '' : 's'} · ${results.length} coincidencia${results.length === 1 ? '' : 's'}`;

        const isTree = state.viewMode === 'tree';
        el.combinerGrid.classList.toggle('d-none', isTree);
        el.combinerTreeStage.classList.toggle('d-none', !isTree);

        if (isTree) { renderTree(results, ownedCounts); return; }

        if (results.length === 0) {
            el.combinerGrid.innerHTML = `<div class="col-12"><div class="alert alert-secondary text-center">${ownedList.length > 0 ? 'Ninguna receta usa los ítems actuales de tu inventario con estos filtros.' : 'Ninguna receta coincide con los filtros seleccionados.'}</div></div>`;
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
                const reqItem = state.itemsById.get(req.id);
                return `<span class="badge border ${cls} d-inline-flex align-items-center gap-1 fw-normal">${renderIcon(reqItem?.icon, req.name, 'sm')}${mark}${esc(req.name)}</span>`;
            }).join('<span class="text-body-secondary small">+</span>');

            const recCostChip = item.recipe.cost > 0
                ? `<span class="text-body-secondary small">+</span><span class="badge text-bg-dark border border-warning-subtle text-warning fw-normal">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>`
                : '';

            const statusBadge = best.complete
                ? '<span class="badge text-bg-success">✓ ¡Lista para combinar!</span>'
                : (ownedList.length > 0 && best.matched.length > 0
                    ? `<span class="badge text-bg-warning">${best.matched.length}/${best.total} piezas (${pct}%)</span>`
                    : `<span class="badge text-bg-secondary">${best.total} piezas</span>`);

            const depth = C.getRecipeDepth(item.id, state.itemsById);
            const genHint = depth >= 3 ? `<span class="badge text-bg-primary">${depth} gen.</span>` : '';
            const combineCls = best.complete ? 'btn btn-sm btn-success fw-semibold' : 'btn btn-sm btn-outline-warning';
            const combineLbl = best.complete ? '⚡ Combinar' : (best.matched.length > 0 ? '⚒ Armar (reemplazar)' : '+ Equipar');

            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card ${best.complete ? 'is-ready' : ''}" data-open-item="${esc(item.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2">
                                <div class="d-flex align-items-center gap-2 min-w-0">
                                    ${renderIcon(item.icon, item.name, 'item')}
                                    <div class="min-w-0">
                                        <h3 class="h6 mb-0 fw-semibold text-truncate">${esc(item.name)}</h3>
                                        <div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(item.id)}</div>
                                    </div>
                                </div>
                                ${renderPriceStack(item)}
                            </div>
                            <div class="d-flex flex-wrap gap-1">${statusBadge}${genHint}</div>
                            ${ownedList.length > 0 && best.matched.length > 0 ? `<div class="progress" style="height:5px;"><div class="progress-bar ${best.complete ? 'bg-success' : 'bg-warning'}" style="width:${pct}%"></div></div>` : ''}
                            <div class="d-flex flex-wrap align-items-center gap-1">${chips}${recCostChip}</div>
                            <div class="d-flex align-items-center justify-content-between gap-2 pt-2 mt-auto border-top">
                                <button type="button" class="${combineCls}" data-combine-item="${esc(item.id)}" data-combine-path="${best.pathIdx}" data-stop-card="1">${combineLbl}</button>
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
        setBtnGroupValue(el.combinerViewToggle, 'view', 'tree');
        renderCombiner();
    }

    function renderTree(results, ownedCounts) {
        const ownedList = hud.getOwnedList();
        if (results.length === 0 && !state.treeFocusId) {
            el.treeRootSelect.innerHTML = '<option value="">Sin recetas coincidentes</option>';
            el.treePathBar.classList.add('d-none');
            el.treeCanvas.innerHTML = '<div class="alert alert-secondary">Ninguna receta coincide con los filtros actuales.</div>';
            return;
        }

        const resultIds = new Set(results.map((r) => r.item.id));
        const exists = state.treeFocusId && state.itemsById.has(state.treeFocusId);
        if (!exists || (results.length > 0 && !resultIds.has(state.treeFocusId) && state.itemsById.get(state.treeFocusId).recipe)) {
            const pref = results.find((r) => r.item.id === 'item_greater_crit') || results[0];
            state.treeFocusId = pref ? pref.item.id : state.treeFocusId;
            state.treePathIdx = 0;
        }

        const opts = results.map(({ item, best }) => {
            const d = C.getRecipeDepth(item.id, state.itemsById);
            const m = ownedList.length > 0 ? (best.complete ? ' ✓ Lista' : ` (${best.matched.length}/${best.total})`) : '';
            return `<option value="${esc(item.id)}"${item.id === state.treeFocusId ? ' selected' : ''}>${esc(item.name)}${d >= 3 ? ` [${d} gen.]` : ''}${m}</option>`;
        }).join('');

        let selectHtml = '';
        if (state.treeFocusId && !resultIds.has(state.treeFocusId) && state.itemsById.has(state.treeFocusId)) {
            const f = state.itemsById.get(state.treeFocusId);
            selectHtml += `<optgroup label="Nodo enfocado"><option value="${esc(f.id)}" selected>${esc(f.name)}</option></optgroup>`;
        }
        if (opts) selectHtml += `<optgroup label="⚔ Recetas Dota 2 (${results.length})">${opts}</optgroup>`;
        el.treeRootSelect.innerHTML = selectHtml || '<option value="">Sin recetas</option>';

        const focal = state.itemsById.get(state.treeFocusId);
        if (!focal) return;

        const paths = (focal.recipe && !focal.recipe.obsolete) ? focal.recipe.paths : [];
        if (state.treePathIdx >= paths.length) state.treePathIdx = 0;
        if (paths.length > 1) {
            el.treePathBar.classList.remove('d-none');
            el.treePathBar.innerHTML = `<span>Rutas alternativas para <strong>${esc(focal.name)}</strong>:</span><div class="btn-group btn-group-sm">` +
                paths.map((p, idx) => `<button type="button" class="btn ${idx === state.treePathIdx ? 'btn-warning' : 'btn-outline-secondary'}" data-gtree-path="${idx}" title="${esc(p.map((c) => c.name).join(' + '))}">Ruta #${idx + 1}</button>`).join('') +
                '</div>';
        } else {
            el.treePathBar.classList.add('d-none');
        }

        let evolvedHtml = '';
        if ((focal.usedIn || []).length > 0) {
            evolvedHtml = `
                <div class="text-center mb-2">
                    <div class="small text-body-secondary text-uppercase fw-semibold mb-1" style="font-size:0.72rem;">▲ Evoluciona en (${focal.usedIn.length})</div>
                    <div class="d-flex flex-wrap justify-content-center gap-2">${focal.usedIn.map((u) => {
                        const up = state.itemsById.get(u.id);
                        return `
                            <div class="card bg-body-tertiary border-warning-subtle gtree-node-card p-2 text-start" data-focus-tree="${esc(u.id)}">
                                <div class="d-flex align-items-center justify-content-between gap-2">
                                    <div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(up?.icon, u.name, 'tree')}<span class="small fw-semibold text-truncate">${esc(u.name)}</span></div>
                                    <button type="button" class="btn btn-sm btn-outline-info py-0 px-1 gtree-info-btn" data-open-item="${esc(u.id)}" title="Ver ficha">ℹ</button>
                                </div>
                            </div>`;
                    }).join('')}</div>
                    <div class="gtree-stem-up" aria-hidden="true"></div>
                </div>`;
        }

        const remOwned = { ...ownedCounts };
        const tree = C.buildRecipeTree(focal.id, state.itemsById);

        function renderBranch(node, isFocal, pathIdx) {
            const obj = state.itemsById.get(node.id);
            const hasRec = node.paths && node.paths.length > 0;
            let ownedMatch = false;
            if (!isFocal && (remOwned[node.id] || 0) > 0) { remOwned[node.id]--; ownedMatch = true; }

            const borderCls = ownedMatch ? 'border-success' : (hasRec ? 'border-warning' : 'border-secondary');
            const badges = [hasRec ? '<span class="badge text-bg-warning">❖</span>' : '<span class="badge text-bg-secondary">Base</span>'];
            if (ownedMatch) badges.push('<span class="badge text-bg-success">✓</span>');
            const cost = obj?.totalCost || node.cost || 0;
            if (cost > 0) badges.push(`<span class="badge text-bg-dark border border-secondary-subtle">${cost.toLocaleString('es-ES')}g</span>`);

            const activePath = hasRec ? (node.paths[pathIdx] || node.paths[0]) : [];
            const recPill = (hasRec && node.recipeCost > 0) ? `<span class="badge text-bg-dark border border-warning-subtle text-warning mt-1">📜 + Receta ${node.recipeCost.toLocaleString('es-ES')}g</span>` : '';
            const kids = activePath.length > 0 ? `<div class="gtree-children">${activePath.map((ch) => `<div class="gtree-child">${renderBranch(ch, false, 0)}</div>`).join('')}</div>` : '';

            return `
                <div class="gtree-branch">
                    <div class="card bg-body-tertiary ${borderCls} gtree-node-card ${isFocal ? 'is-focal' : ''} p-2" ${isFocal ? `data-open-item="${esc(node.id)}"` : `data-focus-tree="${esc(node.id)}"`}>
                        <div class="d-flex align-items-center justify-content-between gap-2 mb-1">
                            <div class="d-flex align-items-center gap-2 min-w-0">${renderIcon(obj?.icon, node.name, 'tree')}<span class="small fw-semibold text-truncate">${esc(node.name)}</span></div>
                            <button type="button" class="btn btn-sm btn-outline-info py-0 px-1 gtree-info-btn" data-open-item="${esc(node.id)}" title="Ver ficha">ℹ</button>
                        </div>
                        <div class="d-flex flex-wrap gap-1">${badges.join('')}</div>
                    </div>
                    ${recPill}
                    ${kids}
                </div>`;
        }

        el.treeCanvas.innerHTML = evolvedHtml + renderBranch(tree, true, state.treePathIdx);
        applyZoom();
    }

    function applyZoom() {
        el.treeCanvas.style.transform = `scale(${state.treeZoom})`;
        el.btnTreeZoomReset.textContent = `${Math.round(state.treeZoom * 100)}%`;
    }

    function renderNeutrals() {
        if (!state.catalog) return;
        const q = state.neutralQuery.trim().toLowerCase();
        const filtered = (state.catalog.neutrals || []).filter((n) => {
            if (state.neutralKind !== 'all' && n.neutralKind !== state.neutralKind) return false;
            if (state.neutralTier !== 'all') {
                const tNum = Number(state.neutralTier);
                const tList = Array.isArray(n.tiers) && n.tiers.length > 0 ? n.tiers : (n.tier ? [n.tier] : []);
                if (!tList.includes(tNum)) return false;
            }
            if (q !== '') {
                if (`${n.name} ${n.id} ${n.notes || ''}`.toLowerCase().includes(q)) return true;
                if ((n.stats || []).some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                return false;
            }
            return true;
        });

        el.neutralCountLabel.textContent = `${filtered.length} ítem${filtered.length === 1 ? '' : 's'} neutral${filtered.length === 1 ? '' : 'es'}`;
        if (filtered.length === 0) {
            el.neutralsGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron ítems neutrales.</div></div>';
            return;
        }

        el.neutralsGrid.innerHTML = filtered.map((n) => {
            const badges = [
                n.neutralKind === 'enhancement'
                    ? '<span class="badge text-bg-primary">✦ Encantamiento</span>'
                    : '<span class="badge text-bg-info">◆ Artefacto Neutral</span>',
            ];
            const tList = Array.isArray(n.tiers) && n.tiers.length > 0 ? n.tiers : (n.tier ? [n.tier] : []);
            if (tList.length === 1) badges.push(`<span class="badge text-bg-warning">Tier ${tList[0]}</span>`);
            else if (tList.length > 1) badges.push(`<span class="badge text-bg-warning">T${tList[0]}–T${tList[tList.length - 1]}</span>`);
            if (n.cooldown) badges.push(`<span class="badge text-bg-secondary">CD ${esc(n.cooldown)}s</span>`);

            const statsRows = (n.stats || []).slice(0, 4).map((st) => `<div class="d-flex justify-content-between gap-2 small"><span class="text-body-secondary">${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('');
            const eq = hud.state.neutral === n.id;

            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card ${eq ? 'is-crafted' : ''}" data-open-neutral="${esc(n.id)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex align-items-center gap-2">
                                ${renderIcon(n.icon, n.name, 'item')}
                                <div class="min-w-0">
                                    <h3 class="h6 mb-0 fw-semibold text-truncate">${esc(n.name)}</h3>
                                    <div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(n.id)}</div>
                                </div>
                            </div>
                            <div class="d-flex flex-wrap gap-1">${badges.join('')}</div>
                            <div class="d-flex flex-column gap-1">${statsRows}</div>
                            <div class="pt-2 mt-auto border-top">
                                <button type="button" class="btn btn-sm w-100 ${eq ? 'btn-success' : 'btn-outline-secondary'}" data-equip-neutral-tab="${esc(n.id)}" data-stop-card="1">
                                    ${eq ? '✓ Equipado en Combinador' : '◆ Equipar en Combinador'}
                                </button>
                            </div>
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function renderHeroes() {
        if (!state.catalog) return;
        const q = state.heroQuery.trim().toLowerCase();
        const attr = state.heroAttrFilter;

        const filtered = (state.catalog.heroes || []).filter((h) => {
            if (attr !== 'all') {
                if (attr === 'Melee' || attr === 'Ranged') { if (h.attackType !== attr) return false; }
                else if (h.primaryAttr !== attr) return false;
            }
            if (!q) return true;
            if (`${h.name} ${h.shortId} ${h.id}`.toLowerCase().includes(q)) return true;
            if ((h.roles || []).some((r) => r.toLowerCase().includes(q))) return true;
            return false;
        });

        el.heroCountLabel.textContent = `${filtered.length} héroe${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) {
            el.heroesGrid.innerHTML = '<div class="col-12"><div class="alert alert-secondary text-center">No se encontraron héroes.</div></div>';
            return;
        }

        el.heroesGrid.innerHTML = filtered.map((h) => {
            const attrLabel = ATTR_LABELS[h.primaryAttr] || h.primaryAttr || 'Universal';
            const attrCls = ATTR_BADGES[h.primaryAttr] || 'text-bg-secondary';
            const sub = (h.baseStr !== null && h.baseAgi !== null && h.baseInt !== null)
                ? `STR ${h.baseStr} · AGI ${h.baseAgi} · INT ${h.baseInt}${h.moveSpeed ? ` · MS ${h.moveSpeed}` : ''}`
                : ((h.roles || []).length > 0 ? h.roles.slice(0, 4).join(' · ') : `Héroe de Dota 2 (${attrLabel} · ${h.attackType})`);

            return `
                <div class="col">
                    <article class="card h-100 bg-body-tertiary cb-card" data-open-hero="${esc(h.shortId)}">
                        <div class="card-body d-flex flex-column gap-2 p-3">
                            <div class="d-flex justify-content-between align-items-start gap-2">
                                <div class="d-flex align-items-center gap-2 min-w-0">
                                    ${renderIcon(h.icon, h.name, 'hero')}
                                    <div class="min-w-0">
                                        <h3 class="h6 mb-0 fw-semibold text-truncate">${esc(h.name)}</h3>
                                        <div class="small text-body-secondary text-truncate" style="font-size:0.74rem;">${esc(h.id)}</div>
                                    </div>
                                </div>
                                <span class="badge ${attrCls}">${esc(attrLabel)}</span>
                            </div>
                            <div class="d-flex flex-wrap gap-1">
                                <span class="badge text-bg-secondary">${esc(h.attackType)}</span>
                                ${(h.roles || []).slice(0, 3).map((r) => `<span class="badge text-bg-dark border border-secondary-subtle fw-normal">${esc(r)}</span>`).join('')}
                            </div>
                            <div class="small text-body-secondary mt-auto">${esc(sub)}</div>
                        </div>
                    </article>
                </div>`;
        }).join('');
    }

    function renderItemDrawer(itemId, { els, setIcon }) {
        const item = state.itemsById.get(itemId);
        if (!item) return;

        setIcon(item.icon, item.name, 'item');
        els.title.textContent = item.name;
        els.rawId.textContent = item.id;

        const badges = [];
        if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge text-bg-warning">❖ Combinable</span>');
        if (item.quality) badges.push(`<span class="badge text-bg-secondary">${esc(item.quality)}</span>`);
        els.badges.innerHTML = badges.join('');

        const sections = [];
        const meta = [];
        const total = item.totalCost || item.cost || 0;
        if (total > 0) meta.push(['Costo Total', `${total.toLocaleString('es-ES')}g`]);
        if (item.recipe && !item.recipe.obsolete) meta.push(['Costo Receta', `${item.recipe.cost.toLocaleString('es-ES')}g`]);
        if (item.cooldown) meta.push(['Cooldown', `${item.cooldown}s`]);
        if (item.manaCost) meta.push(['Maná', item.manaCost]);
        if (item.castRange) meta.push(['Rango', item.castRange]);
        if ((item.behavior || []).length > 0) meta.push(['Tipo', item.behavior.slice(0, 2).join(', ')]);
        if (meta.length > 0) {
            sections.push(`<div class="row row-cols-2 row-cols-sm-3 g-2">${meta.map(([k, v]) => `<div class="col"><div class="p-2 rounded bg-dark border border-secondary-subtle"><div class="small text-body-secondary" style="font-size:0.72rem;">${esc(k)}</div><div class="fw-semibold small">${esc(v)}</div></div></div>`).join('')}</div>`);
        }

        if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
            const tree = C.buildRecipeTree(item.id, state.itemsById);
            const pathTabs = tree.paths.length > 1
                ? `<div class="btn-group btn-group-sm mb-2">${tree.paths.map((_, idx) => `<button type="button" class="btn ${idx === state.simRecipePathIdx ? 'btn-warning' : 'btn-outline-secondary'}" data-recipe-path="${idx}">Ruta #${idx + 1}</button>`).join('')}</div>`
                : '';
            sections.push(`
                <section>
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <h3 class="h6 fw-bold mb-0">❖ Árbol de Combinación</h3>
                        <button type="button" class="btn btn-sm btn-outline-warning" data-open-tree="${esc(item.id)}">🌳 Ver Árbol</button>
                    </div>
                    ${pathTabs}
                    ${C.renderDrawerTreeHtml(tree, state.itemsById, true, state.simRecipePathIdx)}
                </section>`);
        }

        if ((item.usedIn || []).length > 0) {
            const chips = item.usedIn.map((u) => `<button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" data-open-item="${esc(u.id)}">${renderIcon(state.itemsById.get(u.id)?.icon, u.name, 'sm')}<span>${esc(u.name)}</span>${u.recipeCost > 0 ? `<span class="text-warning small">(${u.recipeCost}g)</span>` : ''}</button>`).join('');
            const treeBtn = (!item.recipe || item.recipe.obsolete) ? `<button type="button" class="btn btn-sm btn-outline-warning" data-open-tree="${esc(item.id)}">🌳 Ver Árbol</button>` : '';
            sections.push(`<section><div class="d-flex justify-content-between align-items-center mb-2"><h3 class="h6 fw-bold mb-0">Se usa para combinar en (${item.usedIn.length})</h3>${treeBtn}</div><div class="d-flex flex-wrap gap-1">${chips}</div></section>`);
        }

        const descHtml = renderDescriptionHtml(item);
        const rows = (item.stats || []).map((st) => `<tr><td class="text-body-secondary">${esc(st.label)}</td><td class="text-end fw-semibold">${esc(st.raw)}</td></tr>`).join('');
        if (rows || descHtml) {
            sections.push(`<section><h3 class="h6 fw-bold mb-2">Características</h3>${descHtml}${rows ? `<table class="table table-dark table-sm table-hover mb-0"><tbody>${rows}</tbody></table>` : ''}</section>`);
        }

        els.body.innerHTML = sections.join('');
    }

    function renderNeutralDrawer(neutralId, { els, setIcon }) {
        const n = state.neutralsById.get(neutralId);
        if (!n) return;
        setIcon(n.icon, n.name, 'item');
        els.title.textContent = n.name;
        els.rawId.textContent = n.id;
        els.badges.innerHTML = (n.neutralKind === 'enhancement' ? '<span class="badge text-bg-primary">✦ Encantamiento Neutral</span>' : '<span class="badge text-bg-info">◆ Artefacto Neutral</span>') + (n.tier ? ` <span class="badge text-bg-warning">Tier ${n.tier}</span>` : '');

        const eq = hud.state.neutral === n.id;
        const sections = [`<button type="button" class="btn btn-sm ${eq ? 'btn-success' : 'btn-outline-warning'}" data-equip-neutral-tab="${esc(n.id)}">${eq ? '✓ Equipado en el slot Neutral' : '◆ Equipar en el slot Neutral'}</button>`];
        const descHtml = renderDescriptionHtml(n);
        const rows = (n.stats || []).map((st) => `<tr><td class="text-body-secondary">${esc(st.label)}</td><td class="text-end fw-semibold">${esc(st.raw)}</td></tr>`).join('');
        sections.push(`<section><h3 class="h6 fw-bold mb-2">Características</h3>${descHtml}${rows ? `<table class="table table-dark table-sm mb-0"><tbody>${rows}</tbody></table>` : ''}</section>`);
        els.body.innerHTML = sections.join('');
    }

    function renderHeroDrawer(shortId, { els, setIcon }) {
        const h = state.heroesById.get(shortId);
        if (!h) return;
        setIcon(h.icon, h.name, 'hero');
        els.title.textContent = h.name;
        els.rawId.textContent = h.id;
        els.badges.innerHTML = `<span class="badge ${ATTR_BADGES[h.primaryAttr] || 'text-bg-secondary'}">${esc(ATTR_LABELS[h.primaryAttr] || h.primaryAttr)}</span> <span class="badge text-bg-secondary">${esc(h.attackType)}</span>`;

        const sections = [];
        const meta = [];
        if (h.baseStr !== null) meta.push(['Fuerza', h.strGain !== null ? `${h.baseStr} (+${h.strGain})` : `${h.baseStr}`]);
        if (h.baseAgi !== null) meta.push(['Agilidad', h.agiGain !== null ? `${h.baseAgi} (+${h.agiGain})` : `${h.baseAgi}`]);
        if (h.baseInt !== null) meta.push(['Inteligencia', h.intGain !== null ? `${h.baseInt} (+${h.intGain})` : `${h.baseInt}`]);
        if (h.moveSpeed !== null) meta.push(['Velocidad', h.moveSpeed]);
        if (h.armor !== null) meta.push(['Armadura base', h.armor]);
        if (h.attackRange !== null) meta.push(['Rango de ataque', h.attackRange]);
        if (h.attackMin !== null && h.attackMax !== null) meta.push(['Daño base', `${h.attackMin}–${h.attackMax}`]);
        if (h.complexity !== null) meta.push(['Complejidad', `${h.complexity} / 3`]);
        if (meta.length > 0) sections.push(`<div class="row row-cols-2 row-cols-sm-3 g-2">${meta.map(([k, v]) => `<div class="col"><div class="p-2 rounded bg-dark border border-secondary-subtle"><div class="small text-body-secondary">${esc(k)}</div><div class="fw-semibold">${esc(v)}</div></div></div>`).join('')}</div>`);
        if ((h.roles || []).length > 0) sections.push(`<section><h3 class="h6 fw-bold mb-2">Roles</h3><div class="d-flex flex-wrap gap-1">${h.roles.map((r) => `<span class="badge text-bg-info">${esc(r)}</span>`).join('')}</div></section>`);
        if (h.source === 'roster') sections.push('<div class="alert alert-secondary small mb-0">Ejecuta <code>scripts/dota2/sync-dota2.ps1 -FromDota</code> o sube <code>npc_heroes.txt</code> e íconos en <code>/admin/update</code> para ver estadísticas base, roles e íconos completos de todos los héroes.</div>');
        els.body.innerHTML = sections.join('');
    }

    function bindEvents() {
        document.querySelectorAll('.nav-link[data-tab]').forEach((btn) => btn.addEventListener('click', () => C.setActiveTab(btn.dataset.tab)));
        document.querySelectorAll('[data-jump-tab]').forEach((card) => {
            card.addEventListener('click', () => {
                C.setActiveTab(card.dataset.jumpTab);
                if (card.dataset.jumpTab === 'items' && card.dataset.jumpFilter) {
                    state.itemFilter = card.dataset.jumpFilter;
                    setBtnGroupValue(el.itemCategoryPills, 'filter', state.itemFilter);
                    renderItems();
                }
            });
        });

        el.btnRefresh.addEventListener('click', () => loadCatalog(true));
        el.itemSearch.addEventListener('input', (e) => { state.itemQuery = e.target.value; renderItems(); });
        el.itemCategoryPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.itemFilter = b.dataset.filter; setBtnGroupActive(el.itemCategoryPills, b); renderItems(); });

        el.componentSearch.addEventListener('input', (e) => { state.componentQuery = e.target.value; renderCombiner(); });
        el.combinerRecipeSearch.addEventListener('input', (e) => { state.recipeQuery = e.target.value; renderCombiner(); });
        el.btnUndoCombine.addEventListener('click', () => { if (hud.undo()) { hud.showFeedback(el.combinerFeedback, '↩ Último cambio deshecho.', 'info'); renderCombiner(); renderNeutrals(); } });
        el.btnClearComponents.addEventListener('click', () => { if (hud.clearAll()) { hud.showFeedback(el.combinerFeedback, 'Inventario limpiado.', 'info'); renderCombiner(); renderNeutrals(); } });
        el.componentPicker.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-owned]');
            if (!btn) return;
            const res = hud.addItem(btn.dataset.addOwned, false);
            if (!res.ok) hud.showFeedback(el.combinerFeedback, 'Inventario (6/6) y Stash (3/3) llenos.', 'warn');
            else if (res.zone === 'stash') hud.showFeedback(el.combinerFeedback, `${state.itemsById.get(btn.dataset.addOwned)?.name || btn.dataset.addOwned} agregado al Stash.`, 'info');
            renderCombiner();
        });

        el.btnCloseNeutralPicker.addEventListener('click', () => { state.neutralPickerOpen = false; el.neutralPickerPanel.classList.add('d-none'); });
        el.neutralSlotSearch.addEventListener('input', (e) => { state.neutralSlotSearch = e.target.value; renderNeutralPickerList(); });
        el.neutralPickerList.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-equip-neutral]');
            if (!btn) return;
            const nId = btn.dataset.equipNeutral;
            hud.setNeutral(nId);
            state.neutralPickerOpen = false;
            hud.showFeedback(el.combinerFeedback, `◆ Neutral equipado: ${state.neutralsById.get(nId)?.name || nId}`, 'ok');
            renderCombiner();
            renderNeutrals();
        });

        el.combinerMatchPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.matchFilter = b.dataset.match; setBtnGroupActive(el.combinerMatchPills, b); renderCombiner(); });
        el.combinerCostPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.costFilter = b.dataset.cost; setBtnGroupActive(el.combinerCostPills, b); renderCombiner(); });
        el.combinerViewToggle.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.viewMode = b.dataset.view; setBtnGroupActive(el.combinerViewToggle, b); renderCombiner(); });
        el.treeRootSelect.addEventListener('change', (e) => { if (e.target.value) { state.treeFocusId = e.target.value; state.treePathIdx = 0; renderCombiner(); } });
        el.btnTreeZoomOut.addEventListener('click', () => { state.treeZoom = Math.max(0.55, Number((state.treeZoom - 0.1).toFixed(2))); applyZoom(); });
        el.btnTreeZoomReset.addEventListener('click', () => { state.treeZoom = 1; applyZoom(); });
        el.btnTreeZoomIn.addEventListener('click', () => { state.treeZoom = Math.min(1.4, Number((state.treeZoom + 0.1).toFixed(2))); applyZoom(); });
        el.btnTreeOpenDrawer.addEventListener('click', () => { if (state.treeFocusId) drawer.open({ type: 'item', id: state.treeFocusId }); });

        el.neutralSearch.addEventListener('input', (e) => { state.neutralQuery = e.target.value; renderNeutrals(); });
        el.neutralKindPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.neutralKind = b.dataset.kind; setBtnGroupActive(el.neutralKindPills, b); renderNeutrals(); });
        el.neutralTierPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.neutralTier = b.dataset.tier; setBtnGroupActive(el.neutralTierPills, b); renderNeutrals(); });

        el.heroSearch.addEventListener('input', (e) => { state.heroQuery = e.target.value; renderHeroes(); });
        el.heroAttrPills.addEventListener('click', (e) => { const b = e.target.closest('button.btn'); if (!b) return; state.heroAttrFilter = b.dataset.attr; setBtnGroupActive(el.heroAttrPills, b); renderHeroes(); });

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
            if (clearBtn) { e.stopPropagation(); const [z, i] = clearBtn.dataset.clearSlot.split(':'); hud.clearSlot(z, Number(i)); renderCombiner(); renderNeutrals(); return; }
            if (e.target.closest('#btnToggleNeutralPicker')) { e.stopPropagation(); state.neutralPickerOpen = !state.neutralPickerOpen; el.neutralPickerPanel.classList.toggle('d-none', !state.neutralPickerOpen); if (state.neutralPickerOpen) { renderNeutralPickerList(); el.neutralSlotSearch.focus(); } return; }
            const eqTab = e.target.closest('[data-equip-neutral-tab]');
            if (eqTab) { e.stopPropagation(); const id = eqTab.dataset.equipNeutralTab; hud.setNeutral(hud.state.neutral === id ? null : id); renderNeutrals(); renderCombiner(); if (drawer.getCurrent()?.type === 'neutral') drawer.rerender(); return; }
            const openTree = e.target.closest('[data-open-tree]');
            if (openTree) { e.stopPropagation(); openInTree(openTree.dataset.openTree); return; }
            if (e.target.closest('[data-stop-card]')) return;
            const recPath = e.target.closest('[data-recipe-path]');
            if (recPath) { state.simRecipePathIdx = Number(recPath.dataset.recipePath); drawer.rerender(); return; }
            const gPath = e.target.closest('[data-gtree-path]');
            if (gPath) { state.treePathIdx = Number(gPath.dataset.gtreePath); renderCombiner(); return; }
            const info = e.target.closest('.gtree-info-btn[data-open-item]');
            if (info) { e.stopPropagation(); state.simRecipePathIdx = 0; drawer.open({ type: 'item', id: info.dataset.openItem }); return; }
            const focus = e.target.closest('[data-focus-tree]');
            if (focus) { state.treeFocusId = focus.dataset.focusTree; state.treePathIdx = 0; renderCombiner(); return; }
            const openN = e.target.closest('[data-open-neutral]');
            if (openN) { drawer.open({ type: 'neutral', id: openN.dataset.openNeutral }); return; }
            const openI = e.target.closest('[data-open-item]');
            if (openI) { state.simRecipePathIdx = 0; drawer.open({ type: 'item', id: openI.dataset.openItem }); return; }
            const openH = e.target.closest('[data-open-hero]');
            if (openH) { drawer.open({ type: 'hero', id: openH.dataset.openHero }); }
        });
    }

    bindEvents();
    loadCatalog(false);
})();
