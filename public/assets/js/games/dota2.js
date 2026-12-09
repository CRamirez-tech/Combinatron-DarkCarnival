/**
 * Dota 2 Base Frontend Module (/games/dota2)
 * Handles base shop items, 6+3+Neutral HUD combiner, Neutral Items tab, Dota 2 Heroes, and Patch badge.
 */
(() => {
    'use strict';

    const C = window.CombinatronCore;
    const { esc, renderIcon, renderPriceStack, renderDescriptionHtml } = C;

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
        state.simRecipePathIdx = 0;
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
        el.neutralTierPills.hidden = !s.hasNeutralTiers;

        const patch = data.patch || null;
        if (el.patchBadge && patch && patch.version) {
            el.patchBadge.hidden = false;
            el.patchBadge.textContent = `Parche ${patch.version}`;
            const meta = [
                patch.clientVersion ? `Build ${patch.clientVersion}` : '',
                patch.versionDate || '',
                patch.source ? `Fuente: ${patch.source}` : '',
            ].filter(Boolean);
            if (meta.length > 0) el.patchBadge.title = meta.join(' · ');
        }

        if (data.generatedAt) {
            const dt = new Date(data.generatedAt);
            const fmt = Number.isNaN(dt.getTime()) ? data.generatedAt : dt.toLocaleString();
            el.generatedAtLabel.innerHTML = `Fuente: <code>/extraido</code> · ${esc(fmt)}`;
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
            el.itemsGrid.innerHTML = '<div class="empty-state">No se encontraron ítems de Dota 2 con esos criterios.</div>';
            return;
        }

        el.itemsGrid.innerHTML = filtered.map((item) => {
            const badges = [];
            if (item.recipe && !item.recipe.obsolete) {
                badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
            } else {
                badges.push(`<span class="badge badge-${esc(item.category)}">${esc(CATEGORY_LABELS[item.category] || item.category)}</span>`);
            }
            if ((item.usedIn || []).length > 0) {
                badges.push(`<span class="badge badge-component">Usado en ${item.usedIn.length}</span>`);
            }

            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const chips = item.recipe.paths[0].map((c) => {
                    const cItem = state.itemsById.get(c.id);
                    return `<span class="formula-chip">${renderIcon(cItem?.icon, c.name, 'sm')}${esc(c.name)}</span>`;
                }).join('<span class="formula-plus">+</span>');
                const rec = item.recipe.cost > 0 ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>` : '';
                const alt = item.recipe.paths.length > 1 ? ` <span class="card-subtitle">(+${item.recipe.paths.length - 1} rutas)</span>` : '';
                recipeHtml = `<div class="recipe-preview"><div class="recipe-preview-label">Receta${alt}</div><div class="formula-chips">${chips}${rec}</div></div>`;
            }

            const statsHtml = (item.stats || []).length > 0
                ? `<div class="stat-mini-list">${item.stats.slice(0, 4).map((st) => `<div class="stat-mini-row"><span>${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('')}${item.stats.length > 4 ? `<div class="card-subtitle">+${item.stats.length - 4} más...</div>` : ''}</div>`
                : '';

            return `
                <article class="card" data-open-item="${esc(item.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(item.icon, item.name, 'item')}
                            <div>
                                <h3 class="card-title">${esc(item.name)}</h3>
                                <div class="card-subtitle">${esc(item.id)}</div>
                            </div>
                        </div>
                        ${renderPriceStack(item)}
                    </div>
                    <div class="badges">${badges.join('')}</div>
                    ${recipeHtml}
                    ${statsHtml}
                </article>`;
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
                <div class="hud-neutral-caption" title="${esc(neutralItem.name)}">${esc(neutralItem.name)}</div>`;
        } else {
            el.hudNeutralSlotWrap.innerHTML = `
                <div class="hud-neutral-slot is-empty">
                    <button type="button" class="hud-neutral-btn" id="btnToggleNeutralPicker" title="Elegir ítem neutral">
                        <span class="hud-neutral-glyph">◆</span>
                    </button>
                </div>
                <div class="hud-neutral-caption muted-text">Elegir neutral</div>`;
        }

        el.neutralPickerPanel.hidden = !state.neutralPickerOpen;
        if (state.neutralPickerOpen) renderNeutralPickerList();
    }

    function renderNeutralPickerList() {
        if (!state.catalog) return;
        const q = state.neutralSlotSearch.trim().toLowerCase();
        const list = (state.catalog.neutrals || []).filter((n) => !q || `${n.name} ${n.id}`.toLowerCase().includes(q)).slice(0, 60);
        el.neutralPickerList.innerHTML = list.map((n) => `
            <button type="button" class="picker-item ${hud.state.neutral === n.id ? 'is-selected' : ''}" data-equip-neutral="${esc(n.id)}">
                <span class="picker-item-left">${renderIcon(n.icon, n.name, 'sm')}<span>${esc(n.name)}</span></span>
                <span class="picker-count">${n.neutralKind === 'enhancement' ? 'Encant.' : 'Artefacto'}</span>
            </button>`
        ).join('') || '<div class="empty-hint">Sin ítems neutrales coincidentes.</div>';
    }

    function renderCombiner() {
        if (!state.catalog) return;
        renderHud();

        const cq = state.componentQuery.trim().toLowerCase();
        const comps = (state.catalog.recipeComponents || []).filter((c) => !cq || `${c.name} ${c.id}`.toLowerCase().includes(cq));
        el.componentPicker.innerHTML = comps.map((c) => `
            <button type="button" class="picker-item" data-add-owned="${esc(c.id)}">
                <span class="picker-item-left">${renderIcon(c.icon, c.name, 'sm')}<span>+ ${esc(c.name)}</span></span>
                <span class="picker-count">en ${c.usedInCount} receta${c.usedInCount === 1 ? '' : 's'}</span>
            </button>`
        ).join('') || '<div class="empty-hint">No hay componentes que coincidan.</div>';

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
            : `${readyCount} lista${readyCount === 1 ? '' : 's'} para combinar · ${results.length} coincidencia${results.length === 1 ? '' : 's'}`;

        const isTree = state.viewMode === 'tree';
        el.combinerGrid.hidden = isTree;
        el.combinerTreeStage.hidden = !isTree;

        if (isTree) {
            renderTree(results, ownedCounts);
            return;
        }

        if (results.length === 0) {
            el.combinerGrid.innerHTML = ownedList.length > 0
                ? '<div class="empty-state">Ninguna receta usa los ítems actuales de tu inventario con estos filtros.</div>'
                : '<div class="empty-state">Ninguna receta coincide con los filtros seleccionados.</div>';
            return;
        }

        el.combinerGrid.innerHTML = results.map(({ item, best }) => {
            const pct = Math.round(best.progress * 100);
            const temp = { ...ownedCounts };
            const chips = best.path.map((req) => {
                let has = false;
                if ((temp[req.id] || 0) > 0) {
                    temp[req.id]--;
                    has = true;
                }
                const cls = ownedList.length === 0 ? '' : (has ? 'have' : 'missing');
                const mark = ownedList.length === 0 ? '' : (has ? '✓ ' : '○ ');
                const reqItem = state.itemsById.get(req.id);
                return `<span class="formula-chip ${cls}">${renderIcon(reqItem?.icon, req.name, 'sm')}${mark}${esc(req.name)}</span>`;
            }).join('<span class="formula-plus">+</span>');

            const recCostChip = item.recipe.cost > 0
                ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>`
                : '';

            const statusBadge = best.complete
                ? '<span class="badge badge-stat">✓ ¡Lista para combinar!</span>'
                : (ownedList.length > 0 && best.matched.length > 0
                    ? `<span class="badge badge-craftable">${best.matched.length}/${best.total} piezas (${pct}%)</span>`
                    : `<span class="badge badge-craftable">${best.total} piezas</span>`);

            const depth = C.getRecipeDepth(item.id, state.itemsById);
            const genHint = depth >= 3 ? `<span class="badge badge-Souvenir">${depth} generaciones</span>` : '';
            const combineCls = best.complete ? 'btn btn-sm btn-combine-ready' : 'btn btn-sm btn-combine-action';
            const combineLbl = best.complete
                ? '⚡ Combinar en inventario'
                : (best.matched.length > 0 ? '⚒ Armar (reemplazar piezas)' : '+ Poner en inventario');

            return `
                <article class="combo-card ${best.complete ? 'ready' : ''}" data-open-item="${esc(item.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(item.icon, item.name, 'item')}
                            <div>
                                <h3 class="card-title">${esc(item.name)}</h3>
                                <div class="card-subtitle">${esc(item.id)}</div>
                            </div>
                        </div>
                        ${renderPriceStack(item)}
                    </div>
                    <div class="badges">${statusBadge}${genHint}</div>
                    ${ownedList.length > 0 && best.matched.length > 0 ? `<div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
                    <div class="formula-chips">${chips}${recCostChip}</div>
                    <div class="combo-card-footer">
                        <div class="combo-card-footer-left">
                            <button type="button" class="${combineCls}" data-combine-item="${esc(item.id)}" data-combine-path="${best.pathIdx}" data-stop-card="1">${combineLbl}</button>
                        </div>
                        <button type="button" class="btn btn-sm btn-ghost" data-open-tree="${esc(item.id)}" data-stop-card="1">🌳 Árbol</button>
                    </div>
                </article>`;
        }).join('');
    }

    function openInTree(itemId) {
        if (!state.itemsById.has(itemId)) return;
        drawer.close();
        C.setActiveTab('combiner');
        state.viewMode = 'tree';
        state.treeFocusId = itemId;
        state.treePathIdx = 0;
        el.combinerViewToggle.querySelectorAll('.view-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === 'tree'));
        renderCombiner();
    }

    function renderTree(results, ownedCounts) {
        const ownedList = hud.getOwnedList();
        if (results.length === 0 && !state.treeFocusId) {
            el.treeRootSelect.innerHTML = '<option value="">Sin recetas coincidentes</option>';
            el.treePathBar.hidden = true;
            el.treeCanvas.innerHTML = '<div class="empty-state">Ninguna receta coincide con los filtros actuales.</div>';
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
            const g = d >= 3 ? ` [${d} gen.]` : '';
            const m = ownedList.length > 0 ? (best.complete ? ' ✓ Lista' : ` (${best.matched.length}/${best.total})`) : '';
            return `<option value="${esc(item.id)}"${item.id === state.treeFocusId ? ' selected' : ''}>${esc(item.name)}${g}${m}</option>`;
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
            el.treePathBar.hidden = false;
            el.treePathBar.innerHTML = `<span>Rutas alternativas para <strong>${esc(focal.name)}</strong>:</span><div class="tier-btn-group">` +
                paths.map((p, idx) => `<button type="button" class="tier-btn ${idx === state.treePathIdx ? 'active' : ''}" data-gtree-path="${idx}" title="${esc(p.map((c) => c.name).join(' + '))}">Ruta #${idx + 1}</button>`).join('') +
                '</div>';
        } else {
            el.treePathBar.hidden = true;
        }

        let evolvedHtml = '';
        if ((focal.usedIn || []).length > 0) {
            evolvedHtml = `
                <div class="gtree-evolved-wrap">
                    <div class="gtree-gen-label">▲ Evoluciona en (${focal.usedIn.length})</div>
                    <div class="gtree-evolved-row">${focal.usedIn.map((u) => {
                        const up = state.itemsById.get(u.id);
                        return `
                            <div class="gtree-node-card is-evolved" data-focus-tree="${esc(u.id)}">
                                <div class="gtree-node-top">
                                    <div class="gtree-node-head">${renderIcon(up?.icon, u.name, 'tree')}<span class="gtree-node-title">${esc(u.name)}</span></div>
                                    <button type="button" class="gtree-info-btn" data-open-item="${esc(u.id)}" title="Ver ficha">ℹ</button>
                                </div>
                                <div class="gtree-node-meta">
                                    <span class="badge badge-craftable">❖ Evolución</span>
                                    ${u.recipeCost > 0 ? `<span class="gtree-node-sub">Receta ${u.recipeCost}g</span>` : ''}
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
            if (!isFocal && (remOwned[node.id] || 0) > 0) {
                remOwned[node.id]--;
                ownedMatch = true;
            }
            const cls = ['gtree-node-card'];
            if (isFocal) cls.push('is-focal');
            if (hasRec) cls.push('is-craftable');
            if (ownedMatch) cls.push('is-owned');

            const badges = [hasRec ? '<span class="badge badge-craftable">❖ Combinable</span>' : '<span class="badge badge-component">Base</span>'];
            if (ownedMatch) badges.push('<span class="badge badge-stat">✓ En inventario</span>');
            if (node.optional) badges.push('<span class="badge badge-component">Opcional</span>');
            const cost = obj?.totalCost || node.cost || 0;
            if (cost > 0) badges.push(`<span class="gold-tag">${hasRec ? 'Total ' : ''}${cost.toLocaleString('es-ES')}g</span>`);

            const activePath = hasRec ? (node.paths[pathIdx] || node.paths[0]) : [];
            const recPill = (hasRec && node.recipeCost > 0) ? `<div class="gtree-recipe-pill">📜 + Receta ${node.recipeCost.toLocaleString('es-ES')}g</div>` : '';
            const kids = activePath.length > 0 ? `<div class="gtree-children">${activePath.map((ch) => `<div class="gtree-child">${renderBranch(ch, false, 0)}</div>`).join('')}</div>` : '';

            return `
                <div class="gtree-branch">
                    <div class="${cls.join(' ')}" ${isFocal ? `data-open-item="${esc(node.id)}"` : `data-focus-tree="${esc(node.id)}"`}>
                        <div class="gtree-node-top">
                            <div class="gtree-node-head">${renderIcon(obj?.icon, node.name, 'tree')}<span class="gtree-node-title">${esc(node.name)}</span></div>
                            <button type="button" class="gtree-info-btn" data-open-item="${esc(node.id)}" title="Ver ficha">ℹ</button>
                        </div>
                        <div class="gtree-node-meta">${badges.join('')}</div>
                        ${!isFocal && hasRec ? `<div class="gtree-node-sub">Clic para centrar (${node.paths.length > 1 ? `${node.paths.length} rutas` : 'receta'})</div>` : ''}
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
            if (state.neutralTier !== 'all' && String(n.tier ?? '') !== state.neutralTier) return false;
            if (q !== '') {
                if (`${n.name} ${n.id} ${n.notes || ''}`.toLowerCase().includes(q)) return true;
                if ((n.stats || []).some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                return false;
            }
            return true;
        });

        el.neutralCountLabel.textContent = `${filtered.length} ítem${filtered.length === 1 ? '' : 's'} neutral${filtered.length === 1 ? '' : 'es'}`;
        if (filtered.length === 0) {
            el.neutralsGrid.innerHTML = '<div class="empty-state">No se encontraron ítems neutrales con esos criterios.</div>';
            return;
        }

        el.neutralsGrid.innerHTML = filtered.map((n) => {
            const badges = [
                n.neutralKind === 'enhancement'
                    ? '<span class="badge badge-Souvenir">✦ Encantamiento</span>'
                    : '<span class="badge badge-active">◆ Artefacto Neutral</span>',
            ];
            if (n.tier) badges.push(`<span class="badge badge-antique">Tier ${n.tier}</span>`);
            if (n.cooldown) badges.push(`<span class="badge badge-component">CD ${esc(n.cooldown)}s</span>`);

            const statsRows = (n.stats || []).slice(0, 4).map((st) => `<div class="stat-mini-row"><span>${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('');
            const more = (n.stats || []).length > 4 ? `<div class="card-subtitle">+${n.stats.length - 4} stats más...</div>` : '';
            const eq = hud.state.neutral === n.id;

            return `
                <article class="card ${eq ? 'is-crafted' : ''}" data-open-neutral="${esc(n.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(n.icon, n.name, 'item')}
                            <div>
                                <h3 class="card-title">${esc(n.name)}</h3>
                                <div class="card-subtitle">${esc(n.id)}</div>
                            </div>
                        </div>
                    </div>
                    <div class="badges">${badges.join('')}</div>
                    <div class="stat-mini-list">${statsRows}${more}</div>
                    <div class="card-check-row">
                        <button type="button" class="btn btn-sm ${eq ? 'btn-combine-ready' : 'btn-ghost'}" data-equip-neutral-tab="${esc(n.id)}" data-stop-card="1">
                            ${eq ? '✓ Equipado en Combinador' : '◆ Equipar en Combinador'}
                        </button>
                    </div>
                </article>`;
        }).join('');
    }

    function renderHeroes() {
        if (!state.catalog) return;
        const q = state.heroQuery.trim().toLowerCase();
        const attr = state.heroAttrFilter;

        const filtered = (state.catalog.heroes || []).filter((h) => {
            if (attr !== 'all') {
                if (attr === 'Melee' || attr === 'Ranged') {
                    if (h.attackType !== attr) return false;
                } else if (h.primaryAttr !== attr) {
                    return false;
                }
            }
            if (!q) return true;
            if (`${h.name} ${h.shortId} ${h.id}`.toLowerCase().includes(q)) return true;
            if ((h.roles || []).some((r) => r.toLowerCase().includes(q))) return true;
            return false;
        });

        el.heroCountLabel.textContent = `${filtered.length} héroe${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) {
            el.heroesGrid.innerHTML = '<div class="empty-state">No se encontraron héroes.</div>';
            return;
        }

        el.heroesGrid.innerHTML = filtered.map((h) => {
            const attrLabel = ATTR_LABELS[h.primaryAttr] || h.primaryAttr || 'Universal';
            const sub = (h.baseStr !== null && h.baseAgi !== null && h.baseInt !== null)
                ? `<div class="card-subtitle">STR ${h.baseStr} · AGI ${h.baseAgi} · INT ${h.baseInt}${h.moveSpeed ? ` · MS ${h.moveSpeed}` : ''}</div>`
                : ((h.roles || []).length > 0
                    ? `<div class="card-subtitle">${esc(h.roles.slice(0, 4).join(' · '))}</div>`
                    : `<div class="card-subtitle">Héroe de Dota 2 (${esc(attrLabel)} · ${esc(h.attackType)})</div>`);

            return `
                <article class="card" data-open-hero="${esc(h.shortId)}">
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(h.icon, h.name, 'hero')}
                            <div>
                                <h3 class="card-title">${esc(h.name)}</h3>
                                <div class="card-subtitle">${esc(h.id)}</div>
                            </div>
                        </div>
                        <span class="badge badge-attr-${esc(h.primaryAttr)}">${esc(attrLabel)}</span>
                    </div>
                    <div class="badges">
                        <span class="badge badge-component">${esc(h.attackType)}</span>
                        ${(h.roles || []).slice(0, 3).map((r) => `<span class="badge badge-Hero">${esc(r)}</span>`).join('')}
                    </div>
                    ${sub}
                </article>`;
        }).join('');
    }

    function renderItemDrawer(itemId, { els, setIcon }) {
        const item = state.itemsById.get(itemId);
        if (!item) return;

        setIcon(item.icon, item.name, 'item');
        els.title.textContent = item.name;
        els.rawId.textContent = item.id;

        const badges = [];
        if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
        if (item.quality) badges.push(`<span class="badge badge-component">${esc(item.quality)}</span>`);
        els.badges.innerHTML = badges.join('');

        const sections = [];
        const meta = [];
        const total = item.totalCost || item.cost || 0;
        if (total > 0) meta.push(`<div class="meta-box"><span>Costo Total</span><strong>${total.toLocaleString('es-ES')}g</strong></div>`);
        if (item.recipe && !item.recipe.obsolete) meta.push(`<div class="meta-box"><span>Costo Receta</span><strong>${item.recipe.cost.toLocaleString('es-ES')}g</strong></div>`);
        if (item.cooldown) meta.push(`<div class="meta-box"><span>Cooldown</span><strong>${esc(item.cooldown)}s</strong></div>`);
        if (item.manaCost) meta.push(`<div class="meta-box"><span>Costo Maná</span><strong>${esc(item.manaCost)}</strong></div>`);
        if (item.castRange) meta.push(`<div class="meta-box"><span>Rango</span><strong>${esc(item.castRange)}</strong></div>`);
        if ((item.behavior || []).length > 0) meta.push(`<div class="meta-box"><span>Tipo</span><strong>${esc(item.behavior.slice(0, 2).join(', '))}</strong></div>`);
        if (meta.length > 0) sections.push(`<section class="drawer-section"><div class="meta-grid">${meta.join('')}</div></section>`);

        if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
            const tree = C.buildRecipeTree(item.id, state.itemsById);
            const pathTabs = tree.paths.length > 1
                ? `<div class="tree-path-tabs">${tree.paths.map((_, idx) => `<button type="button" class="tier-btn ${idx === state.simRecipePathIdx ? 'active' : ''}" data-recipe-path="${idx}">Ruta #${idx + 1}</button>`).join('')}</div>`
                : '';
            sections.push(`
                <section class="drawer-section">
                    <div class="drawer-section-head">
                        <h3>❖ Árbol de Combinación</h3>
                        <button type="button" class="btn btn-sm" data-open-tree="${esc(item.id)}">🌳 Ver Árbol Genealógico</button>
                    </div>
                    ${pathTabs}
                    ${C.renderDrawerTreeHtml(tree, state.itemsById, true, state.simRecipePathIdx)}
                </section>`);
        }

        if ((item.usedIn || []).length > 0) {
            const chips = item.usedIn.map((u) => {
                const uItem = state.itemsById.get(u.id);
                return `<button type="button" class="link-chip" data-open-item="${esc(u.id)}">${renderIcon(uItem?.icon, u.name, 'sm')}<span>${esc(u.name)}</span>${u.recipeCost > 0 ? `<span class="card-subtitle">(${u.recipeCost}g)</span>` : ''}</button>`;
            }).join('');
            const treeBtn = (!item.recipe || item.recipe.obsolete) ? `<button type="button" class="btn btn-sm" data-open-tree="${esc(item.id)}">🌳 Ver Árbol Genealógico</button>` : '';
            sections.push(`<section class="drawer-section"><div class="drawer-section-head"><h3>Se usa para combinar en (${item.usedIn.length})</h3>${treeBtn}</div><div class="link-chips">${chips}</div></section>`);
        }

        const descHtml = renderDescriptionHtml(item);
        const rows = (item.stats || []).map((st) => `<tr><td>${esc(st.label)}</td><td>${esc(st.raw)}</td></tr>`).join('');
        if (rows || descHtml) {
            sections.push(`<section class="drawer-section"><h3>Características${(item.stats || []).length > 0 ? ` (${item.stats.length})` : ''}</h3>${descHtml}${rows ? `<table class="stats-table">${rows}</table>` : ''}</section>`);
        }

        els.body.innerHTML = sections.join('');
    }

    function renderNeutralDrawer(neutralId, { els, setIcon }) {
        const n = state.neutralsById.get(neutralId);
        if (!n) return;

        setIcon(n.icon, n.name, 'item');
        els.title.textContent = n.name;
        els.rawId.textContent = n.id;

        const badges = [
            n.neutralKind === 'enhancement'
                ? '<span class="badge badge-Souvenir">✦ Encantamiento Neutral</span>'
                : '<span class="badge badge-active">◆ Artefacto Neutral</span>',
        ];
        if (n.tier) badges.push(`<span class="badge badge-antique">Tier ${n.tier}</span>`);
        els.badges.innerHTML = badges.join('');

        const eq = hud.state.neutral === n.id;
        const sections = [
            `<section class="drawer-section"><button type="button" class="btn ${eq ? 'btn-combine-ready' : ''}" data-equip-neutral-tab="${esc(n.id)}">${eq ? '✓ Equipado en el slot Neutral' : '◆ Equipar en el slot Neutral'}</button></section>`,
        ];

        const meta = [];
        if (n.cooldown) meta.push(`<div class="meta-box"><span>Cooldown</span><strong>${esc(n.cooldown)}s</strong></div>`);
        if (n.manaCost) meta.push(`<div class="meta-box"><span>Costo Maná</span><strong>${esc(n.manaCost)}</strong></div>`);
        if (n.castRange) meta.push(`<div class="meta-box"><span>Rango</span><strong>${esc(n.castRange)}</strong></div>`);
        if (meta.length > 0) sections.push(`<section class="drawer-section"><div class="meta-grid">${meta.join('')}</div></section>`);

        const descHtml = renderDescriptionHtml(n);
        const rows = (n.stats || []).map((st) => `<tr><td>${esc(st.label)}</td><td>${esc(st.raw)}</td></tr>`).join('');
        sections.push(`<section class="drawer-section"><h3>Características</h3>${descHtml}${rows ? `<table class="stats-table">${rows}</table>` : ''}</section>`);
        els.body.innerHTML = sections.join('');
    }

    function renderHeroDrawer(shortId, { els, setIcon }) {
        const h = state.heroesById.get(shortId);
        if (!h) return;

        setIcon(h.icon, h.name, 'hero');
        els.title.textContent = h.name;
        els.rawId.textContent = h.id;
        const attrLabel = ATTR_LABELS[h.primaryAttr] || h.primaryAttr || 'Universal';
        els.badges.innerHTML = `<span class="badge badge-attr-${esc(h.primaryAttr)}">${esc(attrLabel)}</span><span class="badge badge-component">${esc(h.attackType)}</span>`;

        const sections = [];
        const meta = [];
        if (h.baseStr !== null) meta.push(`<div class="meta-box"><span>Fuerza base</span><strong>${h.baseStr}</strong></div>`);
        if (h.baseAgi !== null) meta.push(`<div class="meta-box"><span>Agilidad base</span><strong>${h.baseAgi}</strong></div>`);
        if (h.baseInt !== null) meta.push(`<div class="meta-box"><span>Inteligencia base</span><strong>${h.baseInt}</strong></div>`);
        if (h.moveSpeed !== null) meta.push(`<div class="meta-box"><span>Velocidad</span><strong>${h.moveSpeed}</strong></div>`);
        if (h.complexity !== null) meta.push(`<div class="meta-box"><span>Complejidad</span><strong>${h.complexity} / 3</strong></div>`);
        if (meta.length > 0) sections.push(`<section class="drawer-section"><div class="meta-grid">${meta.join('')}</div></section>`);
        if ((h.roles || []).length > 0) {
            sections.push(`<section class="drawer-section"><h3>Roles</h3><div class="badges">${h.roles.map((r) => `<span class="badge badge-Hero">${esc(r)}</span>`).join('')}</div></section>`);
        }
        if (h.source === 'roster') {
            sections.push(`<section class="drawer-section"><div class="notes-box">Ejecuta <code>scripts/dota2/sync-dota2.ps1 -FromDota</code> o sube <code>npc_heroes.txt</code> e íconos en <code>/admin/update</code> para mostrar estadísticas base, roles e íconos completos de todos los héroes.</div></section>`);
        }
        els.body.innerHTML = sections.join('');
    }

    function bindEvents() {
        document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => C.setActiveTab(btn.dataset.tab)));
        document.querySelectorAll('.kpi-card[data-jump-tab]').forEach((card) => {
            card.addEventListener('click', () => {
                C.setActiveTab(card.dataset.jumpTab);
                if (card.dataset.jumpTab === 'items' && card.dataset.jumpFilter) {
                    state.itemFilter = card.dataset.jumpFilter;
                    el.itemCategoryPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p.dataset.filter === state.itemFilter));
                    renderItems();
                }
            });
        });

        el.btnRefresh.addEventListener('click', () => loadCatalog(true));
        el.itemSearch.addEventListener('input', (e) => { state.itemQuery = e.target.value; renderItems(); });
        el.itemCategoryPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.itemFilter = p.dataset.filter;
            el.itemCategoryPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderItems();
        });

        el.componentSearch.addEventListener('input', (e) => { state.componentQuery = e.target.value; renderCombiner(); });
        el.combinerRecipeSearch.addEventListener('input', (e) => { state.recipeQuery = e.target.value; renderCombiner(); });
        el.btnUndoCombine.addEventListener('click', () => {
            if (hud.undo()) {
                hud.showFeedback(el.combinerFeedback, '↩ Se deshizo el último cambio en el inventario.', 'info');
                renderCombiner();
                renderNeutrals();
            }
        });
        el.btnClearComponents.addEventListener('click', () => {
            if (hud.clearAll()) {
                hud.showFeedback(el.combinerFeedback, 'Inventario limpiado.', 'info');
                renderCombiner();
                renderNeutrals();
            }
        });
        el.componentPicker.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-owned]');
            if (!btn) return;
            const res = hud.addItem(btn.dataset.addOwned, false);
            if (!res.ok) {
                hud.showFeedback(el.combinerFeedback, 'Inventario (6/6) y Stash (3/3) llenos. Quita o combina algún ítem primero.', 'warn');
            } else if (res.zone === 'stash') {
                const it = state.itemsById.get(btn.dataset.addOwned);
                hud.showFeedback(el.combinerFeedback, `${it ? it.name : btn.dataset.addOwned} agregado al Stash.`, 'info');
            }
            renderCombiner();
        });

        el.btnCloseNeutralPicker.addEventListener('click', () => { state.neutralPickerOpen = false; el.neutralPickerPanel.hidden = true; });
        el.neutralSlotSearch.addEventListener('input', (e) => { state.neutralSlotSearch = e.target.value; renderNeutralPickerList(); });
        el.neutralPickerList.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-equip-neutral]');
            if (!btn) return;
            const nId = btn.dataset.equipNeutral;
            hud.setNeutral(nId);
            state.neutralPickerOpen = false;
            const nObj = state.neutralsById.get(nId);
            hud.showFeedback(el.combinerFeedback, `◆ Ítem neutral equipado: ${nObj ? nObj.name : nId}`, 'ok');
            renderCombiner();
            renderNeutrals();
        });

        el.combinerMatchPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.matchFilter = p.dataset.match;
            el.combinerMatchPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderCombiner();
        });
        el.combinerCostPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.costFilter = p.dataset.cost;
            el.combinerCostPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderCombiner();
        });
        el.combinerViewToggle.addEventListener('click', (e) => {
            const b = e.target.closest('.view-btn');
            if (!b) return;
            state.viewMode = b.dataset.view;
            el.combinerViewToggle.querySelectorAll('.view-btn').forEach((x) => x.classList.toggle('active', x === b));
            renderCombiner();
        });
        el.treeRootSelect.addEventListener('change', (e) => { if (e.target.value) { state.treeFocusId = e.target.value; state.treePathIdx = 0; renderCombiner(); } });
        el.btnTreeZoomOut.addEventListener('click', () => { state.treeZoom = Math.max(0.55, Number((state.treeZoom - 0.1).toFixed(2))); applyZoom(); });
        el.btnTreeZoomReset.addEventListener('click', () => { state.treeZoom = 1; applyZoom(); });
        el.btnTreeZoomIn.addEventListener('click', () => { state.treeZoom = Math.min(1.4, Number((state.treeZoom + 0.1).toFixed(2))); applyZoom(); });
        el.btnTreeOpenDrawer.addEventListener('click', () => { if (state.treeFocusId) drawer.open({ type: 'item', id: state.treeFocusId }); });

        el.neutralSearch.addEventListener('input', (e) => { state.neutralQuery = e.target.value; renderNeutrals(); });
        el.neutralKindPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.neutralKind = p.dataset.kind;
            el.neutralKindPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderNeutrals();
        });
        el.neutralTierPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.neutralTier = p.dataset.tier;
            el.neutralTierPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderNeutrals();
        });

        el.heroSearch.addEventListener('input', (e) => { state.heroQuery = e.target.value; renderHeroes(); });
        el.heroAttrPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.heroAttrFilter = p.dataset.attr;
            el.heroAttrPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderHeroes();
        });

        document.addEventListener('click', (e) => {
            const combineBtn = e.target.closest('[data-combine-item]');
            if (combineBtn) {
                e.stopPropagation();
                const item = state.itemsById.get(combineBtn.dataset.combineItem);
                const res = hud.combineRecipe(item, Number(combineBtn.dataset.combinePath || 0));
                if (!res.ok) {
                    hud.showFeedback(el.combinerFeedback, 'No hay espacio libre en tu inventario ni Stash para colocar el ítem combinado.', 'warn');
                } else {
                    const msg = res.consumedNames.length > 0
                        ? `✓ Combinaste ${item.name} (consumió: ${res.consumedNames.join(', ')})`
                        : `✓ Agregaste ${item.name} a tu inventario.`;
                    hud.showFeedback(el.combinerFeedback, msg, 'ok');
                }
                renderCombiner();
                return;
            }

            const clearBtn = e.target.closest('[data-clear-slot]');
            if (clearBtn) {
                e.stopPropagation();
                const [zone, idx] = clearBtn.dataset.clearSlot.split(':');
                hud.clearSlot(zone, Number(idx));
                renderCombiner();
                renderNeutrals();
                return;
            }

            if (e.target.closest('#btnToggleNeutralPicker')) {
                e.stopPropagation();
                state.neutralPickerOpen = !state.neutralPickerOpen;
                el.neutralPickerPanel.hidden = !state.neutralPickerOpen;
                if (state.neutralPickerOpen) { renderNeutralPickerList(); el.neutralSlotSearch.focus(); }
                return;
            }

            const eqTab = e.target.closest('[data-equip-neutral-tab]');
            if (eqTab) {
                e.stopPropagation();
                const id = eqTab.dataset.equipNeutralTab;
                hud.setNeutral(hud.state.neutral === id ? null : id);
                renderNeutrals();
                renderCombiner();
                if (drawer.getCurrent()?.type === 'neutral') drawer.rerender();
                return;
            }

            const openTree = e.target.closest('[data-open-tree]');
            if (openTree) { e.stopPropagation(); openInTree(openTree.dataset.openTree); return; }

            if (e.target.closest('[data-stop-card]')) return;

            const recPath = e.target.closest('[data-recipe-path]');
            if (recPath) {
                state.simRecipePathIdx = Number(recPath.dataset.recipePath);
                const cur = drawer.getCurrent();
                if (cur?.type === 'item') renderItemDrawer(cur.id, { els: drawer.els, setIcon: () => {} });
                return;
            }

            const gPath = e.target.closest('[data-gtree-path]');
            if (gPath) { state.treePathIdx = Number(gPath.dataset.gtreePath); renderCombiner(); return; }

            const info = e.target.closest('.gtree-info-btn[data-open-item]');
            if (info) { e.stopPropagation(); drawer.open({ type: 'item', id: info.dataset.openItem }); return; }

            const focus = e.target.closest('[data-focus-tree]');
            if (focus) { state.treeFocusId = focus.dataset.focusTree; state.treePathIdx = 0; renderCombiner(); return; }

            const openN = e.target.closest('[data-open-neutral]');
            if (openN) { drawer.open({ type: 'neutral', id: openN.dataset.openNeutral }); return; }

            const openI = e.target.closest('[data-open-item]');
            if (openI) { drawer.open({ type: 'item', id: openI.dataset.openItem }); return; }

            const openH = e.target.closest('[data-open-hero]');
            if (openH) { drawer.open({ type: 'hero', id: openH.dataset.openHero }); }
        });
    }

    bindEvents();
    loadCatalog(false);
})();
