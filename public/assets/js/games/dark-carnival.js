/**
 * Dark Carnival Event Frontend Module (/games/dark-carnival)
 * Handles event items & scaling simulator, 6+3 HUD combiner + Unwavering Condition,
 * Antiques Achievement Tracker (localStorage), Relics + T1-T4 affix simulator, Affixes, and Event Heroes.
 */
(() => {
    'use strict';

    const C = window.CombinatronCore;
    const { esc, fmtNum, iconUrl, renderIcon, renderPriceStack, renderDescriptionHtml } = C;

    const UNWAVERING_ID = 'item_dark_carnival_unwavering_condition';
    const STORAGE_KEY_ANTIQUES = 'combinatron_crafted_antiques_v1';

    const CATEGORY_LABELS = {
        craftable: 'Combinable',
        antique: 'Antigüedad',
        tome: 'Tomo',
        tool: 'Socket / Herramienta',
        consumable: 'Consumible',
        utility: 'Utilidad',
        component: 'Componente',
    };

    const POOL_LABELS = {
        Hero: 'Héroe',
        Shard: 'Shard',
        Scepter: 'Scepter',
        Souvenir: 'Reliquia',
        Item: 'Ítem / Soporte',
        Eldritch: 'Eldritch',
        EventNPC: 'Evento NPC',
    };

    function loadCraftedAntiques() {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY_ANTIQUES);
            if (!raw) return new Set();
            const arr = JSON.parse(raw);
            return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []);
        } catch {
            return new Set();
        }
    }

    function saveCraftedAntiques(set) {
        try {
            window.localStorage.setItem(STORAGE_KEY_ANTIQUES, JSON.stringify([...set]));
        } catch {
            // Ignore quota/private mode errors
        }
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

    function totalHeroesCount() {
        return state.catalog ? (state.catalog.heroes || []).length : 29;
    }

    function getAchievementAntiqueIds() {
        if (!state.catalog) return [];
        const list = state.catalog.achievements?.discoverAllAntiques || [];
        return list.length > 0 ? list : (state.catalog.items || []).filter((it) => it.isAntique && it.activeInEvent).map((it) => it.id);
    }

    function isAntiqueCrafted(id) {
        return state.craftedAntiques.has(id);
    }

    function toggleAntiqueCrafted(id, checked) {
        if (checked) state.craftedAntiques.add(id);
        else state.craftedAntiques.delete(id);
        saveCraftedAntiques(state.craftedAntiques);
        updateAntiqueProgressUI();
        renderItems();
        renderCombiner();
        renderAntiquesTracker();
        if (drawer.getCurrent()?.type === 'item' && drawer.getCurrent()?.id === id) {
            drawer.rerender();
        }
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
        el.achProgressPct.textContent = done === total && total > 0 ? '🏆 ¡100% completado! Todas las antigüedades conseguidas' : `${pct}% completado · faltan ${total - done}`;
        el.achProgressBar.style.width = `${pct}%`;
        el.achievementHero.classList.toggle('completed', total > 0 && done === total);
    }

    function renderAntiqueCheckbox(item, compact = false) {
        if (!item || !item.isAntique) return '';
        const checked = isAntiqueCrafted(item.id);
        const text = compact ? (checked ? 'Conseguida' : 'Marcar') : (checked ? 'Conseguida ✓' : 'Marcar conseguida');
        return `<label class="antique-check-label ${checked ? 'checked' : ''}" data-stop-card="1" title="Guardar progreso en localStorage"><input type="checkbox" data-toggle-antique="${esc(item.id)}" ${checked ? 'checked' : ''}><span>${text}</span></label>`;
    }

    function renderAvailabilityBadges(entity) {
        const total = totalHeroesCount();
        const out = [];
        if (entity.activeInEvent === false) {
            out.push('<span class="badge badge-inactive">⊘ Inactivo en evento</span>');
        } else if (entity.heroAvailability === 'exclusive') {
            const count = (entity.availableHeroes || []).length;
            out.push(`<span class="badge badge-Hero" title="Aparece solo en ${count} de ${total} héroes">⚑ ${count}/${total} héroes</span>`);
        }
        return out.join('');
    }

    function renderAvailabilitySection(entity, isRelic = false) {
        const total = totalHeroesCount();
        const active = entity.activeInEvent !== false;
        const statusBadge = active ? '<span class="badge badge-stat">✓ Activo en Dark Carnival</span>' : '<span class="badge badge-inactive">⊘ No activo actualmente en el evento</span>';
        const extra = entity.inLimitedTimeOffer ? '<span class="badge badge-antique">★ Oferta por tiempo limitado</span>' : '';

        let heroInfo = '';
        if (!active) {
            heroInfo = '<p class="muted-text">Este elemento existe en los archivos del modo pero no figura en los pools activos de ningún héroe ni en la tienda del evento actual.</p>';
        } else if (entity.heroAvailability === 'all') {
            heroInfo = `<p class="muted-text">Disponible para los <strong>${total} héroes</strong> jugables del evento.</p>`;
        } else {
            const chips = (list) => list.map((hId) => {
                const h = state.heroesById.get(hId);
                const hName = h ? h.name : hId;
                const hImg = h?.icon ? `<img class="hero-chip-icon" src="${esc(iconUrl(h.icon))}" alt="${esc(hName)}">` : '';
                return `<button type="button" class="link-chip" data-open-hero="${esc(hId)}">${hImg}<span>${esc(hName)}</span></button>`;
            }).join('');
            if (isRelic) {
                const prim = entity.primaryHeroes || [];
                const flex = (entity.flexHeroes || []).filter((id) => !prim.includes(id));
                heroInfo = `<div class="muted-text">Exclusiva para <strong>${(entity.availableHeroes || []).length} de ${total} héroes</strong>:</div>` +
                    (prim.length > 0 ? `<div class="card-subtitle">Pool principal (${prim.length}):</div><div class="link-chips">${chips(prim)}</div>` : '') +
                    (flex.length > 0 ? `<div class="card-subtitle">Pool flexible (${flex.length}):</div><div class="link-chips">${chips(flex)}</div>` : '');
            } else {
                const list = entity.availableHeroes || [];
                heroInfo = `<div class="muted-text">Aparece exclusivamente para <strong>${list.length} de ${total} héroes</strong>:</div><div class="link-chips">${chips(list)}</div>`;
            }
        }

        return `<section class="drawer-section"><h3>Disponibilidad en el Evento</h3><div class="availability-box"><div class="badges">${statusBadge}${extra}</div>${heroInfo}</div></section>`;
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
            const fmt = Number.isNaN(dt.getTime()) ? data.generatedAt : dt.toLocaleString();
            el.generatedAtLabel.innerHTML = `Fuente: <code>/extraido</code> · ${esc(fmt)}`;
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
        const ev = state.itemEventFilter;
        const f = state.itemFilter;
        const hero = state.itemHero;

        const filtered = (state.catalog.items || []).filter((item) => {
            if (ev === 'active' && !item.activeInEvent) return false;
            if (ev === 'inactive' && item.activeInEvent) return false;
            if (ev === 'exclusive' && item.heroAvailability !== 'exclusive') return false;
            if (hero !== '' && !(item.availableHeroes || []).includes(hero)) return false;

            if (f === 'craftable' && (!item.recipe || item.recipe.obsolete)) return false;
            if (f === 'antique' && !item.isAntique) return false;
            if (f === 'tome' && !item.isTome) return false;
            if (f === 'tool' && !['tool', 'consumable', 'utility'].includes(item.category)) return false;
            if (f === 'component' && item.category !== 'component') return false;
            if (f === 'scalable' && !item.hasScaling) return false;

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
            el.itemsGrid.innerHTML = '<div class="empty-state">No se encontraron ítems con esos criterios.</div>';
            return;
        }

        el.itemsGrid.innerHTML = filtered.map((item) => {
            const badges = [];
            if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
            if (item.isAntique) badges.push('<span class="badge badge-antique">★ Antigüedad</span>');
            if (item.isTome) badges.push('<span class="badge badge-tome">📖 Tomo</span>');
            if (item.id === UNWAVERING_ID) badges.push('<span class="badge badge-EventNPC">◈ Especial Inventario</span>');
            if (!item.isAntique && !item.isTome && !(item.recipe && !item.recipe.obsolete)) {
                badges.push(`<span class="badge badge-${esc(item.category)}">${esc(CATEGORY_LABELS[item.category] || item.category)}</span>`);
            }
            if (item.hasScaling) badges.push('<span class="badge badge-stat">⚡ Escalable</span>');
            if ((item.usedIn || []).length > 0) badges.push(`<span class="badge badge-component">Usado en ${item.usedIn.length}</span>`);
            const ab = renderAvailabilityBadges(item);
            if (ab) badges.push(ab);

            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const chips = item.recipe.paths[0].map((c) => {
                    const cItem = state.itemsById.get(c.id);
                    return `<span class="formula-chip">${renderIcon(cItem?.icon, c.name, 'sm')}${esc(c.name)}</span>`;
                }).join('<span class="formula-plus">+</span>');
                const rec = item.recipe.cost > 0 ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>` : '';
                const alt = item.recipe.paths.length > 1 ? ` <span class="card-subtitle">(+${item.recipe.paths.length - 1} rutas)</span>` : '';
                recipeHtml = `<div class="recipe-preview"><div class="recipe-preview-label">Combinación${alt}</div><div class="formula-chips">${chips}${rec}</div></div>`;
            }

            let statsHtml = '';
            if ((item.stats || []).length > 0) {
                statsHtml = `<div class="stat-mini-list">${item.stats.slice(0, 4).map((st) => `<div class="stat-mini-row"><span>${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('')}${item.stats.length > 4 ? `<div class="card-subtitle">+${item.stats.length - 4} más...</div>` : ''}</div>`;
            } else if ((item.levelsOverride || []).length > 0) {
                const sc = item.levelsOverride.filter((x) => x.scaling === 'stat').length;
                const ac = item.levelsOverride.filter((x) => x.scaling === 'active').length;
                statsHtml = `<div class="card-subtitle">Escala ${sc} stats pasivas y ${ac} activas con Affixes de Ítem.</div>`;
            }

            const crafted = item.isAntique && isAntiqueCrafted(item.id);
            const footer = item.isAntique ? `<div class="card-check-row">${renderAntiqueCheckbox(item, false)}${item.inAntiqueAchievement ? '<span class="badge badge-antique">🏆 Logro</span>' : ''}</div>` : '';

            return `
                <article class="card ${item.activeInEvent === false ? 'is-inactive' : ''} ${crafted ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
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
                    ${footer}
                </article>`;
        }).join('');
    }

    function renderHud() {
        hud.renderSlots(state.itemsById, el.hudMainGrid, el.hudStashGrid, el.hudMainCount, el.hudStashCount, el.btnUndoCombine);

        const unwItem = state.itemsById.get(UNWAVERING_ID);
        const mIdx = hud.state.main.indexOf(UNWAVERING_ID);
        const sIdx = hud.state.stash.indexOf(UNWAVERING_ID);
        const equipped = mIdx !== -1 || sIdx !== -1;
        const slotLabel = mIdx !== -1
            ? `Ocupando Inventario #${mIdx + 1}`
            : (sIdx !== -1 ? `En Stash #${sIdx + 1}` : 'Ocupa 1 espacio de inventario (Vida máx. 1800, +40% Res. Mágica)');

        el.dcUnwaveringBar.innerHTML = `
            <div class="dc-special-left">
                ${renderIcon(unwItem?.icon, 'Unwavering Condition', 'sm')}
                <div>
                    <div class="dc-special-title">Unwavering Condition</div>
                    <div class="dc-special-sub">${esc(slotLabel)}</div>
                </div>
            </div>
            <div class="dc-special-actions">
                <button type="button" class="btn btn-sm ${equipped ? 'btn-special-active' : 'btn-ghost'}" id="btnToggleUnwavering">
                    ${equipped ? '✓ Quitar' : '+ Equipar'}
                </button>
                <button type="button" class="btn btn-sm btn-ghost" data-open-item="${UNWAVERING_ID}" title="Ver ficha">ℹ</button>
            </div>`;
    }

    function toggleUnwavering() {
        const mIdx = hud.state.main.indexOf(UNWAVERING_ID);
        if (mIdx !== -1) {
            hud.clearSlot('main', mIdx);
            hud.showFeedback(el.combinerFeedback, 'Unwavering Condition retirado del inventario.', 'info');
            renderCombiner();
            return;
        }
        const sIdx = hud.state.stash.indexOf(UNWAVERING_ID);
        if (sIdx !== -1) {
            hud.clearSlot('stash', sIdx);
            hud.showFeedback(el.combinerFeedback, 'Unwavering Condition retirado del Stash.', 'info');
            renderCombiner();
            return;
        }
        const res = hud.addItem(UNWAVERING_ID, true);
        if (res.ok) {
            hud.showFeedback(el.combinerFeedback, '◈ Unwavering Condition equipado (ocupa 1 espacio del inventario).', 'ok');
        } else {
            hud.showFeedback(el.combinerFeedback, 'Tus 6 espacios de inventario están llenos. Libera 1 espacio primero.', 'warn');
        }
        renderCombiner();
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
                ? '<div class="empty-state">Ninguna receta del evento usa los ítems actuales de tu inventario con estos filtros.</div>'
                : '<div class="empty-state">Ninguna receta coincide con los filtros seleccionados.</div>';
            return;
        }

        el.combinerGrid.innerHTML = results.map(({ item, best }) => {
            const pct = Math.round(best.progress * 100);
            const temp = { ...ownedCounts };
            const chips = best.path.map((req) => {
                let has = false;
                if ((temp[req.id] || 0) > 0) { temp[req.id]--; has = true; }
                const cls = ownedList.length === 0 ? '' : (has ? 'have' : 'missing');
                const mark = ownedList.length === 0 ? '' : (has ? '✓ ' : '○ ');
                const reqItem = state.itemsById.get(req.id);
                return `<span class="formula-chip ${cls}">${renderIcon(reqItem?.icon, req.name, 'sm')}${mark}${esc(req.name)}</span>`;
            }).join('<span class="formula-plus">+</span>');

            const recCostChip = item.recipe.cost > 0 ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>` : '';
            const statusBadge = best.complete
                ? '<span class="badge badge-stat">✓ ¡Lista para combinar!</span>'
                : (ownedList.length > 0 && best.matched.length > 0
                    ? `<span class="badge badge-craftable">${best.matched.length}/${best.total} piezas (${pct}%)</span>`
                    : `<span class="badge badge-craftable">${best.total} piezas</span>`);
            const antiqueBadge = item.isAntique ? '<span class="badge badge-antique">★ Antigüedad</span>' : '';
            const availBadge = renderAvailabilityBadges(item);
            const depth = C.getRecipeDepth(item.id, state.itemsById);
            const genHint = depth >= 3 ? `<span class="badge badge-Souvenir">${depth} generaciones</span>` : '';
            const crafted = item.isAntique && isAntiqueCrafted(item.id);
            const combineCls = best.complete ? 'btn btn-sm btn-combine-ready' : 'btn btn-sm btn-combine-action';
            const combineLbl = best.complete ? '⚡ Combinar en inventario' : (best.matched.length > 0 ? '⚒ Armar (reemplazar piezas)' : '+ Poner en inventario');

            return `
                <article class="combo-card ${best.complete ? 'ready' : ''} ${item.activeInEvent === false ? 'is-inactive' : ''} ${crafted ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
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
                    <div class="badges">${statusBadge}${antiqueBadge}${availBadge}${genHint}</div>
                    ${ownedList.length > 0 && best.matched.length > 0 ? `<div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
                    <div class="formula-chips">${chips}${recCostChip}</div>
                    <div class="combo-card-footer">
                        <div class="combo-card-footer-left">
                            <button type="button" class="${combineCls}" data-combine-item="${esc(item.id)}" data-combine-path="${best.pathIdx}" data-stop-card="1">${combineLbl}</button>
                            ${item.isAntique ? renderAntiqueCheckbox(item, true) : ''}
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

        const target = state.itemsById.get(itemId);
        if ((state.activeFilter === 'active' && !target.activeInEvent) || (state.activeFilter === 'inactive' && target.activeInEvent)) {
            state.activeFilter = 'all';
            el.combinerActivePills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p.dataset.active === 'all'));
        }
        if ((state.antiqueFilter === 'antique' && !target.isAntique) || (state.antiqueFilter === 'non-antique' && target.isAntique)) {
            state.antiqueFilter = 'all';
            el.combinerAntiquePills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p.dataset.antique === 'all'));
        }
        if (state.combinerHero !== '' && !(target.availableHeroes || []).includes(state.combinerHero)) {
            state.combinerHero = '';
            el.combinerHeroSelect.value = '';
        }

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
            const pref = results.find((r) => r.item.id === 'item_treads_of_ermacor') || results[0];
            state.treeFocusId = pref ? pref.item.id : state.treeFocusId;
            state.treePathIdx = 0;
        }

        const buildOpts = (list) => list.map(({ item, best }) => {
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
        const antiques = results.filter((r) => r.item.isAntique);
        const others = results.filter((r) => !r.item.isAntique);
        if (antiques.length > 0) selectHtml += `<optgroup label="★ Antigüedades (${antiques.length})">${buildOpts(antiques)}</optgroup>`;
        if (others.length > 0) selectHtml += `<optgroup label="Otras recetas (${others.length})">${buildOpts(others)}</optgroup>`;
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
                        const isAnt = up && up.isAntique;
                        return `
                            <div class="gtree-node-card is-evolved ${isAnt ? 'is-antique' : ''}" data-focus-tree="${esc(u.id)}">
                                <div class="gtree-node-top">
                                    <div class="gtree-node-head">${renderIcon(up?.icon, u.name, 'tree')}<span class="gtree-node-title">${esc(u.name)}</span></div>
                                    <button type="button" class="gtree-info-btn" data-open-item="${esc(u.id)}" title="Ver ficha">ℹ</button>
                                </div>
                                <div class="gtree-node-meta">
                                    ${isAnt ? '<span class="badge badge-antique">★ Antigüedad</span>' : '<span class="badge badge-craftable">❖ Evolución</span>'}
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
            const isAnt = obj ? obj.isAntique : false;
            let ownedMatch = false;
            if (!isFocal && (remOwned[node.id] || 0) > 0) { remOwned[node.id]--; ownedMatch = true; }

            const cls = ['gtree-node-card'];
            if (isFocal) cls.push('is-focal');
            if (isAnt) cls.push('is-antique');
            else if (hasRec) cls.push('is-craftable');
            if (ownedMatch) cls.push('is-owned');
            if (obj && isAnt && isAntiqueCrafted(obj.id)) cls.push('is-crafted');
            if (obj && obj.activeInEvent === false) cls.push('is-inactive');

            const badges = [];
            if (isAnt) badges.push('<span class="badge badge-antique">★ Antigüedad</span>');
            else if (hasRec) badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
            else badges.push('<span class="badge badge-component">Base</span>');
            if (obj) { const ab = renderAvailabilityBadges(obj); if (ab) badges.push(ab); }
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
                        ${obj && isAnt ? renderAntiqueCheckbox(obj, true) : ''}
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

    function renderAntiquesTracker() {
        if (!state.catalog) return;
        const achIds = getAchievementAntiqueIds();
        const q = state.antiqueTrackerQuery.trim().toLowerCase();
        const st = state.antiqueTrackerStatus;
        const hero = state.antiqueTrackerHero;

        const allAch = achIds.map((id) => state.itemsById.get(id)).filter(Boolean);
        const filtered = allAch.filter((item) => {
            const done = isAntiqueCrafted(item.id);
            if (st === 'done' && !done) return false;
            if (st === 'pending' && done) return false;
            if (hero !== '' && !(item.availableHeroes || []).includes(hero)) return false;
            if (q !== '') {
                if (`${item.name} ${item.id}`.toLowerCase().includes(q)) return true;
                if (item.recipe && item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(q)))) return true;
                return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            const da = isAntiqueCrafted(a.id);
            const db = isAntiqueCrafted(b.id);
            if (da !== db) return da ? 1 : -1;
            return a.name.localeCompare(b.name);
        });

        el.antiqueTrackerCountLabel.textContent = `${filtered.length} de ${allAch.length} antigüedades`;
        if (filtered.length === 0) {
            el.antiquesTrackerGrid.innerHTML = '<div class="empty-state">No hay antigüedades que coincidan con esos filtros.</div>';
            return;
        }

        el.antiquesTrackerGrid.innerHTML = filtered.map((item) => {
            const done = isAntiqueCrafted(item.id);
            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const chips = item.recipe.paths[0].map((c) => `<span class="formula-chip">${renderIcon(state.itemsById.get(c.id)?.icon, c.name, 'sm')}${esc(c.name)}</span>`).join('<span class="formula-plus">+</span>');
                const rec = item.recipe.cost > 0 ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost}g)</span>` : '';
                recipeHtml = `<div class="recipe-preview"><div class="recipe-preview-label">Receta${item.recipe.paths.length > 1 ? ` (${item.recipe.paths.length} rutas)` : ''}</div><div class="formula-chips">${chips}${rec}</div></div>`;
            }
            const heroPreview = (item.availableHeroes || []).length < totalHeroesCount()
                ? `<div class="card-subtitle">Héroes: ${(item.availableHeroes || []).slice(0, 5).map((hId) => esc(state.heroesById.get(hId)?.name || hId)).join(', ')}${(item.availableHeroes || []).length > 5 ? ` +${item.availableHeroes.length - 5} más` : ''}</div>`
                : `<div class="card-subtitle">Disponible para todos los héroes (${totalHeroesCount()}/${totalHeroesCount()})</div>`;

            return `
                <article class="card ${done ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">${renderIcon(item.icon, item.name, 'item')}<div><h3 class="card-title">${esc(item.name)}</h3><div class="card-subtitle">${esc(item.id)}</div></div></div>
                        ${renderPriceStack(item)}
                    </div>
                    <div class="badges"><span class="badge badge-antique">🏆 Logro Antigüedad</span>${renderAvailabilityBadges(item)}</div>
                    ${recipeHtml}
                    ${heroPreview}
                    <div class="card-check-row">${renderAntiqueCheckbox(item, false)}<button type="button" class="btn btn-sm btn-ghost" data-open-tree="${esc(item.id)}" data-stop-card="1">🌳 Ver árbol</button></div>
                </article>`;
        }).join('');
    }

    function renderRelics() {
        if (!state.catalog) return;
        const q = state.relicQuery.trim().toLowerCase();
        const f = state.relicFilter;
        const hero = state.relicHero;

        const filtered = (state.catalog.relics || []).filter((r) => {
            if (hero !== '' && !(r.availableHeroes || []).includes(hero)) return false;
            if (f === 'active' && !r.activeInEvent) return false;
            if (f === 'inactive' && r.activeInEvent) return false;
            if (f === 'hasAffixes' && r.affixes.length === 0) return false;
            if (f === 'activatable' && !r.activatable) return false;
            if (f === 'Melee' && r.restriction !== 'Melee') return false;
            if (f === 'Ranged' && r.restriction !== 'Ranged') return false;
            if (q !== '') {
                if (`${r.name} ${r.id} ${r.heroName || ''}`.toLowerCase().includes(q)) return true;
                if (r.stats.some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q))) return true;
                return false;
            }
            return true;
        });

        el.relicCountLabel.textContent = `${filtered.length} reliquia${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) {
            el.relicsGrid.innerHTML = '<div class="empty-state">No se encontraron reliquias.</div>';
            return;
        }

        el.relicsGrid.innerHTML = filtered.map((r) => {
            const badges = [];
            if (r.affixes.length > 0) badges.push(`<span class="badge badge-Souvenir">✧ ${r.affixes.length} affix${r.affixes.length === 1 ? '' : 'es'}</span>`);
            if (r.activatable) badges.push('<span class="badge badge-active">⚡ Activable</span>');
            if (r.restriction) badges.push(`<span class="badge badge-Item">Solo ${esc(r.restriction)}</span>`);
            if (r.heroName) badges.push(`<span class="badge badge-Hero">⚑ ${esc(r.heroName)}</span>`);
            const ab = renderAvailabilityBadges(r);
            if (ab) badges.push(ab);
            const statsRows = r.stats.slice(0, 4).map((st) => `<div class="stat-mini-row"><span>${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`).join('');
            const more = r.stats.length > 4 ? `<div class="card-subtitle">+${r.stats.length - 4} stats más...</div>` : '';
            return `
                <article class="card ${r.activeInEvent === false ? 'is-inactive' : ''}" data-open-relic="${esc(r.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">${renderIcon(r.icon, r.name, 'relic')}<div><h3 class="card-title">${esc(r.name)}</h3><div class="card-subtitle">${esc(r.id)}</div></div></div>
                        ${r.cost > 0 ? `<span class="gold-tag">${r.cost.toLocaleString('es-ES')}g</span>` : ''}
                    </div>
                    <div class="badges">${badges.join('')}</div>
                    <div class="stat-mini-list">${statsRows}${more}</div>
                </article>`;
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
        if (filtered.length === 0) {
            el.affixesGrid.innerHTML = '<div class="empty-state">No se encontraron modificadores con esos filtros.</div>';
            return;
        }

        const visible = filtered.slice(0, state.affixLimit);
        const cards = visible.map((a) => {
            const badges = [`<span class="badge badge-${esc(a.pool)}">${esc(POOL_LABELS[a.pool] || a.pool)}</span>`];
            if (a.heroName) badges.push(`<span class="badge badge-Hero">${esc(a.heroName)}</span>`);
            if (a.eventNpc) badges.push(`<span class="badge badge-EventNPC">NPC: ${esc(a.eventNpc)}</span>`);
            if (a.targetName) badges.push(`<span class="badge badge-component">${esc(a.targetName)}</span>`);
            if (a.supportCondition) badges.push(`<span class="badge badge-Item">Soporte: ${esc(a.supportCondition)}</span>`);
            if (a.dropDisabled) badges.push('<span class="badge badge-warn">Drop desactivado</span>');

            const effs = a.effects.length > 0
                ? a.effects.map((ef) => `<div class="tier-row"><span>${esc(ef.label)}</span><div class="tier-values">${ef.values.map((v, i) => `<span class="tier-chip t${Math.min(i + 1, 4)}">${esc(v)}</span>`).join('')}</div></div>`).join('')
                : (a.eldritchModifier ? `<div class="card-subtitle">Modificador Eldritch: <code>${esc(a.eldritchModifier)}</code></div>` : '');

            const click = (a.pool === 'Souvenir' && a.target && state.relicsById.has(a.target))
                ? `data-open-relic="${esc(a.target)}"`
                : (a.hero && state.heroesById.has(a.hero) ? `data-open-hero="${esc(a.hero)}"` : '');
            const iconVar = a.hero ? 'hero' : (a.pool === 'Souvenir' ? 'relic' : 'item');

            return `<article class="card" ${click}><div class="card-head"><div class="card-title-wrap">${renderIcon(a.icon, a.name, iconVar)}<div><h3 class="card-title">${esc(a.name)}</h3><div class="card-subtitle">${esc(a.id)}</div></div></div></div><div class="badges">${badges.join('')}</div>${effs}</article>`;
        }).join('');

        const more = filtered.length > visible.length ? `<div class="empty-state"><button type="button" class="btn" id="btnLoadMoreAffixes">Mostrar más (${visible.length} de ${filtered.length})</button></div>` : '';
        el.affixesGrid.innerHTML = cards + more;
    }

    function renderHeroes() {
        if (!state.catalog) return;
        const q = state.heroQuery.trim().toLowerCase();
        const filtered = (state.catalog.heroes || []).filter((h) => {
            if (!q) return true;
            if (`${h.name} ${h.shortId}`.toLowerCase().includes(q)) return true;
            return (h.customAbilities || []).some((ab) => `${ab.label} ${ab.id}`.toLowerCase().includes(q));
        });

        el.heroCountLabel.textContent = `${filtered.length} héroe${filtered.length === 1 ? '' : 's'}`;
        if (filtered.length === 0) {
            el.heroesGrid.innerHTML = '<div class="empty-state">No se encontraron héroes.</div>';
            return;
        }

        el.heroesGrid.innerHTML = filtered.map((h) => `
            <article class="card" data-open-hero="${esc(h.shortId)}">
                <div class="card-head">
                    <div class="card-title-wrap">${renderIcon(h.icon, h.name, 'hero')}<div><h3 class="card-title">${esc(h.name)}</h3><div class="card-subtitle">${esc(h.id)}</div></div></div>
                    <span class="badge badge-Hero">${h.affixCounts.total} affixes</span>
                </div>
                <div class="badges">
                    <span class="badge badge-Hero">Base: ${h.affixCounts.Hero || 0}</span>
                    ${h.affixCounts.Shard ? `<span class="badge badge-Shard">Shard: ${h.affixCounts.Shard}</span>` : ''}
                    ${h.affixCounts.Scepter ? `<span class="badge badge-Scepter">Scepter: ${h.affixCounts.Scepter}</span>` : ''}
                    ${h.tomes.length ? `<span class="badge badge-tome">Tomos: ${h.tomes.length}</span>` : ''}
                    ${h.relics.length ? `<span class="badge badge-Souvenir">Reliquias: ${h.relics.length}</span>` : ''}
                </div>
                ${h.customAbilities.length > 0
                    ? `<div class="card-subtitle">Habilidades DC: ${h.customAbilities.slice(0, 4).map((a) => esc(a.label)).join(', ')}${h.customAbilities.length > 4 ? '...' : ''}</div>`
                    : '<div class="card-subtitle">Habilidades estándar de Dota 2 con affixes de Dark Carnival.</div>'}
            </article>`
        ).join('');
    }

    function renderItemDrawer(itemId, { els, setIcon }) {
        const item = state.itemsById.get(itemId);
        if (!item) return;

        setIcon(item.icon, item.name, 'item');
        els.title.textContent = item.name;
        els.rawId.textContent = item.id;

        const badges = [];
        if (item.recipe && !item.recipe.obsolete) badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
        if (item.isAntique) badges.push('<span class="badge badge-antique">★ Antigüedad</span>');
        if (item.isTome) badges.push('<span class="badge badge-tome">📖 Tomo</span>');
        if (item.id === UNWAVERING_ID) badges.push('<span class="badge badge-EventNPC">◈ Especial Inventario</span>');
        if (item.hasScaling) badges.push('<span class="badge badge-stat">⚡ Escalable</span>');
        const ab = renderAvailabilityBadges(item);
        if (ab) badges.push(ab);
        if (item.quality) badges.push(`<span class="badge badge-component">${esc(item.quality)}</span>`);
        els.badges.innerHTML = badges.join('');

        const sections = [];
        if (item.isAntique) {
            const crafted = isAntiqueCrafted(item.id);
            const achIds = getAchievementAntiqueIds();
            const done = achIds.filter((id) => state.craftedAntiques.has(id)).length;
            sections.push(`<section class="drawer-section"><div class="antique-check-banner ${crafted ? 'checked' : ''}"><div><strong>${item.inAntiqueAchievement ? '🏆 Logro: Colección de Antigüedades' : '★ Progreso de Antigüedad'}</strong><div class="card-subtitle">${item.inAntiqueAchievement ? `Requerida para el logro (${done}/${achIds.length} conseguidas)` : 'Antigüedad intermedia · se guarda en tu navegador'}</div></div>${renderAntiqueCheckbox(item, false)}</div></section>`);
        }

        const meta = [];
        const total = item.totalCost || item.cost || 0;
        if (total > 0) meta.push(`<div class="meta-box"><span>Costo Total</span><strong>${total.toLocaleString('es-ES')}g</strong></div>`);
        if (item.recipe && !item.recipe.obsolete) meta.push(`<div class="meta-box"><span>Costo Receta</span><strong>${item.recipe.cost.toLocaleString('es-ES')}g</strong></div>`);
        if (item.cooldown) meta.push(`<div class="meta-box"><span>Cooldown</span><strong>${esc(item.cooldown)}s</strong></div>`);
        if (item.manaCost) meta.push(`<div class="meta-box"><span>Costo Maná</span><strong>${esc(item.manaCost)}</strong></div>`);
        if (item.castRange) meta.push(`<div class="meta-box"><span>Rango</span><strong>${esc(item.castRange)}</strong></div>`);
        if ((item.behavior || []).length > 0) meta.push(`<div class="meta-box"><span>Tipo</span><strong>${esc(item.behavior.slice(0, 2).join(', '))}</strong></div>`);
        if (item.tomeAbility) meta.push(`<div class="meta-box"><span>Habilidad vinculada</span><strong>${esc(item.tomeAbility)}</strong></div>`);
        if (meta.length > 0) sections.push(`<section class="drawer-section"><div class="meta-grid">${meta.join('')}</div></section>`);

        sections.push(renderAvailabilitySection(item, false));
        if (item.notes) sections.push(`<section class="drawer-section"><div class="notes-box">${esc(item.notes)}</div></section>`);

        if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
            const tree = C.buildRecipeTree(item.id, state.itemsById);
            const pathTabs = tree.paths.length > 1
                ? `<div class="tree-path-tabs">${tree.paths.map((_, idx) => `<button type="button" class="tier-btn ${idx === state.simRecipePathIdx ? 'active' : ''}" data-recipe-path="${idx}">Ruta #${idx + 1}</button>`).join('')}</div>`
                : '';
            sections.push(`<section class="drawer-section"><div class="drawer-section-head"><h3>❖ Árbol de Combinación</h3><button type="button" class="btn btn-sm" data-open-tree="${esc(item.id)}">🌳 Ver Árbol Genealógico</button></div>${pathTabs}${C.renderDrawerTreeHtml(tree, state.itemsById, true, state.simRecipePathIdx)}</section>`);
        }

        if ((item.usedIn || []).length > 0) {
            const chips = item.usedIn.map((u) => `<button type="button" class="link-chip" data-open-item="${esc(u.id)}">${renderIcon(state.itemsById.get(u.id)?.icon, u.name, 'sm')}<span>${esc(u.name)}</span>${u.recipeCost > 0 ? `<span class="card-subtitle">(${u.recipeCost}g)</span>` : ''}</button>`).join('');
            const treeBtn = (!item.recipe || item.recipe.obsolete) ? `<button type="button" class="btn btn-sm" data-open-tree="${esc(item.id)}">🌳 Ver Árbol Genealógico</button>` : '';
            sections.push(`<section class="drawer-section"><div class="drawer-section-head"><h3>Se usa para combinar en (${item.usedIn.length})</h3>${treeBtn}</div><div class="link-chips">${chips}</div></section>`);
        }

        const descHtml = renderDescriptionHtml(item);
        if ((item.stats || []).length > 0 || descHtml !== '') {
            const hasStat = (item.stats || []).some((s) => s.scaling === 'stat');
            const hasAct = (item.stats || []).some((s) => s.scaling === 'active');
            let simHtml = '';
            if (hasStat || hasAct) {
                const pcts = [0, 25, 50, 75, 100];
                const grp = (kind, cur, lbl) => `<div class="sim-row"><span>${lbl}</span><div class="tier-btn-group">${pcts.map((p, t) => `<button type="button" class="tier-btn ${cur === t ? 'active' : ''}" data-sim-${kind}="${t}">${t === 0 ? 'Base' : `T${t} (+${p}%)`}</button>`).join('')}</div></div>`;
                simHtml = `<div class="simulator-box"><div class="card-subtitle">Simulador de Affixes de Ítem (<code>npc_items_levels_override.txt</code>)</div>${hasStat ? grp('stat', state.simStatTier, 'Stat Bonus:') : ''}${hasAct ? grp('active', state.simActiveTier, 'Active Bonus:') : ''}</div>`;
            }

            const rows = (item.stats || []).map((st) => {
                const tag = st.scaling === 'stat' ? ' <span class="badge badge-stat">Stat Bonus</span>' : (st.scaling === 'active' ? ' <span class="badge badge-active">Active Bonus</span>' : '');
                const aoe = st.affectedByAoe ? ' <span class="badge badge-component">AoE</span>' : '';
                let val = esc(st.raw);
                const mult = st.scaling === 'stat' ? state.simStatTier * 25 : (st.scaling === 'active' ? state.simActiveTier * 25 : 0);
                if (mult > 0 && st.numeric !== null) {
                    val = `<span class="base-struck">${esc(st.raw)}</span><span class="boosted-val">${fmtNum(st.numeric * (1 + mult / 100))}</span>`;
                }
                return `<tr><td>${esc(st.label)}${tag}${aoe}</td><td>${val}</td></tr>`;
            }).join('');

            sections.push(`<section class="drawer-section"><h3>Características${(item.stats || []).length > 0 ? ` (${item.stats.length})` : ''}</h3>${descHtml}${simHtml}${rows ? `<table class="stats-table">${rows}</table>` : ''}</section>`);
        } else if ((item.levelsOverride || []).length > 0) {
            const rows = item.levelsOverride.map((ov) => `<tr><td>${esc(ov.label)} <span class="raw-id">(${esc(ov.key)})</span></td><td><span class="badge ${ov.scaling === 'stat' ? 'badge-stat' : 'badge-active'}">${ov.scaling === 'stat' ? 'Stat Bonus (+25/50/75/100%)' : 'Active Bonus (+25/50/75/100%)'}</span></td></tr>`).join('');
            sections.push(`<section class="drawer-section"><h3>Reglas de Escalado en Dark Carnival</h3><table class="stats-table">${rows}</table></section>`);
        }

        els.body.innerHTML = sections.join('');
    }

    function renderRelicDrawer(relicId, { els, setIcon }) {
        const relic = state.relicsById.get(relicId);
        if (!relic) return;

        setIcon(relic.icon, relic.name, 'relic');
        els.title.textContent = relic.name;
        els.rawId.textContent = relic.id;

        const badges = ['<span class="badge badge-Souvenir">✦ Reliquia (Souvenir)</span>'];
        if (relic.activatable) badges.push('<span class="badge badge-active">⚡ Activable</span>');
        if (relic.restriction) badges.push(`<span class="badge badge-Item">Solo ${esc(relic.restriction)}</span>`);
        if (relic.heroName) badges.push(`<span class="badge badge-Hero">⚑ ${esc(relic.heroName)}</span>`);
        if (relic.disabled) badges.push('<span class="badge badge-warn">Deshabilitada</span>');
        els.badges.innerHTML = badges.join('');

        const linked = relic.affixes.map((id) => state.affixesById.get(id)).filter(Boolean);
        const bonusByStat = {};
        for (const af of linked) {
            const t = state.simRelicAffixTiers[af.id] || 0;
            if (t === 0) continue;
            for (const ef of af.effects) {
                const n = Number(ef.values[t - 1]);
                if (!Number.isNaN(n)) bonusByStat[ef.stat] = (bonusByStat[ef.stat] || 0) + n;
            }
        }

        const sections = [];
        const meta = [];
        if (relic.cost > 0) meta.push(`<div class="meta-box"><span>Costo</span><strong>${relic.cost.toLocaleString('es-ES')}g</strong></div>`);
        if (relic.cooldown) meta.push(`<div class="meta-box"><span>Cooldown</span><strong>${esc(relic.cooldown)}s</strong></div>`);
        if (relic.manaCost) meta.push(`<div class="meta-box"><span>Maná</span><strong>${esc(relic.manaCost)}</strong></div>`);
        meta.push(`<div class="meta-box"><span>Affixes propios</span><strong>${linked.length}</strong></div>`);
        sections.push(`<section class="drawer-section"><div class="meta-grid">${meta.join('')}</div></section>`);
        sections.push(renderAvailabilitySection(relic, true));

        const descHtml = renderDescriptionHtml(relic);
        if (relic.stats.length > 0 || descHtml) {
            const rows = relic.stats.map((st) => {
                const b = bonusByStat[st.key] || 0;
                const flags = [st.affectedByAoe ? '<span class="badge badge-component">AoE</span>' : '', st.affixPercentReduction ? '<span class="badge badge-active">Reducción %</span>' : ''].join(' ');
                let val = esc(st.raw);
                if (b !== 0 && st.numeric !== null) {
                    const tot = st.affixPercentReduction ? st.numeric - b : st.numeric + b;
                    val = `<span class="base-struck">${esc(st.raw)}</span><span class="boosted-val">${fmtNum(tot)} (${b > 0 ? (st.affixPercentReduction ? '-' : '+') : ''}${fmtNum(b)})</span>`;
                }
                return `<tr><td>${esc(st.label)} ${flags}</td><td>${val}</td></tr>`;
            }).join('');
            sections.push(`<section class="drawer-section"><h3>Características de la Reliquia</h3>${descHtml}${rows ? `<table class="stats-table">${rows}</table>` : ''}</section>`);
        }

        if (linked.length > 0) {
            const cards = linked.map((af) => {
                const cur = state.simRelicAffixTiers[af.id] || 0;
                const btns = [0, 1, 2, 3, 4].map((t) => `<button type="button" class="tier-btn ${cur === t ? 'active' : ''}" data-relic-affix="${esc(af.id)}" data-tier="${t}">${t === 0 ? 'Off' : `T${t}`}</button>`).join('');
                const effs = af.effects.map((ef) => `<div class="tier-row"><span>${esc(ef.label)}</span><div class="tier-values">${ef.values.map((v, i) => `<span class="tier-chip t${Math.min(i + 1, 4)}">${esc(v)}</span>`).join('')}</div></div>`).join('');
                return `<div class="relic-affix-card"><div class="relic-affix-head"><strong>${esc(af.name)}</strong><div class="tier-btn-group">${btns}</div></div>${effs}</div>`;
            }).join('');
            sections.push(`<section class="drawer-section"><h3>✧ Modificadores de esta Reliquia (Simulador T1–T4)</h3><p class="muted-text">Activa un tier (T1–T4) para ver el total combinado arriba.</p>${cards}</section>`);
        }

        els.body.innerHTML = sections.join('');
    }

    function renderHeroDrawer(shortId, { els, setIcon }) {
        const hero = state.heroesById.get(shortId);
        if (!hero) return;

        setIcon(hero.icon, hero.name, 'hero');
        els.title.textContent = hero.name;
        els.rawId.textContent = hero.id;
        els.badges.innerHTML = `<span class="badge badge-Hero">⚑ Héroe Dark Carnival</span><span class="badge badge-component">${hero.affixCounts.total} affixes</span>`;

        const sections = [];
        if (hero.customAbilities.length > 0) {
            sections.push(`<section class="drawer-section"><h3>Habilidades Personalizadas</h3><table class="stats-table">${hero.customAbilities.map((ab) => `<tr><td>${esc(ab.slot)}</td><td>${esc(ab.label)} <span class="raw-id">(${esc(ab.id)})</span></td></tr>`).join('')}</table></section>`);
        }

        const heroAntiques = state.catalog.items.filter((it) => it.isAntique && (it.directHeroes || []).includes(shortId));
        if (heroAntiques.length > 0) {
            sections.push(`<section class="drawer-section"><h3>★ Antigüedades en su pool (${heroAntiques.length})</h3><div class="link-chips">${heroAntiques.map((it) => `<button type="button" class="link-chip" data-open-item="${esc(it.id)}">${renderIcon(it.icon, it.name, 'sm')}<span>${esc(it.name)}</span></button>`).join('')}</div></section>`);
        }

        const heroShop = state.catalog.items.filter((it) => !it.isAntique && !it.isTome && (it.directHeroes || []).includes(shortId));
        if (heroShop.length > 0) {
            sections.push(`<section class="drawer-section"><h3>Ítems en su pool de tienda (${heroShop.length})</h3><div class="link-chips">${heroShop.map((it) => `<button type="button" class="link-chip" data-open-item="${esc(it.id)}">${renderIcon(it.icon, it.name, 'sm')}<span>${esc(it.name)}</span></button>`).join('')}</div></section>`);
        }

        if (hero.tomes.length > 0) {
            sections.push(`<section class="drawer-section"><h3>Tomos de Habilidad</h3><div class="link-chips">${hero.tomes.map((t) => `<button type="button" class="link-chip" data-open-item="${esc(t.id)}">📖 ${esc(t.name)} (${t.cost}g)</button>`).join('')}</div></section>`);
        }

        if (hero.relics.length > 0) {
            sections.push(`<section class="drawer-section"><h3>Reliquias Exclusivas</h3><div class="link-chips">${hero.relics.map((r) => `<button type="button" class="link-chip" data-open-relic="${esc(r.id)}">✦ ${esc(r.name)} (${r.cost}g)</button>`).join('')}</div></section>`);
        }

        const heroAffixes = state.catalog.affixes.filter((a) => a.hero === shortId);
        if (heroAffixes.length > 0) {
            const list = heroAffixes.map((af) => `<div class="relic-affix-card"><div class="relic-affix-head"><strong>${esc(af.name)}</strong><span class="badge badge-${esc(af.pool)}">${esc(POOL_LABELS[af.pool] || af.pool)}</span></div>${af.effects.map((ef) => `<div class="tier-row"><span>${esc(ef.label)}</span><div class="tier-values">${ef.values.map((v, i) => `<span class="tier-chip t${Math.min(i + 1, 4)}">${esc(v)}</span>`).join('')}</div></div>`).join('')}</div>`).join('');
            sections.push(`<section class="drawer-section"><h3>Modificadores de Habilidad (${heroAffixes.length})</h3>${list}</section>`);
        }

        els.body.innerHTML = sections.join('');
    }

    function bindEvents() {
        document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => C.setActiveTab(btn.dataset.tab)));
        document.querySelectorAll('.kpi-card[data-jump-tab]').forEach((card) => {
            card.addEventListener('click', () => C.setActiveTab(card.dataset.jumpTab));
        });

        el.btnRefresh.addEventListener('click', () => loadCatalog(true));

        el.itemSearch.addEventListener('input', (e) => { state.itemQuery = e.target.value; renderItems(); });
        el.itemHeroSelect.addEventListener('change', (e) => { state.itemHero = e.target.value; renderItems(); });
        el.itemEventPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.itemEventFilter = p.dataset.event;
            el.itemEventPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderItems();
        });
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
            }
        });
        el.btnClearComponents.addEventListener('click', () => {
            if (hud.clearAll()) {
                hud.showFeedback(el.combinerFeedback, 'Inventario limpiado.', 'info');
                renderCombiner();
            }
        });
        el.componentPicker.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-owned]');
            if (!btn) return;
            const res = hud.addItem(btn.dataset.addOwned, false);
            if (!res.ok) hud.showFeedback(el.combinerFeedback, 'Inventario (6/6) y Stash (3/3) llenos.', 'warn');
            else if (res.zone === 'stash') hud.showFeedback(el.combinerFeedback, `${state.itemsById.get(btn.dataset.addOwned)?.name || btn.dataset.addOwned} agregado al Stash.`, 'info');
            renderCombiner();
        });

        el.combinerMatchPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.matchFilter = p.dataset.match;
            el.combinerMatchPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderCombiner();
        });
        el.combinerActivePills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.activeFilter = p.dataset.active;
            el.combinerActivePills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderCombiner();
        });
        el.combinerAntiquePills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.antiqueFilter = p.dataset.antique;
            el.combinerAntiquePills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderCombiner();
        });
        el.combinerHeroSelect.addEventListener('change', (e) => { state.combinerHero = e.target.value; renderCombiner(); });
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

        el.antiqueTrackerSearch.addEventListener('input', (e) => { state.antiqueTrackerQuery = e.target.value; renderAntiquesTracker(); });
        el.antiqueTrackerHeroSelect.addEventListener('change', (e) => { state.antiqueTrackerHero = e.target.value; renderAntiquesTracker(); });
        el.antiqueTrackerPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.antiqueTrackerStatus = p.dataset.status;
            el.antiqueTrackerPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderAntiquesTracker();
        });
        el.btnResetAntiques.addEventListener('click', () => {
            if (state.craftedAntiques.size === 0) return;
            if (!window.confirm('¿Reiniciar todo tu progreso guardado de antigüedades?')) return;
            state.craftedAntiques.clear();
            saveCraftedAntiques(state.craftedAntiques);
            updateAntiqueProgressUI();
            renderItems();
            renderCombiner();
            renderAntiquesTracker();
            if (drawer.getCurrent()?.type === 'item') drawer.rerender();
        });

        el.relicSearch.addEventListener('input', (e) => { state.relicQuery = e.target.value; renderRelics(); });
        el.relicHeroSelect.addEventListener('change', (e) => { state.relicHero = e.target.value; renderRelics(); });
        el.relicFilterPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.relicFilter = p.dataset.filter;
            el.relicFilterPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderRelics();
        });

        el.affixSearch.addEventListener('input', (e) => { state.affixQuery = e.target.value; state.affixLimit = 120; renderAffixes(); });
        el.affixHeroSelect.addEventListener('change', (e) => { state.affixHero = e.target.value; state.affixLimit = 120; renderAffixes(); });
        el.affixPoolPills.addEventListener('click', (e) => {
            const p = e.target.closest('.pill');
            if (!p) return;
            state.affixPool = p.dataset.pool;
            state.affixLimit = 120;
            el.affixPoolPills.querySelectorAll('.pill').forEach((x) => x.classList.toggle('active', x === p));
            renderAffixes();
        });

        el.heroSearch.addEventListener('input', (e) => { state.heroQuery = e.target.value; renderHeroes(); });

        document.addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-toggle-antique]');
            if (cb) toggleAntiqueCrafted(cb.dataset.toggleAntique, cb.checked);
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
                return;
            }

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
