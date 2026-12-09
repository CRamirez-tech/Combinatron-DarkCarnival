(() => {
    'use strict';

    const CONFIG = window.COMBINATRON_CONFIG || {
        assetBaseUrl: '/',
        catalogUrl: '/api/catalog',
        refreshUrl: '/api/refresh',
        itemUrlBase: '/api/item/',
    };

    const CATEGORY_LABELS = {
        craftable: 'Combinable',
        antique: 'Antigüedad',
        tome: 'Tomo',
        tool: 'Socket / Herramienta',
        consumable: 'Consumible',
        utility: 'Utilidad',
        component: 'Componente Base',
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

    const STORAGE_KEY_ANTIQUES = 'combinatron_crafted_antiques_v1';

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
            // Ignore storage quota/private mode errors gracefully
        }
    }

    const state = {
        catalog: null,
        itemsById: new Map(),
        relicsById: new Map(),
        affixesById: new Map(),
        heroesById: new Map(),

        // Persisted antique achievement progress (localStorage)
        craftedAntiques: loadCraftedAntiques(),
        antiqueTrackerStatus: 'all', // 'all' | 'pending' | 'done'
        antiqueTrackerHero: '',
        antiqueTrackerQuery: '',

        activeTab: 'items',
        itemFilter: 'all',
        itemEventFilter: 'active', // 'active' | 'all' | 'exclusive' | 'inactive'
        itemHero: '',
        itemQuery: '',
        relicFilter: 'active',
        relicHero: '',
        relicQuery: '',
        affixPool: 'all',
        affixHero: '',
        affixQuery: '',
        affixLimit: 120,
        heroQuery: '',

        // Interactive combiner multiset: array of component IDs
        ownedComponents: [],
        componentQuery: '',
        combinerActiveFilter: 'active', // 'active' | 'all' | 'inactive'
        combinerOriginFilter: 'all',    // 'all' | 'custom' | 'base'
        combinerAntiqueFilter: 'all',   // 'all' | 'antique' | 'non-antique'
        combinerHero: '',
        combinerViewMode: 'cards',      // 'cards' | 'tree'
        treeFocusId: null,
        treePathIdx: 0,
        treeZoom: 1,

        // Drawer history & simulator state
        drawerStack: [],
        currentDrawer: null,
        simStatTier: 0,
        simActiveTier: 0,
        simRecipePathIdx: 0,
        simRelicAffixTiers: {}, // { affixId: 0..4 }
    };

    // DOM references
    const el = {
        statusBanner: document.getElementById('statusBanner'),
        generatedAtLabel: document.getElementById('generatedAtLabel'),
        btnRefresh: document.getElementById('btnRefresh'),

        kpiCraftables: document.getElementById('kpiCraftables'),
        kpiCraftablesSub: document.getElementById('kpiCraftablesSub'),
        kpiAntiques: document.getElementById('kpiAntiques'),
        kpiAntiquesBar: document.getElementById('kpiAntiquesBar'),
        kpiAntiquesSub: document.getElementById('kpiAntiquesSub'),
        tabAntiquesCounter: document.getElementById('tabAntiquesCounter'),
        kpiRelics: document.getElementById('kpiRelics'),
        kpiAffixes: document.getElementById('kpiAffixes'),
        kpiHeroes: document.getElementById('kpiHeroes'),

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

        itemSearch: document.getElementById('itemSearch'),
        itemHeroSelect: document.getElementById('itemHeroSelect'),
        itemEventPills: document.getElementById('itemEventPills'),
        itemCategoryPills: document.getElementById('itemCategoryPills'),
        itemCountLabel: document.getElementById('itemCountLabel'),
        itemsGrid: document.getElementById('itemsGrid'),

        ownedBag: document.getElementById('ownedBag'),
        btnClearComponents: document.getElementById('btnClearComponents'),
        componentSearch: document.getElementById('componentSearch'),
        componentPicker: document.getElementById('componentPicker'),
        combinerCountLabel: document.getElementById('combinerCountLabel'),
        combinerActivePills: document.getElementById('combinerActivePills'),
        combinerOriginPills: document.getElementById('combinerOriginPills'),
        combinerAntiquePills: document.getElementById('combinerAntiquePills'),
        combinerHeroSelect: document.getElementById('combinerHeroSelect'),
        combinerViewToggle: document.getElementById('combinerViewToggle'),
        combinerGrid: document.getElementById('combinerGrid'),
        combinerTreeStage: document.getElementById('combinerTreeStage'),
        treeRootSelect: document.getElementById('treeRootSelect'),
        treePathBar: document.getElementById('treePathBar'),
        treeViewport: document.getElementById('treeViewport'),
        treeCanvas: document.getElementById('treeCanvas'),
        btnTreeZoomOut: document.getElementById('btnTreeZoomOut'),
        btnTreeZoomReset: document.getElementById('btnTreeZoomReset'),
        btnTreeZoomIn: document.getElementById('btnTreeZoomIn'),
        btnTreeOpenDrawer: document.getElementById('btnTreeOpenDrawer'),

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

        drawerBackdrop: document.getElementById('drawerBackdrop'),
        detailDrawer: document.getElementById('detailDrawer'),
        btnDrawerBack: document.getElementById('btnDrawerBack'),
        btnDrawerClose: document.getElementById('btnDrawerClose'),
        drawerIcon: document.getElementById('drawerIcon'),
        drawerBadges: document.getElementById('drawerBadges'),
        drawerTitle: document.getElementById('drawerTitle'),
        drawerRawId: document.getElementById('drawerRawId'),
        drawerBody: document.getElementById('drawerBody'),
    };

    function esc(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fmtNum(num) {
        if (Number.isInteger(num)) {
            return num.toLocaleString('es-ES');
        }
        return Number(num.toFixed(2)).toString();
    }

    function iconUrl(relPath) {
        if (!relPath) return null;
        if (/^https?:\/\//i.test(relPath) || relPath.startsWith('/')) return relPath;
        return (CONFIG.assetBaseUrl || '/') + relPath;
    }

    function renderIcon(relPath, alt, variant = 'item') {
        const clsMap = {
            item: 'game-icon',
            relic: 'game-icon game-icon-relic',
            hero: 'game-icon game-icon-hero',
            sm: 'game-icon-sm',
            tree: 'game-icon-tree',
        };
        const isSvg = typeof relPath === 'string' && relPath.toLowerCase().endsWith('.svg');
        const cls = (clsMap[variant] || 'game-icon') + (isSvg && variant !== 'sm' ? ' game-icon-svg' : '');
        const url = iconUrl(relPath);
        if (!url) {
            if (variant === 'sm') return '';
            const glyph = variant === 'relic' ? '✦' : (variant === 'hero' ? '⚑' : '❖');
            return `<span class="${cls} game-icon-fallback" aria-hidden="true">${glyph}</span>`;
        }
        return `<img class="${cls}" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
    }

    function setDrawerIcon(relPath, alt, kind = 'item') {
        const url = iconUrl(relPath);
        el.drawerIcon.classList.remove('is-relic', 'is-hero');
        if (!url) {
            el.drawerIcon.hidden = true;
            el.drawerIcon.innerHTML = '';
            return;
        }
        if (kind === 'relic') el.drawerIcon.classList.add('is-relic');
        if (kind === 'hero') el.drawerIcon.classList.add('is-hero');
        el.drawerIcon.hidden = false;
        el.drawerIcon.innerHTML = `<img src="${esc(url)}" alt="${esc(alt)}">`;
    }

    function getTotalHeroesCount() {
        return state.catalog ? state.catalog.heroes.length : 29;
    }

    function getAchievementAntiqueIds() {
        if (!state.catalog) return [];
        const list = state.catalog.achievements?.discoverAllAntiques || [];
        if (list.length > 0) return list;
        return state.catalog.items
            .filter((it) => it.isAntique && it.activeInEvent)
            .map((it) => it.id);
    }

    function isAntiqueCrafted(itemId) {
        return state.craftedAntiques.has(itemId);
    }

    function toggleAntiqueCrafted(itemId, checked) {
        if (checked) {
            state.craftedAntiques.add(itemId);
        } else {
            state.craftedAntiques.delete(itemId);
        }
        saveCraftedAntiques(state.craftedAntiques);
        updateAntiqueProgressUI();
        renderItems();
        renderCombiner();
        renderAntiquesTracker();
        if (state.currentDrawer && state.currentDrawer.type === 'item' && state.currentDrawer.id === itemId) {
            renderCurrentDrawer();
        }
    }

    function updateAntiqueProgressUI() {
        const achIds = getAchievementAntiqueIds();
        const total = achIds.length;
        const done = achIds.filter((id) => state.craftedAntiques.has(id)).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        if (el.kpiAntiques) el.kpiAntiques.textContent = `${done} / ${total}`;
        if (el.kpiAntiquesBar) el.kpiAntiquesBar.style.width = `${pct}%`;
        if (el.kpiAntiquesSub) {
            el.kpiAntiquesSub.textContent = done === total && total > 0
                ? '🏆 ¡Logro completado!'
                : `Faltan ${total - done} · guardado local`;
        }
        if (el.tabAntiquesCounter) el.tabAntiquesCounter.textContent = `${done}/${total}`;
        if (el.achProgressCount) el.achProgressCount.textContent = `${done} / ${total}`;
        if (el.achProgressPct) {
            el.achProgressPct.textContent = done === total && total > 0
                ? '🏆 ¡100% completado! Todas las antigüedades conseguidas'
                : `${pct}% completado · faltan ${total - done}`;
        }
        if (el.achProgressBar) el.achProgressBar.style.width = `${pct}%`;
        if (el.achievementHero) el.achievementHero.classList.toggle('completed', total > 0 && done === total);
    }

    function renderAntiqueCheckbox(item, compact = false) {
        if (!item || !item.isAntique) return '';
        const checked = isAntiqueCrafted(item.id);
        const text = compact
            ? (checked ? 'Conseguida' : 'Marcar')
            : (checked ? 'Conseguida ✓' : 'Marcar conseguida');
        return `
            <label class="antique-check-label ${checked ? 'checked' : ''}" data-stop-card="1" title="Guardar progreso en localStorage">
                <input type="checkbox" data-toggle-antique="${esc(item.id)}" ${checked ? 'checked' : ''}>
                <span>${text}</span>
            </label>`;
    }

    function isBaseRecipe(item) {
        return Boolean(item && item.recipe && !item.recipe.obsolete && item.recipe.origin === 'base');
    }

    function renderPriceStack(item) {
        const total = item.totalCost || item.cost || 0;
        const hasRecipe = item.recipe && !item.recipe.obsolete;
        const recipeCost = hasRecipe ? (item.recipe.cost || 0) : 0;

        if (!hasRecipe) {
            return total > 0 ? `<span class="gold-tag">${total.toLocaleString('es-ES')}g</span>` : '';
        }

        const totalHtml = total > 0
            ? `<span class="gold-tag" title="Costo total incluyendo componentes y receta">Total ${total.toLocaleString('es-ES')}g</span>`
            : '';
        const recipeHtml = recipeCost > 0
            ? `<span class="recipe-subtag">Receta ${recipeCost.toLocaleString('es-ES')}g</span>`
            : '<span class="recipe-subtag">Receta 0g</span>';

        return `<div class="price-stack">${totalHtml}${recipeHtml}</div>`;
    }

    function renderAvailabilityBadges(entity) {
        const totalHeroes = getTotalHeroesCount();
        const out = [];
        if (entity.activeInEvent === false) {
            out.push('<span class="badge badge-inactive">⊘ Inactivo en evento</span>');
        } else if (entity.heroAvailability === 'exclusive') {
            const count = (entity.availableHeroes || []).length;
            out.push(`<span class="badge badge-Hero" title="Aparece solo en ${count} de ${totalHeroes} héroes">⚑ ${count}/${totalHeroes} héroes</span>`);
        }
        return out.join('');
    }

    function renderDescriptionHtml(entity) {
        const sections = entity.descriptionSections || [];
        if (sections.length === 0 && !entity.lore) {
            return '';
        }
        const blocks = sections.map((sec) => `
            <div>
                ${sec.heading ? `<div class="desc-block-heading">${esc(sec.heading)}</div>` : ''}
                ${sec.body ? `<div class="desc-block-body">${esc(sec.body)}</div>` : ''}
            </div>`
        ).join('');
        const loreHtml = entity.lore ? `<div class="desc-lore">${esc(entity.lore)}</div>` : '';
        return `<div class="item-description-box">${blocks}${loreHtml}</div>`;
    }

    function renderAvailabilitySection(entity, isRelic = false) {
        const totalHeroes = getTotalHeroesCount();
        const active = entity.activeInEvent !== false;
        const statusBadge = active
            ? '<span class="badge badge-stat">✓ Activo en Dark Carnival</span>'
            : '<span class="badge badge-inactive">⊘ No activo actualmente en el evento</span>';

        const extraBadges = [];
        if (entity.inLimitedTimeOffer) {
            extraBadges.push('<span class="badge badge-antique">★ Oferta por tiempo limitado</span>');
        }

        let heroInfoHtml = '';
        if (!active) {
            heroInfoHtml = '<p class="muted-text">Este elemento existe en los archivos del modo pero no figura en los pools activos de ningún héroe ni en la tienda del evento actual.</p>';
        } else if (entity.heroAvailability === 'all') {
            heroInfoHtml = `<p class="muted-text">Disponible para los <strong>${totalHeroes} héroes</strong> jugables del evento.</p>`;
        } else {
            const heroChips = (list) => list.map((hId) => {
                const h = state.heroesById.get(hId);
                const hName = h ? h.name : hId;
                const hImg = h?.icon ? `<img class="hero-chip-icon" src="${esc(iconUrl(h.icon))}" alt="${esc(hName)}">` : '';
                return `<button type="button" class="link-chip" data-open-hero="${esc(hId)}">${hImg}<span>${esc(hName)}</span></button>`;
            }).join('');

            if (isRelic) {
                const prim = entity.primaryHeroes || [];
                const flex = (entity.flexHeroes || []).filter((id) => !prim.includes(id));
                heroInfoHtml = `
                    <div class="muted-text">Exclusiva para <strong>${(entity.availableHeroes || []).length} de ${totalHeroes} héroes</strong>:</div>
                    ${prim.length > 0 ? `<div class="card-subtitle">Pool principal (${prim.length}):</div><div class="link-chips">${heroChips(prim)}</div>` : ''}
                    ${flex.length > 0 ? `<div class="card-subtitle">Pool flexible (${flex.length}):</div><div class="link-chips">${heroChips(flex)}</div>` : ''}`;
            } else {
                const list = entity.availableHeroes || [];
                heroInfoHtml = `
                    <div class="muted-text">Aparece exclusivamente para <strong>${list.length} de ${totalHeroes} héroes</strong>:</div>
                    <div class="link-chips">${heroChips(list)}</div>`;
            }
        }

        return `
            <section class="drawer-section">
                <h3>Disponibilidad en el Evento</h3>
                <div class="availability-box">
                    <div class="badges">${statusBadge}${extraBadges.join('')}</div>
                    ${heroInfoHtml}
                </div>
            </section>`;
    }

    function showStatus(msg, isError = false) {
        el.statusBanner.classList.remove('hidden', 'error');
        if (isError) {
            el.statusBanner.classList.add('error');
            el.statusBanner.innerHTML = `<span>⚠ ${esc(msg)}</span>`;
        } else {
            el.statusBanner.innerHTML = `<div class="spinner" aria-hidden="true"></div><span>${esc(msg)}</span>`;
        }
    }

    function hideStatus() {
        el.statusBanner.classList.add('hidden');
    }

    // -----------------------------------------------------------------------
    // Data Loading
    // -----------------------------------------------------------------------
    async function loadCatalog(forceRefresh = false) {
        showStatus(forceRefresh ? 'Re-analizando archivos de /extraido...' : 'Cargando catálogo desde /extraido...');
        try {
            const url = forceRefresh
                ? CONFIG.refreshUrl
                : CONFIG.catalogUrl;

            if (forceRefresh) {
                const refreshResp = await fetch(url, { method: 'POST' });
                if (!refreshResp.ok) {
                    throw new Error(`HTTP ${refreshResp.status} al refrescar caché`);
                }
            }

            const resp = await fetch(CONFIG.catalogUrl + (forceRefresh ? '?refresh=1' : ''));
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status} al cargar el catálogo`);
            }

            const data = await resp.json();
            hydrateCatalog(data);
            hideStatus();
        } catch (err) {
            console.error(err);
            showStatus(`No se pudo cargar el catálogo: ${err.message}`, true);
        }
    }

    function hydrateCatalog(data) {
        state.catalog = data;
        state.itemsById = new Map(data.items.map((it) => [it.id, it]));
        state.relicsById = new Map(data.relics.map((r) => [r.id, r]));
        state.affixesById = new Map(data.affixes.map((a) => [a.id, a]));
        state.heroesById = new Map(data.heroes.map((h) => [h.shortId, h]));

        // Update KPIs
        const s = data.summary || {};
        el.kpiCraftables.textContent = s.activeCraftables ?? s.craftableRecipes ?? 0;
        if (el.kpiCraftablesSub && s.customActiveCraftables !== undefined && s.baseActiveCraftables !== undefined) {
            el.kpiCraftablesSub.textContent = `${s.customActiveCraftables} evento · ${s.baseActiveCraftables} tienda`;
        }
        el.kpiAntiques.textContent = s.activeAntiques ?? s.antiques ?? 0;
        el.kpiRelics.textContent = s.activeRelics ?? s.totalRelics ?? 0;
        el.kpiAffixes.textContent = s.totalAffixes ?? 0;
        el.kpiHeroes.textContent = s.totalHeroes ?? 0;

        if (data.generatedAt) {
            const dt = new Date(data.generatedAt);
            const formatted = Number.isNaN(dt.getTime()) ? data.generatedAt : dt.toLocaleString();
            el.generatedAtLabel.innerHTML = `Fuente: <code>/extraido</code> · ${esc(formatted)}`;
        }

        // Populate Hero Select dropdowns across all tabs
        const affixHeroOpts = ['<option value="">Todos los héroes (29)</option>'];
        const genericHeroOpts = ['<option value="">Todos los héroes (29)</option>'];
        for (const h of data.heroes) {
            affixHeroOpts.push(`<option value="${esc(h.shortId)}">${esc(h.name)} (${h.affixCounts.total})</option>`);
            genericHeroOpts.push(`<option value="${esc(h.shortId)}">${esc(h.name)}</option>`);
        }
        el.affixHeroSelect.innerHTML = affixHeroOpts.join('');
        el.itemHeroSelect.innerHTML = genericHeroOpts.join('');
        el.combinerHeroSelect.innerHTML = genericHeroOpts.join('');
        el.relicHeroSelect.innerHTML = genericHeroOpts.join('');
        el.antiqueTrackerHeroSelect.innerHTML = genericHeroOpts.join('');

        updateAntiqueProgressUI();
        renderItems();
        renderCombiner();
        renderAntiquesTracker();
        renderRelics();
        renderAffixes();
        renderHeroes();
    }

    // -----------------------------------------------------------------------
    // Tab Switching
    // -----------------------------------------------------------------------
    function setActiveTab(tabName) {
        state.activeTab = tabName;
        document.querySelectorAll('.tab').forEach((btn) => {
            const isActive = btn.dataset.tab === tabName;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        document.querySelectorAll('.tab-panel').forEach((panel) => {
            panel.classList.toggle('active', panel.id === `tab-${tabName}`);
        });
    }

    // -----------------------------------------------------------------------
    // TAB 1: ITEMS & CHARACTERISTICS
    // -----------------------------------------------------------------------
    function renderItems() {
        if (!state.catalog) return;
        const q = state.itemQuery.trim().toLowerCase();
        const f = state.itemFilter;
        const ev = state.itemEventFilter;
        const hero = state.itemHero;

        const filtered = state.catalog.items.filter((item) => {
            if (ev === 'active' && !item.activeInEvent) return false;
            if (ev === 'inactive' && item.activeInEvent) return false;
            if (ev === 'exclusive' && item.heroAvailability !== 'exclusive') return false;
            if (hero !== '' && !(item.availableHeroes || []).includes(hero)) return false;

            if (f === 'craftable' && (!item.recipe || item.recipe.obsolete)) return false;
            if (f === 'base-recipe' && !isBaseRecipe(item)) return false;
            if (f === 'antique' && !item.isAntique) return false;
            if (f === 'tome' && !item.isTome) return false;
            if (f === 'tool' && !['tool', 'consumable', 'utility'].includes(item.category)) return false;
            if (f === 'component' && item.category !== 'component') return false;
            if (f === 'scalable' && !item.hasScaling) return false;

            if (q !== '') {
                const inMain = `${item.name} ${item.id} ${item.notes || ''}`.toLowerCase().includes(q);
                if (inMain) return true;
                const inStats = item.stats.some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q));
                if (inStats) return true;
                const inOverride = item.levelsOverride.some((st) => `${st.label} ${st.key}`.toLowerCase().includes(q));
                if (inOverride) return true;
                if (item.recipe && item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(q)))) {
                    return true;
                }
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
            if (item.recipe && !item.recipe.obsolete) {
                if (item.recipe.origin === 'base') {
                    badges.push('<span class="badge badge-base-recipe">🛒 Tienda Dota 2</span>');
                } else {
                    badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
                }
            }
            if (item.isAntique) {
                badges.push('<span class="badge badge-antique">★ Antigüedad</span>');
            }
            if (item.isTome) {
                badges.push('<span class="badge badge-tome">📖 Tomo</span>');
            }
            if (!item.isAntique && !item.isTome && !(item.recipe && !item.recipe.obsolete)) {
                badges.push(`<span class="badge badge-${esc(item.category)}">${esc(CATEGORY_LABELS[item.category] || item.category)}</span>`);
            }
            if (item.hasScaling) {
                badges.push('<span class="badge badge-stat">⚡ Escalable</span>');
            }
            if (item.usedIn.length > 0) {
                badges.push(`<span class="badge badge-component">Usado en ${item.usedIn.length}</span>`);
            }
            const availBadge = renderAvailabilityBadges(item);
            if (availBadge) badges.push(availBadge);

            const costBadge = renderPriceStack(item);

            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const firstPath = item.recipe.paths[0];
                const chips = firstPath
                    .map((c) => {
                        const cItem = state.itemsById.get(c.id);
                        return `<span class="formula-chip">${renderIcon(cItem?.icon, c.name, 'sm')}${esc(c.name)}</span>`;
                    })
                    .join('<span class="formula-plus">+</span>');
                const recCost = item.recipe.cost > 0 ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost}g)</span>` : '';
                const altHint = item.recipe.paths.length > 1 ? ` <span class="card-subtitle">(+${item.recipe.paths.length - 1} rutas)</span>` : '';
                const recipeLabel = item.recipe.origin === 'base' ? 'Receta Tienda' : 'Combinación';
                recipeHtml = `
                    <div class="recipe-preview">
                        <div class="recipe-preview-label">${recipeLabel}${altHint}</div>
                        <div class="formula-chips">${chips}${recCost}</div>
                    </div>`;
            }

            let statsHtml = '';
            if (item.stats.length > 0) {
                const topStats = item.stats.slice(0, 4);
                const rows = topStats
                    .map((st) => `<div class="stat-mini-row"><span>${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`)
                    .join('');
                const more = item.stats.length > 4 ? `<div class="card-subtitle">+${item.stats.length - 4} características más...</div>` : '';
                statsHtml = `<div class="stat-mini-list">${rows}${more}</div>`;
            } else if (item.levelsOverride.length > 0) {
                const statCount = item.levelsOverride.filter((x) => x.scaling === 'stat').length;
                const actCount = item.levelsOverride.filter((x) => x.scaling === 'active').length;
                statsHtml = `<div class="card-subtitle">Escala ${statCount} stats pasivas y ${actCount} activas con Affixes de Ítem.</div>`;
            }

            const crafted = item.isAntique && isAntiqueCrafted(item.id);
            const antiqueFooter = item.isAntique
                ? `<div class="card-check-row">${renderAntiqueCheckbox(item, false)}${item.inAntiqueAchievement ? '<span class="badge badge-antique">🏆 Logro</span>' : ''}</div>`
                : '';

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
                        ${costBadge}
                    </div>
                    <div class="badges">${badges.join('')}</div>
                    ${recipeHtml}
                    ${statsHtml}
                    ${antiqueFooter}
                </article>`;
        }).join('');
    }

    // -----------------------------------------------------------------------
    // TAB 2: INTERACTIVE COMBINER
    // -----------------------------------------------------------------------
    function renderCombiner() {
        if (!state.catalog) return;

        // 1. Owned bag chips
        if (state.ownedComponents.length === 0) {
            el.ownedBag.innerHTML = '<span class="empty-hint">Haz clic en los componentes de abajo para agregarlos a tu inventario.</span>';
        } else {
            el.ownedBag.innerHTML = state.ownedComponents.map((id, idx) => {
                const item = state.itemsById.get(id);
                const name = item ? item.name : id;
                return `<button type="button" class="owned-chip" data-remove-owned="${idx}" title="Quitar">${renderIcon(item?.icon, name, 'sm')}${esc(name)} ✕</button>`;
            }).join('');
        }

        // 2. Component picker list
        const cq = state.componentQuery.trim().toLowerCase();
        const originFilter = state.combinerOriginFilter;
        const comps = state.catalog.recipeComponents
            .map((c) => {
                const count = originFilter === 'custom'
                    ? (c.usedInCustomCount ?? c.usedInCount)
                    : (originFilter === 'base' ? (c.usedInBaseCount ?? 0) : c.usedInCount);
                return { ...c, displayCount: count };
            })
            .filter((c) => {
                if (c.displayCount <= 0) return false;
                if (!cq) return true;
                return `${c.name} ${c.id}`.toLowerCase().includes(cq);
            })
            .sort((a, b) => (b.displayCount - a.displayCount) || a.name.localeCompare(b.name));

        el.componentPicker.innerHTML = comps.map((c) => `
            <button type="button" class="picker-item" data-add-owned="${esc(c.id)}">
                <span class="picker-item-left">${renderIcon(c.icon, c.name, 'sm')}<span>+ ${esc(c.name)}</span></span>
                <span class="picker-count">en ${c.displayCount} receta${c.displayCount === 1 ? '' : 's'}</span>
            </button>`
        ).join('');

        // 3. Evaluate all active recipes against ownedComponents multiset
        const ownedCounts = {};
        for (const id of state.ownedComponents) {
            ownedCounts[id] = (ownedCounts[id] || 0) + 1;
        }

        const results = [];
        for (const item of state.catalog.items) {
            if (!item.recipe || item.recipe.obsolete) continue;

            // Filter by event active status
            if (state.combinerActiveFilter === 'active' && !item.activeInEvent) continue;
            if (state.combinerActiveFilter === 'inactive' && item.activeInEvent) continue;

            // Filter by recipe origin (Dark Carnival custom vs Dota 2 shop)
            const recOrigin = item.recipe.origin || 'custom';
            if (state.combinerOriginFilter === 'custom' && recOrigin !== 'custom') continue;
            if (state.combinerOriginFilter === 'base' && recOrigin !== 'base') continue;

            // Filter by antique status
            if (state.combinerAntiqueFilter === 'antique' && !item.isAntique) continue;
            if (state.combinerAntiqueFilter === 'antique-missing' && (!item.inAntiqueAchievement || isAntiqueCrafted(item.id))) continue;
            if (state.combinerAntiqueFilter === 'non-antique' && item.isAntique) continue;

            // Filter by hero pool
            if (state.combinerHero !== '' && !(item.availableHeroes || []).includes(state.combinerHero)) continue;

            let best = null;
            item.recipe.paths.forEach((path, pathIdx) => {
                const temp = { ...ownedCounts };
                const matched = [];
                const missing = [];
                for (const req of path) {
                    if ((temp[req.id] || 0) > 0) {
                        temp[req.id]--;
                        matched.push(req);
                    } else {
                        missing.push(req);
                    }
                }
                const total = path.length;
                if (total === 0) return;
                const progress = matched.length / total;
                if (
                    !best ||
                    progress > best.progress ||
                    (progress === best.progress && matched.length > best.matched.length)
                ) {
                    best = {
                        pathIdx,
                        path,
                        matched,
                        missing,
                        total,
                        progress,
                        complete: missing.length === 0,
                    };
                }
            });

            if (best && (state.ownedComponents.length === 0 || best.matched.length > 0)) {
                results.push({ item, best });
            }
        }

        results.sort((a, b) => {
            if (a.best.complete !== b.best.complete) return a.best.complete ? -1 : 1;
            if (a.best.progress !== b.best.progress) return b.best.progress - a.best.progress;
            if (a.best.matched.length !== b.best.matched.length) return b.best.matched.length - a.best.matched.length;
            return a.item.name.localeCompare(b.item.name);
        });

        const readyCount = results.filter((r) => r.best.complete).length;
        const originTag = state.combinerOriginFilter === 'custom'
            ? ' · Dark Carnival'
            : (state.combinerOriginFilter === 'base' ? ' · Tienda Dota 2' : '');
        const filterTag = state.combinerAntiqueFilter === 'antique'
            ? ' (Antigüedades)'
            : (state.combinerAntiqueFilter === 'non-antique' ? ' (No antigüedades)' : '');
        el.combinerCountLabel.textContent = state.ownedComponents.length === 0
            ? `${results.length} recetas${originTag}${filterTag}`
            : `${readyCount} listas para combinar · ${results.length} coincidencias${originTag}${filterTag}`;

        const isTreeMode = state.combinerViewMode === 'tree';
        el.combinerGrid.hidden = isTreeMode;
        el.combinerTreeStage.hidden = !isTreeMode;

        if (isTreeMode) {
            renderGenealogyTree(results, ownedCounts);
            return;
        }

        if (results.length === 0) {
            el.combinerGrid.innerHTML = '<div class="empty-state">Ninguna receta coincide con los componentes y el filtro seleccionados.</div>';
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
                const cls = state.ownedComponents.length === 0 ? '' : (has ? 'have' : 'missing');
                const icon = state.ownedComponents.length === 0 ? '' : (has ? '✓ ' : '○ ');
                const reqItem = state.itemsById.get(req.id);
                return `<span class="formula-chip ${cls}">${renderIcon(reqItem?.icon, req.name, 'sm')}${icon}${esc(req.name)}</span>`;
            }).join('<span class="formula-plus">+</span>');

            const priceStack = renderPriceStack(item);

            const statusBadge = best.complete
                ? '<span class="badge badge-stat">✓ ¡Lista para combinar!</span>'
                : (state.ownedComponents.length > 0
                    ? `<span class="badge badge-craftable">${best.matched.length}/${best.total} componentes (${pct}%)</span>`
                    : `<span class="badge badge-craftable">${best.total} componentes</span>`);

            const originBadge = item.recipe.origin === 'base'
                ? '<span class="badge badge-base-recipe">🛒 Tienda Dota 2</span>'
                : (!item.isAntique ? '<span class="badge badge-craftable">❖ Dark Carnival</span>' : '');

            const antiqueBadge = item.isAntique
                ? '<span class="badge badge-antique">★ Antigüedad</span>'
                : '';

            const availBadge = renderAvailabilityBadges(item);

            const depth = getRecipeDepth(item.id);
            const genHint = depth >= 3
                ? `<span class="badge badge-Souvenir">${depth} generaciones</span>`
                : '';

            const crafted = item.isAntique && isAntiqueCrafted(item.id);
            const recCostChip = item.recipe.cost > 0
                ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost.toLocaleString('es-ES')}g)</span>`
                : '';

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
                        ${priceStack}
                    </div>
                    <div class="badges">${statusBadge}${originBadge}${antiqueBadge}${availBadge}${genHint}</div>
                    ${state.ownedComponents.length > 0 ? `<div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
                    <div class="formula-chips">${chips}${recCostChip}</div>
                    <div class="combo-card-footer">
                        ${item.isAntique
                            ? renderAntiqueCheckbox(item, true)
                            : `<span class="card-subtitle">${item.recipe.paths.length > 1 ? `${item.recipe.paths.length} rutas posibles` : 'Receta directa'}</span>`}
                        <button type="button" class="btn btn-sm btn-ghost" data-open-tree="${esc(item.id)}">🌳 Ver árbol</button>
                    </div>
                </article>`;
        }).join('');
    }

    function getRecipeDepth(itemId, visited = new Set()) {
        const item = state.itemsById.get(itemId);
        if (!item || !item.recipe || item.recipe.obsolete || item.recipe.paths.length === 0 || visited.has(itemId)) {
            return 1;
        }
        const nextVisited = new Set(visited);
        nextVisited.add(itemId);
        let maxChild = 0;
        for (const path of item.recipe.paths) {
            for (const comp of path) {
                const d = getRecipeDepth(comp.id, nextVisited);
                if (d > maxChild) maxChild = d;
            }
        }
        return 1 + maxChild;
    }

    function openInGenealogyTree(itemId) {
        if (!state.itemsById.has(itemId)) return;
        closeDrawer();
        setActiveTab('combiner');
        state.combinerViewMode = 'tree';
        state.treeFocusId = itemId;
        state.treePathIdx = 0;

        // If current filters would hide this item in the tree dropdown, relax them cleanly
        const targetItem = state.itemsById.get(itemId);
        if (
            (state.combinerActiveFilter === 'active' && !targetItem.activeInEvent) ||
            (state.combinerActiveFilter === 'inactive' && targetItem.activeInEvent)
        ) {
            state.combinerActiveFilter = 'all';
            el.combinerActivePills.querySelectorAll('.pill').forEach((p) => {
                p.classList.toggle('active', p.dataset.active === 'all');
            });
        }
        const targetOrigin = targetItem.recipe ? (targetItem.recipe.origin || 'custom') : null;
        if (targetOrigin && state.combinerOriginFilter !== 'all' && state.combinerOriginFilter !== targetOrigin) {
            state.combinerOriginFilter = 'all';
            el.combinerOriginPills.querySelectorAll('.pill').forEach((p) => {
                p.classList.toggle('active', p.dataset.origin === 'all');
            });
        }
        if (
            (state.combinerAntiqueFilter === 'antique' && !targetItem.isAntique) ||
            (state.combinerAntiqueFilter === 'non-antique' && targetItem.isAntique)
        ) {
            state.combinerAntiqueFilter = 'all';
            el.combinerAntiquePills.querySelectorAll('.pill').forEach((p) => {
                p.classList.toggle('active', p.dataset.antique === 'all');
            });
        }
        if (state.combinerHero !== '' && !(targetItem.availableHeroes || []).includes(state.combinerHero)) {
            state.combinerHero = '';
            el.combinerHeroSelect.value = '';
        }

        el.combinerViewToggle.querySelectorAll('.view-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.view === 'tree');
        });
        renderCombiner();
    }

    function renderGenealogyTree(results, ownedCounts) {
        if (results.length === 0 && !state.treeFocusId) {
            el.treeRootSelect.innerHTML = '<option value="">Sin recetas coincidentes</option>';
            el.treePathBar.hidden = true;
            el.treeCanvas.innerHTML = '<div class="empty-state">Ninguna receta coincide con los filtros actuales.</div>';
            return;
        }

        // Determine active focal item
        const resultIds = new Set(results.map((r) => r.item.id));
        const currentExists = state.treeFocusId && state.itemsById.has(state.treeFocusId);
        if (!currentExists || (results.length > 0 && !resultIds.has(state.treeFocusId) && state.itemsById.get(state.treeFocusId).recipe)) {
            const preferred = results.find((r) => r.item.id === 'item_treads_of_ermacor') || results[0];
            state.treeFocusId = preferred ? preferred.item.id : state.treeFocusId;
            state.treePathIdx = 0;
        }

        // Populate root selector dropdown (grouped by Antiques, Dark Carnival, and Dota 2 Shop)
        const antiques = results.filter((r) => r.item.isAntique);
        const dcOthers = results.filter((r) => !r.item.isAntique && (r.item.recipe?.origin || 'custom') !== 'base');
        const baseShop = results.filter((r) => !r.item.isAntique && r.item.recipe?.origin === 'base');
        const buildOpts = (list) => list.map(({ item, best }) => {
            const depth = getRecipeDepth(item.id);
            const genMark = depth >= 3 ? ` [${depth} gen.]` : '';
            const statusMark = state.ownedComponents.length > 0
                ? (best.complete ? ' ✓ Lista' : ` (${best.matched.length}/${best.total})`)
                : '';
            const sel = item.id === state.treeFocusId ? ' selected' : '';
            return `<option value="${esc(item.id)}"${sel}>${esc(item.name)}${genMark}${statusMark}</option>`;
        }).join('');

        let selectHtml = '';
        if (state.treeFocusId && !resultIds.has(state.treeFocusId) && state.itemsById.has(state.treeFocusId)) {
            const focused = state.itemsById.get(state.treeFocusId);
            selectHtml += `<optgroup label="Nodo enfocado"><option value="${esc(focused.id)}" selected>${esc(focused.name)}</option></optgroup>`;
        }
        if (antiques.length > 0) {
            selectHtml += `<optgroup label="★ Antigüedades (${antiques.length})">${buildOpts(antiques)}</optgroup>`;
        }
        if (dcOthers.length > 0) {
            selectHtml += `<optgroup label="❖ Dark Carnival (${dcOthers.length})">${buildOpts(dcOthers)}</optgroup>`;
        }
        if (baseShop.length > 0) {
            selectHtml += `<optgroup label="🛒 Tienda Dota 2 (${baseShop.length})">${buildOpts(baseShop)}</optgroup>`;
        }
        el.treeRootSelect.innerHTML = selectHtml || '<option value="">Sin recetas</option>';

        const focalItem = state.itemsById.get(state.treeFocusId);
        if (!focalItem) {
            el.treeCanvas.innerHTML = '<div class="empty-state">Selecciona una receta para visualizar su árbol genealógico.</div>';
            return;
        }

        // Alternate recipe paths bar (e.g., Trident 4 paths, Vambrace 3 paths)
        const focalPaths = (focalItem.recipe && !focalItem.recipe.obsolete) ? focalItem.recipe.paths : [];
        if (state.treePathIdx >= focalPaths.length) {
            state.treePathIdx = 0;
        }
        if (focalPaths.length > 1) {
            el.treePathBar.hidden = false;
            const pathBtns = focalPaths.map((p, idx) => {
                const label = p.map((c) => c.name).join(' + ');
                return `<button type="button" class="tier-btn ${idx === state.treePathIdx ? 'active' : ''}" data-gtree-path="${idx}" title="${esc(label)}">Ruta #${idx + 1}</button>`;
            }).join('');
            el.treePathBar.innerHTML = `<span>Rutas alternativas para <strong>${esc(focalItem.name)}</strong>:</span><div class="tier-btn-group">${pathBtns}</div>`;
        } else {
            el.treePathBar.hidden = true;
        }

        // Upper generation: Items that this focal item evolves INTO (usedIn)
        let evolvedHtml = '';
        if (focalItem.usedIn && focalItem.usedIn.length > 0) {
            const evolvedCards = focalItem.usedIn.map((u) => {
                const upItem = state.itemsById.get(u.id);
                const isAnt = upItem && upItem.isAntique;
                return `
                    <div class="gtree-node-card is-evolved ${isAnt ? 'is-antique' : ''}" data-focus-tree="${esc(u.id)}">
                        <div class="gtree-node-top">
                            <div class="gtree-node-head">
                                ${renderIcon(upItem?.icon, u.name, 'tree')}
                                <span class="gtree-node-title">${esc(u.name)}</span>
                            </div>
                            <button type="button" class="gtree-info-btn" data-open-item="${esc(u.id)}" title="Ver ficha completa">ℹ</button>
                        </div>
                        <div class="gtree-node-meta">
                            ${isAnt ? '<span class="badge badge-antique">★ Antigüedad</span>' : '<span class="badge badge-craftable">❖ Evolución</span>'}
                            ${u.recipeCost > 0 ? `<span class="gtree-node-sub">Receta ${u.recipeCost}g</span>` : ''}
                        </div>
                    </div>`;
            }).join('');

            evolvedHtml = `
                <div class="gtree-evolved-wrap">
                    <div class="gtree-gen-label">▲ Evoluciona en (${focalItem.usedIn.length})</div>
                    <div class="gtree-evolved-row">${evolvedCards}</div>
                    <div class="gtree-stem-up" aria-hidden="true"></div>
                </div>`;
        }

        // Recursive downward genealogical tree of components
        const remainingOwned = { ...ownedCounts };
        const tree = buildClientRecipeTree(focalItem.id);

        function renderGenealogyBranch(node, isFocal, pathIdx) {
            const itemObj = state.itemsById.get(node.id);
            const hasRecipe = node.paths && node.paths.length > 0;
            const isAntique = itemObj ? itemObj.isAntique : false;

            let ownedMatch = false;
            if (!isFocal && (remainingOwned[node.id] || 0) > 0) {
                remainingOwned[node.id]--;
                ownedMatch = true;
            }

            const classes = ['gtree-node-card'];
            const isBaseRec = hasRecipe && itemObj?.recipe?.origin === 'base';
            if (isFocal) classes.push('is-focal');
            if (isAntique) classes.push('is-antique');
            else if (isBaseRec) classes.push('is-base-recipe');
            else if (hasRecipe) classes.push('is-craftable');
            if (ownedMatch) classes.push('is-owned');
            if (itemObj && isAntique && isAntiqueCrafted(itemObj.id)) classes.push('is-crafted');
            if (itemObj && itemObj.activeInEvent === false) classes.push('is-inactive');

            const metaBadges = [];
            if (isAntique) metaBadges.push('<span class="badge badge-antique">★ Antigüedad</span>');
            else if (isBaseRec) metaBadges.push('<span class="badge badge-base-recipe">🛒 Tienda</span>');
            else if (hasRecipe) metaBadges.push('<span class="badge badge-craftable">❖ Combinable</span>');
            else metaBadges.push('<span class="badge badge-component">Base</span>');

            if (itemObj) {
                const ab = renderAvailabilityBadges(itemObj);
                if (ab) metaBadges.push(ab);
            }
            if (ownedMatch) metaBadges.push('<span class="badge badge-stat">✓ En inventario</span>');
            if (node.optional) metaBadges.push('<span class="badge badge-component">Opcional</span>');
            const nodeTotalCost = itemObj?.totalCost || node.cost || 0;
            if (nodeTotalCost > 0) metaBadges.push(`<span class="gold-tag">${hasRecipe ? 'Total ' : ''}${nodeTotalCost.toLocaleString('es-ES')}g</span>`);

            const activePath = hasRecipe ? (node.paths[pathIdx] || node.paths[0]) : [];
            const recipePill = (hasRecipe && node.recipeCost > 0)
                ? `<div class="gtree-recipe-pill">📜 + Receta ${node.recipeCost.toLocaleString('es-ES')}g</div>`
                : '';

            const childrenHtml = activePath.length > 0
                ? `<div class="gtree-children">${activePath.map((child) => `<div class="gtree-child">${renderGenealogyBranch(child, false, 0)}</div>`).join('')}</div>`
                : '';

            const clickAttr = isFocal
                ? `data-open-item="${esc(node.id)}"`
                : `data-focus-tree="${esc(node.id)}"`;

            return `
                <div class="gtree-branch">
                    <div class="${classes.join(' ')}" ${clickAttr}>
                        <div class="gtree-node-top">
                            <div class="gtree-node-head">
                                ${renderIcon(itemObj?.icon, node.name, 'tree')}
                                <span class="gtree-node-title">${esc(node.name)}</span>
                            </div>
                            <button type="button" class="gtree-info-btn" data-open-item="${esc(node.id)}" title="Ver ficha completa">ℹ</button>
                        </div>
                        <div class="gtree-node-meta">${metaBadges.join('')}</div>
                        ${itemObj && isAntique ? renderAntiqueCheckbox(itemObj, true) : ''}
                        ${!isFocal && hasRecipe ? `<div class="gtree-node-sub">Clic para centrar (${node.paths.length > 1 ? `${node.paths.length} rutas` : 'receta'})</div>` : ''}
                    </div>
                    ${recipePill}
                    ${childrenHtml}
                </div>`;
        }

        el.treeCanvas.innerHTML = evolvedHtml + renderGenealogyBranch(tree, true, state.treePathIdx);
        applyTreeZoom();
    }

    function applyTreeZoom() {
        el.treeCanvas.style.transform = `scale(${state.treeZoom})`;
        el.btnTreeZoomReset.textContent = `${Math.round(state.treeZoom * 100)}%`;
    }

    // -----------------------------------------------------------------------
    // TAB 2B: ANTIQUES ACHIEVEMENT TRACKER (localStorage)
    // -----------------------------------------------------------------------
    function renderAntiquesTracker() {
        if (!state.catalog || !el.antiquesTrackerGrid) return;

        const achIds = getAchievementAntiqueIds();
        const q = state.antiqueTrackerQuery.trim().toLowerCase();
        const status = state.antiqueTrackerStatus;
        const hero = state.antiqueTrackerHero;

        const allAchItems = achIds
            .map((id) => state.itemsById.get(id))
            .filter(Boolean);

        const filtered = allAchItems.filter((item) => {
            const done = isAntiqueCrafted(item.id);
            if (status === 'done' && !done) return false;
            if (status === 'pending' && done) return false;
            if (hero !== '' && !(item.availableHeroes || []).includes(hero)) return false;

            if (q !== '') {
                const inMain = `${item.name} ${item.id}`.toLowerCase().includes(q);
                if (inMain) return true;
                if (item.recipe && item.recipe.paths.some((p) => p.some((c) => `${c.name} ${c.id}`.toLowerCase().includes(q)))) {
                    return true;
                }
                return false;
            }
            return true;
        });

        // Sort pending first, then alphabetically
        filtered.sort((a, b) => {
            const da = isAntiqueCrafted(a.id);
            const db = isAntiqueCrafted(b.id);
            if (da !== db) return da ? 1 : -1;
            return a.name.localeCompare(b.name);
        });

        el.antiqueTrackerCountLabel.textContent = `${filtered.length} de ${allAchItems.length} antigüedades`;

        if (filtered.length === 0) {
            el.antiquesTrackerGrid.innerHTML = '<div class="empty-state">No hay antigüedades que coincidan con esos filtros.</div>';
            return;
        }

        el.antiquesTrackerGrid.innerHTML = filtered.map((item) => {
            const done = isAntiqueCrafted(item.id);
            const priceStack = renderPriceStack(item);
            const availBadge = renderAvailabilityBadges(item);

            let recipeHtml = '';
            if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
                const firstPath = item.recipe.paths[0];
                const chips = firstPath
                    .map((c) => {
                        const cItem = state.itemsById.get(c.id);
                        return `<span class="formula-chip">${renderIcon(cItem?.icon, c.name, 'sm')}${esc(c.name)}</span>`;
                    })
                    .join('<span class="formula-plus">+</span>');
                const recCost = item.recipe.cost > 0 ? `<span class="formula-plus">+</span><span class="formula-chip">Receta (${item.recipe.cost}g)</span>` : '';
                recipeHtml = `
                    <div class="recipe-preview">
                        <div class="recipe-preview-label">Receta${item.recipe.paths.length > 1 ? ` (${item.recipe.paths.length} rutas)` : ''}</div>
                        <div class="formula-chips">${chips}${recCost}</div>
                    </div>`;
            }

            const heroPreview = (item.availableHeroes || []).length < getTotalHeroesCount()
                ? `<div class="card-subtitle">Héroes: ${(item.availableHeroes || []).slice(0, 5).map((hId) => esc(state.heroesById.get(hId)?.name || hId)).join(', ')}${(item.availableHeroes || []).length > 5 ? ` +${(item.availableHeroes || []).length - 5} más` : ''}</div>`
                : '<div class="card-subtitle">Disponible para todos los héroes (29/29)</div>';

            return `
                <article class="card ${done ? 'is-crafted' : ''}" data-open-item="${esc(item.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(item.icon, item.name, 'item')}
                            <div>
                                <h3 class="card-title">${esc(item.name)}</h3>
                                <div class="card-subtitle">${esc(item.id)}</div>
                            </div>
                        </div>
                        ${priceStack}
                    </div>
                    <div class="badges">
                        <span class="badge badge-antique">🏆 Logro Antigüedad</span>
                        ${availBadge}
                    </div>
                    ${recipeHtml}
                    ${heroPreview}
                    <div class="card-check-row">
                        ${renderAntiqueCheckbox(item, false)}
                        <button type="button" class="btn btn-sm btn-ghost" data-open-tree="${esc(item.id)}">🌳 Ver árbol</button>
                    </div>
                </article>`;
        }).join('');
    }

    // -----------------------------------------------------------------------
    // TAB 3: RELICS (SOUVENIRS)
    // -----------------------------------------------------------------------
    function renderRelics() {
        if (!state.catalog) return;
        const q = state.relicQuery.trim().toLowerCase();
        const f = state.relicFilter;
        const hero = state.relicHero;

        const filtered = state.catalog.relics.filter((r) => {
            if (hero !== '' && !(r.availableHeroes || []).includes(hero)) return false;

            if (f === 'active' && !r.activeInEvent) return false;
            if (f === 'inactive' && r.activeInEvent) return false;
            if (f === 'hasAffixes' && r.affixes.length === 0) return false;
            if (f === 'activatable' && !r.activatable) return false;
            if (f === 'Melee' && r.restriction !== 'Melee') return false;
            if (f === 'Ranged' && r.restriction !== 'Ranged') return false;

            if (q !== '') {
                const inMain = `${r.name} ${r.id} ${r.heroName || ''}`.toLowerCase().includes(q);
                if (inMain) return true;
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
            if (r.affixes.length > 0) {
                badges.push(`<span class="badge badge-Souvenir">✧ ${r.affixes.length} affix${r.affixes.length === 1 ? '' : 'es'}</span>`);
            }
            if (r.activatable) {
                badges.push('<span class="badge badge-active">⚡ Activable</span>');
            }
            if (r.restriction) {
                badges.push(`<span class="badge badge-Item">Solo ${esc(r.restriction)}</span>`);
            }
            if (r.heroName) {
                badges.push(`<span class="badge badge-Hero">⚑ ${esc(r.heroName)}</span>`);
            }
            const availBadge = renderAvailabilityBadges(r);
            if (availBadge) badges.push(availBadge);

            const statsRows = r.stats.slice(0, 4)
                .map((st) => `<div class="stat-mini-row"><span>${esc(st.label)}</span><strong>${esc(st.raw)}</strong></div>`)
                .join('');
            const more = r.stats.length > 4 ? `<div class="card-subtitle">+${r.stats.length - 4} stats más...</div>` : '';

            return `
                <article class="card ${r.activeInEvent === false ? 'is-inactive' : ''}" data-open-relic="${esc(r.id)}">
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(r.icon, r.name, 'relic')}
                            <div>
                                <h3 class="card-title">${esc(r.name)}</h3>
                                <div class="card-subtitle">${esc(r.id)}</div>
                            </div>
                        </div>
                        ${r.cost > 0 ? `<span class="gold-tag">${r.cost.toLocaleString('es-ES')}g</span>` : ''}
                    </div>
                    <div class="badges">${badges.join('')}</div>
                    <div class="stat-mini-list">${statsRows}${more}</div>
                </article>`;
        }).join('');
    }

    // -----------------------------------------------------------------------
    // TAB 4: AFFIXES (MODIFIERS)
    // -----------------------------------------------------------------------
    function renderAffixes() {
        if (!state.catalog) return;
        const q = state.affixQuery.trim().toLowerCase();
        const pool = state.affixPool;
        const hero = state.affixHero;

        const filtered = state.catalog.affixes.filter((a) => {
            if (pool !== 'all' && a.pool !== pool) return false;
            if (hero !== '' && a.hero !== hero) return false;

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
        const cardsHtml = visible.map((a) => {
            const badges = [`<span class="badge badge-${esc(a.pool)}">${esc(POOL_LABELS[a.pool] || a.pool)}</span>`];
            if (a.heroName) badges.push(`<span class="badge badge-Hero">${esc(a.heroName)}</span>`);
            if (a.eventNpc) badges.push(`<span class="badge badge-EventNPC">NPC: ${esc(a.eventNpc)}</span>`);
            if (a.targetName) badges.push(`<span class="badge badge-component">${esc(a.targetName)}</span>`);
            if (a.supportCondition) badges.push(`<span class="badge badge-Item">Soporte: ${esc(a.supportCondition)}</span>`);
            if (a.dropDisabled) badges.push('<span class="badge badge-warn">Drop desactivado</span>');

            const effectsHtml = a.effects.length > 0
                ? a.effects.map((ef) => {
                    const tiers = ef.values.map((v, i) => `<span class="tier-chip t${Math.min(i + 1, 4)}">${esc(v)}</span>`).join('');
                    return `
                        <div class="tier-row">
                            <span>${esc(ef.label)}</span>
                            <div class="tier-values">${tiers}</div>
                        </div>`;
                }).join('')
                : (a.eldritchModifier
                    ? `<div class="card-subtitle">Modificador Eldritch: <code>${esc(a.eldritchModifier)}</code></div>`
                    : '');

            const clickableAttr = (a.pool === 'Souvenir' && a.target && state.relicsById.has(a.target))
                ? `data-open-relic="${esc(a.target)}" title="Ver reliquia ${esc(a.targetName || a.target)}"`
                : (a.hero && state.heroesById.has(a.hero)
                    ? `data-open-hero="${esc(a.hero)}" title="Ver héroe ${esc(a.heroName || a.hero)}"`
                    : '');

            const iconVariant = a.hero ? 'hero' : (a.pool === 'Souvenir' ? 'relic' : 'item');

            return `
                <article class="card" ${clickableAttr}>
                    <div class="card-head">
                        <div class="card-title-wrap">
                            ${renderIcon(a.icon, a.name, iconVariant)}
                            <div>
                                <h3 class="card-title">${esc(a.name)}</h3>
                                <div class="card-subtitle">${esc(a.id)}</div>
                            </div>
                        </div>
                    </div>
                    <div class="badges">${badges.join('')}</div>
                    ${effectsHtml}
                </article>`;
        }).join('');

        const loadMoreHtml = filtered.length > visible.length
            ? `<div class="empty-state"><button type="button" class="btn" id="btnLoadMoreAffixes">Mostrar más (${visible.length} de ${filtered.length})</button></div>`
            : '';

        el.affixesGrid.innerHTML = cardsHtml + loadMoreHtml;
    }

    // -----------------------------------------------------------------------
    // TAB 5: HEROES
    // -----------------------------------------------------------------------
    function renderHeroes() {
        if (!state.catalog) return;
        const q = state.heroQuery.trim().toLowerCase();

        const filtered = state.catalog.heroes.filter((h) => {
            if (!q) return true;
            if (`${h.name} ${h.shortId}`.toLowerCase().includes(q)) return true;
            return h.customAbilities.some((ab) => `${ab.label} ${ab.id}`.toLowerCase().includes(q));
        });

        el.heroCountLabel.textContent = `${filtered.length} héroe${filtered.length === 1 ? '' : 's'}`;

        if (filtered.length === 0) {
            el.heroesGrid.innerHTML = '<div class="empty-state">No se encontraron héroes.</div>';
            return;
        }

        el.heroesGrid.innerHTML = filtered.map((h) => `
            <article class="card" data-open-hero="${esc(h.shortId)}">
                <div class="card-head">
                    <div class="card-title-wrap">
                        ${renderIcon(h.icon, h.name, 'hero')}
                        <div>
                            <h3 class="card-title">${esc(h.name)}</h3>
                            <div class="card-subtitle">${esc(h.id)}</div>
                        </div>
                    </div>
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

    // -----------------------------------------------------------------------
    // DETAIL SLIDE-OVER DRAWER (Items, Relics, Heroes)
    // -----------------------------------------------------------------------
    function openDrawer(descriptor, pushHistory = true) {
        if (pushHistory && state.currentDrawer) {
            state.drawerStack.push(state.currentDrawer);
        }
        state.currentDrawer = descriptor;
        state.simStatTier = 0;
        state.simActiveTier = 0;
        state.simRecipePathIdx = 0;
        state.simRelicAffixTiers = {};

        el.btnDrawerBack.hidden = state.drawerStack.length === 0;
        el.drawerBackdrop.hidden = false;
        el.detailDrawer.hidden = false;
        document.body.style.overflow = 'hidden';

        renderCurrentDrawer();
    }

    function closeDrawer() {
        el.drawerBackdrop.hidden = true;
        el.detailDrawer.hidden = true;
        document.body.style.overflow = '';
        state.drawerStack = [];
        state.currentDrawer = null;
    }

    function goDrawerBack() {
        const prev = state.drawerStack.pop();
        if (!prev) {
            closeDrawer();
            return;
        }
        openDrawer(prev, false);
    }

    function renderCurrentDrawer() {
        const cur = state.currentDrawer;
        if (!cur) return;

        if (cur.type === 'item') {
            renderItemDrawer(cur.id);
        } else if (cur.type === 'relic') {
            renderRelicDrawer(cur.id);
        } else if (cur.type === 'hero') {
            renderHeroDrawer(cur.id);
        }
    }

    function buildClientRecipeTree(itemId, visited = new Set(), depth = 0) {
        const item = state.itemsById.get(itemId);
        const node = {
            id: itemId,
            name: item ? item.name : itemId,
            cost: item ? item.cost : 0,
            recipeCost: 0,
            paths: [],
        };
        if (!item || !item.recipe || item.recipe.obsolete || visited.has(itemId) || depth >= 6) {
            return node;
        }
        const nextVisited = new Set(visited);
        nextVisited.add(itemId);
        node.recipeCost = item.recipe.cost;
        node.paths = item.recipe.paths.map((path) =>
            path.map((comp) => ({
                ...buildClientRecipeTree(comp.id, nextVisited, depth + 1),
                optional: comp.optional,
            }))
        );
        return node;
    }

    function renderTreeNodeHtml(node, isRoot = false, pathIndex = 0) {
        const activePath = node.paths[pathIndex] || node.paths[0] || [];
        const costText = node.cost > 0 ? ` (${node.cost.toLocaleString('es-ES')}g)` : '';
        const recipeTag = node.recipeCost > 0 ? `<span class="tree-recipe-cost">+ Receta ${node.recipeCost.toLocaleString('es-ES')}g</span>` : '';
        const optTag = node.optional ? ' <span class="badge badge-component">opcional</span>' : '';

        const childrenHtml = activePath.length > 0
            ? activePath.map((child) => renderTreeNodeHtml(child, false, 0)).join('')
            : '';

        const nodeItem = state.itemsById.get(node.id);
        return `
            <div class="tree-node ${isRoot ? 'root-node' : ''}">
                <button type="button" class="tree-card" data-open-item="${esc(node.id)}">
                    ${renderIcon(nodeItem?.icon, node.name, 'sm')}
                    <strong>${esc(node.name)}</strong>${esc(costText)}${optTag}${recipeTag}
                </button>
                ${childrenHtml}
            </div>`;
    }

    function renderItemDrawer(itemId) {
        const item = state.itemsById.get(itemId);
        if (!item) return;

        setDrawerIcon(item.icon, item.name, 'item');
        el.drawerTitle.textContent = item.name;
        el.drawerRawId.textContent = item.id;

        const badges = [];
        if (item.recipe && !item.recipe.obsolete) {
            if (item.recipe.origin === 'base') {
                badges.push('<span class="badge badge-base-recipe">🛒 Receta Tienda Dota 2</span>');
            } else {
                badges.push('<span class="badge badge-craftable">❖ Combinable</span>');
            }
        }
        if (item.isAntique) badges.push('<span class="badge badge-antique">★ Antigüedad</span>');
        if (item.isTome) badges.push('<span class="badge badge-tome">📖 Tomo</span>');
        if (item.hasScaling) badges.push('<span class="badge badge-stat">⚡ Escalable</span>');
        const availBadge = renderAvailabilityBadges(item);
        if (availBadge) badges.push(availBadge);
        if (item.quality) badges.push(`<span class="badge badge-component">${esc(item.quality)}</span>`);
        el.drawerBadges.innerHTML = badges.join('');

        const sections = [];

        // Antique Achievement Toggle Banner (localStorage)
        if (item.isAntique) {
            const crafted = isAntiqueCrafted(item.id);
            const achIds = getAchievementAntiqueIds();
            const doneCount = achIds.filter((id) => state.craftedAntiques.has(id)).length;
            sections.push(`
                <section class="drawer-section">
                    <div class="antique-check-banner ${crafted ? 'checked' : ''}">
                        <div>
                            <strong>${item.inAntiqueAchievement ? '🏆 Logro: Colección de Antigüedades' : '★ Progreso de Antigüedad'}</strong>
                            <div class="card-subtitle">${item.inAntiqueAchievement ? `Requerida para el logro (${doneCount}/${achIds.length} conseguidas)` : 'Antigüedad intermedia · se guarda en tu navegador'}</div>
                        </div>
                        ${renderAntiqueCheckbox(item, false)}
                    </div>
                </section>`);
        }

        // Metadata Grid (Total Cost + Recipe Cost)
        const metaBoxes = [];
        const totalCost = item.totalCost || item.cost || 0;
        if (totalCost > 0) metaBoxes.push(`<div class="meta-box"><span>Costo Total</span><strong>${totalCost.toLocaleString('es-ES')}g</strong></div>`);
        if (item.recipe && !item.recipe.obsolete) metaBoxes.push(`<div class="meta-box"><span>Costo Receta</span><strong>${item.recipe.cost.toLocaleString('es-ES')}g</strong></div>`);
        if (item.cooldown) metaBoxes.push(`<div class="meta-box"><span>Cooldown</span><strong>${esc(item.cooldown)}s</strong></div>`);
        if (item.manaCost) metaBoxes.push(`<div class="meta-box"><span>Costo Maná</span><strong>${esc(item.manaCost)}</strong></div>`);
        if (item.castRange) metaBoxes.push(`<div class="meta-box"><span>Rango</span><strong>${esc(item.castRange)}</strong></div>`);
        if (item.behavior.length > 0) metaBoxes.push(`<div class="meta-box"><span>Tipo</span><strong>${esc(item.behavior.slice(0, 2).join(', '))}</strong></div>`);
        if (item.tomeAbility) metaBoxes.push(`<div class="meta-box"><span>Habilidad vinculada</span><strong>${esc(item.tomeAbility)}</strong></div>`);
        if (metaBoxes.length > 0) {
            sections.push(`<section class="drawer-section"><div class="meta-grid">${metaBoxes.join('')}</div></section>`);
        }

        // Event Availability & Hero Exclusivity
        sections.push(renderAvailabilitySection(item, false));

        if (item.notes) {
            sections.push(`<section class="drawer-section"><div class="notes-box">${esc(item.notes)}</div></section>`);
        }

        // Recursive Recipe Tree
        if (item.recipe && !item.recipe.obsolete && item.recipe.paths.length > 0) {
            const tree = buildClientRecipeTree(item.id);
            let pathTabs = '';
            if (tree.paths.length > 1) {
                pathTabs = `<div class="tree-path-tabs">` + tree.paths.map((_, idx) => `
                    <button type="button" class="tier-btn ${idx === state.simRecipePathIdx ? 'active' : ''}" data-recipe-path="${idx}">
                        Ruta #${idx + 1}
                    </button>`
                ).join('') + `</div>`;
            }

            sections.push(`
                <section class="drawer-section">
                    <div class="drawer-section-head">
                        <h3>❖ Árbol de Combinación</h3>
                        <button type="button" class="btn btn-sm" data-open-tree="${esc(item.id)}">🌳 Ver Árbol Genealógico</button>
                    </div>
                    ${pathTabs}
                    ${renderTreeNodeHtml(tree, true, state.simRecipePathIdx)}
                </section>`);
        }

        // Used In (Reverse Combinations)
        if (item.usedIn.length > 0) {
            const chips = item.usedIn.map((u) => {
                const uItem = state.itemsById.get(u.id);
                return `
                <button type="button" class="link-chip" data-open-item="${esc(u.id)}">
                    ${renderIcon(uItem?.icon, u.name, 'sm')}
                    <span>${esc(u.name)}</span> ${u.recipeCost > 0 ? `<span class="card-subtitle">(${u.recipeCost}g)</span>` : ''}
                </button>`;
            }).join('');
            const treeJumpBtn = (!item.recipe || item.recipe.obsolete)
                ? `<button type="button" class="btn btn-sm" data-open-tree="${esc(item.id)}">🌳 Ver Árbol Genealógico</button>`
                : '';
            sections.push(`
                <section class="drawer-section">
                    <div class="drawer-section-head">
                        <h3>Se usa para combinar en (${item.usedIn.length})</h3>
                        ${treeJumpBtn}
                    </div>
                    <div class="link-chips">${chips}</div>
                </section>`);
        }

        // Characteristics / Description + Stats + Interactive Scaling Simulator
        const descHtml = renderDescriptionHtml(item);
        if (item.stats.length > 0 || descHtml !== '') {
            const hasStatScale = item.stats.some((s) => s.scaling === 'stat');
            const hasActiveScale = item.stats.some((s) => s.scaling === 'active');

            let simHtml = '';
            if (hasStatScale || hasActiveScale) {
                const statPcts = [0, 25, 50, 75, 100];
                const renderGroup = (kind, currentTier, label) => `
                    <div class="sim-row">
                        <span>${label}</span>
                        <div class="tier-btn-group">
                            ${statPcts.map((pct, t) => `
                                <button type="button" class="tier-btn ${currentTier === t ? 'active' : ''}" data-sim-${kind}="${t}">
                                    ${t === 0 ? 'Base' : `T${t} (+${pct}%)`}
                                </button>`
                            ).join('')}
                        </div>
                    </div>`;

                simHtml = `
                    <div class="simulator-box">
                        <div class="card-subtitle">Simulador de Affixes de Ítem (<code>npc_items_levels_override.txt</code>)</div>
                        ${hasStatScale ? renderGroup('stat', state.simStatTier, 'Stat Bonus:') : ''}
                        ${hasActiveScale ? renderGroup('active', state.simActiveTier, 'Active Bonus:') : ''}
                    </div>`;
            }

            const rows = item.stats.map((st) => {
                const tag = st.scaling === 'stat'
                    ? ' <span class="badge badge-stat">Stat Bonus</span>'
                    : (st.scaling === 'active' ? ' <span class="badge badge-active">Active Bonus</span>' : '');
                const aoeTag = st.affectedByAoe ? ' <span class="badge badge-component">AoE</span>' : '';

                let valCell = esc(st.raw);
                const multPct = st.scaling === 'stat'
                    ? state.simStatTier * 25
                    : (st.scaling === 'active' ? state.simActiveTier * 25 : 0);

                if (multPct > 0 && st.numeric !== null) {
                    const boosted = st.numeric * (1 + multPct / 100);
                    valCell = `<span class="base-struck">${esc(st.raw)}</span><span class="boosted-val">${fmtNum(boosted)}</span>`;
                }

                return `<tr><td>${esc(st.label)}${tag}${aoeTag}</td><td>${valCell}</td></tr>`;
            }).join('');

            sections.push(`
                <section class="drawer-section">
                    <h3>Características${item.stats.length > 0 ? ` (${item.stats.length})` : ''}</h3>
                    ${descHtml}
                    ${simHtml}
                    ${rows ? `<table class="stats-table">${rows}</table>` : ''}
                </section>`);
        } else if (item.levelsOverride.length > 0) {
            const rows = item.levelsOverride.map((ov) => `
                <tr>
                    <td>${esc(ov.label)} <span class="raw-id">(${esc(ov.key)})</span></td>
                    <td><span class="badge ${ov.scaling === 'stat' ? 'badge-stat' : 'badge-active'}">${ov.scaling === 'stat' ? 'Stat Bonus (+25/50/75/100%)' : 'Active Bonus (+25/50/75/100%)'}</span></td>
                </tr>`
            ).join('');
            sections.push(`
                <section class="drawer-section">
                    <h3>Reglas de Escalado en Dark Carnival</h3>
                    <table class="stats-table">${rows}</table>
                </section>`);
        }

        el.drawerBody.innerHTML = sections.join('');
    }

    function renderRelicDrawer(relicId) {
        const relic = state.relicsById.get(relicId);
        if (!relic) return;

        setDrawerIcon(relic.icon, relic.name, 'relic');
        el.drawerTitle.textContent = relic.name;
        el.drawerRawId.textContent = relic.id;

        const badges = ['<span class="badge badge-Souvenir">✦ Reliquia (Souvenir)</span>'];
        if (relic.activatable) badges.push('<span class="badge badge-active">⚡ Activable</span>');
        if (relic.restriction) badges.push(`<span class="badge badge-Item">Solo ${esc(relic.restriction)}</span>`);
        if (relic.heroName) badges.push(`<span class="badge badge-Hero">⚑ ${esc(relic.heroName)}</span>`);
        if (relic.disabled) badges.push('<span class="badge badge-warn">Deshabilitada</span>');
        el.drawerBadges.innerHTML = badges.join('');

        // Compute additive affix bonuses from simulated tiers
        const linkedAffixes = relic.affixes
            .map((id) => state.affixesById.get(id))
            .filter(Boolean);

        const bonusByStat = {};
        for (const af of linkedAffixes) {
            const tier = state.simRelicAffixTiers[af.id] || 0;
            if (tier === 0) continue;
            for (const ef of af.effects) {
                const rawBonus = ef.values[tier - 1];
                const numBonus = Number(rawBonus);
                if (!Number.isNaN(numBonus)) {
                    bonusByStat[ef.stat] = (bonusByStat[ef.stat] || 0) + numBonus;
                }
            }
        }

        const sections = [];

        // Metadata
        const meta = [];
        if (relic.cost > 0) meta.push(`<div class="meta-box"><span>Costo</span><strong>${relic.cost.toLocaleString('es-ES')}g</strong></div>`);
        if (relic.cooldown) meta.push(`<div class="meta-box"><span>Cooldown</span><strong>${esc(relic.cooldown)}s</strong></div>`);
        if (relic.manaCost) meta.push(`<div class="meta-box"><span>Maná</span><strong>${esc(relic.manaCost)}</strong></div>`);
        meta.push(`<div class="meta-box"><span>Affixes propios</span><strong>${linkedAffixes.length}</strong></div>`);
        sections.push(`<section class="drawer-section"><div class="meta-grid">${meta.join('')}</div></section>`);

        // Event Availability & Hero Exclusivity
        sections.push(renderAvailabilitySection(relic, true));

        // Relic Description + Stats Table with live bonus preview
        const relicDescHtml = renderDescriptionHtml(relic);
        if (relic.stats.length > 0 || relicDescHtml !== '') {
            const rows = relic.stats.map((st) => {
                const bonus = bonusByStat[st.key] || 0;
                const flags = [
                    st.affectedByAoe ? '<span class="badge badge-component">AoE</span>' : '',
                    st.affixPercentReduction ? '<span class="badge badge-active">Reducción %</span>' : '',
                ].join(' ');

                let valCell = esc(st.raw);
                if (bonus !== 0 && st.numeric !== null) {
                    const total = st.affixPercentReduction
                        ? st.numeric - bonus
                        : st.numeric + bonus;
                    valCell = `<span class="base-struck">${esc(st.raw)}</span><span class="boosted-val">${fmtNum(total)} (${bonus > 0 ? (st.affixPercentReduction ? '-' : '+') : ''}${fmtNum(bonus)})</span>`;
                }
                return `<tr><td>${esc(st.label)} ${flags}</td><td>${valCell}</td></tr>`;
            }).join('');

            sections.push(`
                <section class="drawer-section">
                    <h3>Características de la Reliquia</h3>
                    ${relicDescHtml}
                    ${rows ? `<table class="stats-table">${rows}</table>` : ''}
                </section>`);
        }

        // Linked Souvenir Affixes with interactive Tier 0..4 simulator
        if (linkedAffixes.length > 0) {
            const cards = linkedAffixes.map((af) => {
                const curTier = state.simRelicAffixTiers[af.id] || 0;
                const tierBtns = [0, 1, 2, 3, 4].map((t) => `
                    <button type="button" class="tier-btn ${curTier === t ? 'active' : ''}" data-relic-affix="${esc(af.id)}" data-tier="${t}">
                        ${t === 0 ? 'Off' : `T${t}`}
                    </button>`
                ).join('');

                const effectsHtml = af.effects.map((ef) => {
                    const vals = ef.values.map((v, i) => `<span class="tier-chip t${Math.min(i + 1, 4)}">${esc(v)}</span>`).join('');
                    return `<div class="tier-row"><span>${esc(ef.label)}</span><div class="tier-values">${vals}</div></div>`;
                }).join('');

                return `
                    <div class="relic-affix-card">
                        <div class="relic-affix-head">
                            <strong>${esc(af.name)}</strong>
                            <div class="tier-btn-group">${tierBtns}</div>
                        </div>
                        ${effectsHtml}
                    </div>`;
            }).join('');

            sections.push(`
                <section class="drawer-section">
                    <h3>✧ Modificadores de esta Reliquia (Simulador T1–T4)</h3>
                    <p class="muted-text">Activa un tier (T1–T4) en cualquier modificador para ver el total combinado en la tabla de arriba.</p>
                    ${cards}
                </section>`);
        }

        el.drawerBody.innerHTML = sections.join('');
    }

    function renderHeroDrawer(heroShortId) {
        const hero = state.heroesById.get(heroShortId);
        if (!hero) return;

        setDrawerIcon(hero.icon, hero.name, 'hero');
        el.drawerTitle.textContent = hero.name;
        el.drawerRawId.textContent = hero.id;
        el.drawerBadges.innerHTML = `
            <span class="badge badge-Hero">⚑ Héroe Dark Carnival</span>
            <span class="badge badge-component">${hero.affixCounts.total} affixes</span>`;

        const sections = [];

        if (hero.customAbilities.length > 0) {
            const rows = hero.customAbilities.map((ab) => `
                <tr><td>${esc(ab.slot)}</td><td>${esc(ab.label)} <span class="raw-id">(${esc(ab.id)})</span></td></tr>`
            ).join('');
            sections.push(`
                <section class="drawer-section">
                    <h3>Habilidades Personalizadas</h3>
                    <table class="stats-table">${rows}</table>
                </section>`);
        }

        // Hero's Direct Antiques & Shop Items Pool from dark_carnival_game_mode_item_pool.vdata
        const heroAntiques = state.catalog.items.filter((it) => it.isAntique && (it.directHeroes || []).includes(heroShortId));
        if (heroAntiques.length > 0) {
            const chips = heroAntiques.map((it) => `
                <button type="button" class="link-chip" data-open-item="${esc(it.id)}">
                    ${renderIcon(it.icon, it.name, 'sm')}
                    <span>${esc(it.name)}</span>
                </button>`
            ).join('');
            sections.push(`
                <section class="drawer-section">
                    <h3>★ Antigüedades en su pool (${heroAntiques.length})</h3>
                    <div class="link-chips">${chips}</div>
                </section>`);
        }

        const heroShopItems = state.catalog.items.filter((it) => !it.isAntique && !it.isTome && (it.directHeroes || []).includes(heroShortId));
        if (heroShopItems.length > 0) {
            const chips = heroShopItems.map((it) => `
                <button type="button" class="link-chip" data-open-item="${esc(it.id)}">
                    ${renderIcon(it.icon, it.name, 'sm')}
                    <span>${esc(it.name)}</span>
                </button>`
            ).join('');
            sections.push(`
                <section class="drawer-section">
                    <h3>Ítems en su pool de tienda (${heroShopItems.length})</h3>
                    <div class="link-chips">${chips}</div>
                </section>`);
        }

        if (hero.tomes.length > 0) {
            const chips = hero.tomes.map((t) => `
                <button type="button" class="link-chip" data-open-item="${esc(t.id)}">
                    📖 ${esc(t.name)} (${t.cost}g)
                </button>`
            ).join('');
            sections.push(`
                <section class="drawer-section">
                    <h3>Tomos de Habilidad</h3>
                    <div class="link-chips">${chips}</div>
                </section>`);
        }

        if (hero.relics.length > 0) {
            const chips = hero.relics.map((r) => `
                <button type="button" class="link-chip" data-open-relic="${esc(r.id)}">
                    ✦ ${esc(r.name)} (${r.cost}g)
                </button>`
            ).join('');
            sections.push(`
                <section class="drawer-section">
                    <h3>Reliquias Exclusivas</h3>
                    <div class="link-chips">${chips}</div>
                </section>`);
        }

        const heroAffixes = state.catalog.affixes.filter((a) => a.hero === heroShortId);
        if (heroAffixes.length > 0) {
            const list = heroAffixes.map((af) => {
                const effs = af.effects.map((ef) => {
                    const vals = ef.values.map((v, i) => `<span class="tier-chip t${Math.min(i + 1, 4)}">${esc(v)}</span>`).join('');
                    return `<div class="tier-row"><span>${esc(ef.label)}</span><div class="tier-values">${vals}</div></div>`;
                }).join('');
                return `
                    <div class="relic-affix-card">
                        <div class="relic-affix-head">
                            <strong>${esc(af.name)}</strong>
                            <span class="badge badge-${esc(af.pool)}">${esc(POOL_LABELS[af.pool] || af.pool)}</span>
                        </div>
                        ${effs}
                    </div>`;
            }).join('');

            sections.push(`
                <section class="drawer-section">
                    <h3>Modificadores de Habilidad (${heroAffixes.length})</h3>
                    ${list}
                </section>`);
        }

        el.drawerBody.innerHTML = sections.join('');
    }

    // -----------------------------------------------------------------------
    // Event Wiring
    // -----------------------------------------------------------------------
    function bindEvents() {
        // Tabs
        document.querySelectorAll('.tab').forEach((btn) => {
            btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
        });

        // KPI quick-jump cards
        document.querySelectorAll('.kpi-card[data-jump-tab]').forEach((card) => {
            card.addEventListener('click', () => {
                const tab = card.dataset.jumpTab;
                const filter = card.dataset.jumpFilter;
                setActiveTab(tab);
                if (tab === 'items' && filter) {
                    state.itemFilter = filter;
                    el.itemCategoryPills.querySelectorAll('.pill').forEach((p) => {
                        p.classList.toggle('active', p.dataset.filter === filter);
                    });
                    renderItems();
                }
            });
        });

        // Refresh button
        el.btnRefresh.addEventListener('click', () => loadCatalog(true));

        // Tab 1: Items filters
        el.itemSearch.addEventListener('input', (e) => {
            state.itemQuery = e.target.value;
            renderItems();
        });
        el.itemHeroSelect.addEventListener('change', (e) => {
            state.itemHero = e.target.value;
            renderItems();
        });
        el.itemEventPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.itemEventFilter = pill.dataset.event;
            el.itemEventPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderItems();
        });
        el.itemCategoryPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.itemFilter = pill.dataset.filter;
            el.itemCategoryPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderItems();
        });

        // Tab 2: Combiner
        el.componentSearch.addEventListener('input', (e) => {
            state.componentQuery = e.target.value;
            renderCombiner();
        });
        el.btnClearComponents.addEventListener('click', () => {
            state.ownedComponents = [];
            renderCombiner();
        });
        el.componentPicker.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add-owned]');
            if (!btn) return;
            state.ownedComponents.push(btn.dataset.addOwned);
            renderCombiner();
        });
        el.ownedBag.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-remove-owned]');
            if (!btn) return;
            const idx = Number(btn.dataset.removeOwned);
            state.ownedComponents.splice(idx, 1);
            renderCombiner();
        });
        el.combinerActivePills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.combinerActiveFilter = pill.dataset.active;
            el.combinerActivePills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderCombiner();
        });
        el.combinerOriginPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.combinerOriginFilter = pill.dataset.origin;
            el.combinerOriginPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderCombiner();
        });
        el.combinerAntiquePills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.combinerAntiqueFilter = pill.dataset.antique;
            el.combinerAntiquePills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderCombiner();
        });
        el.combinerHeroSelect.addEventListener('change', (e) => {
            state.combinerHero = e.target.value;
            renderCombiner();
        });

        // Tab 2B: Antiques Achievement Tracker
        el.antiqueTrackerSearch.addEventListener('input', (e) => {
            state.antiqueTrackerQuery = e.target.value;
            renderAntiquesTracker();
        });
        el.antiqueTrackerHeroSelect.addEventListener('change', (e) => {
            state.antiqueTrackerHero = e.target.value;
            renderAntiquesTracker();
        });
        el.antiqueTrackerPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.antiqueTrackerStatus = pill.dataset.status;
            el.antiqueTrackerPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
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
            if (state.currentDrawer && state.currentDrawer.type === 'item') {
                renderCurrentDrawer();
            }
        });
        el.combinerViewToggle.addEventListener('click', (e) => {
            const btn = e.target.closest('.view-btn');
            if (!btn) return;
            state.combinerViewMode = btn.dataset.view;
            el.combinerViewToggle.querySelectorAll('.view-btn').forEach((b) => b.classList.toggle('active', b === btn));
            renderCombiner();
        });
        el.treeRootSelect.addEventListener('change', (e) => {
            if (!e.target.value) return;
            state.treeFocusId = e.target.value;
            state.treePathIdx = 0;
            renderCombiner();
        });
        el.btnTreeZoomOut.addEventListener('click', () => {
            state.treeZoom = Math.max(0.55, Number((state.treeZoom - 0.1).toFixed(2)));
            applyTreeZoom();
        });
        el.btnTreeZoomReset.addEventListener('click', () => {
            state.treeZoom = 1;
            applyTreeZoom();
        });
        el.btnTreeZoomIn.addEventListener('click', () => {
            state.treeZoom = Math.min(1.4, Number((state.treeZoom + 0.1).toFixed(2)));
            applyTreeZoom();
        });
        el.btnTreeOpenDrawer.addEventListener('click', () => {
            if (state.treeFocusId) {
                openDrawer({ type: 'item', id: state.treeFocusId });
            }
        });

        // Tab 3: Relics filters
        el.relicSearch.addEventListener('input', (e) => {
            state.relicQuery = e.target.value;
            renderRelics();
        });
        el.relicHeroSelect.addEventListener('change', (e) => {
            state.relicHero = e.target.value;
            renderRelics();
        });
        el.relicFilterPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.relicFilter = pill.dataset.filter;
            el.relicFilterPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderRelics();
        });

        // Tab 4: Affixes filters
        el.affixSearch.addEventListener('input', (e) => {
            state.affixQuery = e.target.value;
            state.affixLimit = 120;
            renderAffixes();
        });
        el.affixHeroSelect.addEventListener('change', (e) => {
            state.affixHero = e.target.value;
            state.affixLimit = 120;
            renderAffixes();
        });
        el.affixPoolPills.addEventListener('click', (e) => {
            const pill = e.target.closest('.pill');
            if (!pill) return;
            state.affixPool = pill.dataset.pool;
            state.affixLimit = 120;
            el.affixPoolPills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderAffixes();
        });

        // Tab 5: Heroes search
        el.heroSearch.addEventListener('input', (e) => {
            state.heroQuery = e.target.value;
            renderHeroes();
        });

        // Checkbox toggling for Antique achievement progress (localStorage)
        document.addEventListener('change', (e) => {
            const cb = e.target.closest('input[data-toggle-antique]');
            if (!cb) return;
            toggleAntiqueCrafted(cb.dataset.toggleAntique, cb.checked);
        });

        // Global delegated clicks for opening drawer items/relics/heroes & simulator controls
        document.addEventListener('click', (e) => {
            if (e.target.closest('[data-stop-card]') || e.target.closest('input[data-toggle-antique]')) {
                return;
            }
            const loadMore = e.target.closest('#btnLoadMoreAffixes');
            if (loadMore) {
                state.affixLimit += 120;
                renderAffixes();
                return;
            }

            const recipePathBtn = e.target.closest('[data-recipe-path]');
            if (recipePathBtn) {
                state.simRecipePathIdx = Number(recipePathBtn.dataset.recipePath);
                renderCurrentDrawer();
                return;
            }

            const simStatBtn = e.target.closest('[data-sim-stat]');
            if (simStatBtn) {
                state.simStatTier = Number(simStatBtn.dataset.simStat);
                renderCurrentDrawer();
                return;
            }

            const simActiveBtn = e.target.closest('[data-sim-active]');
            if (simActiveBtn) {
                state.simActiveTier = Number(simActiveBtn.dataset.simActive);
                renderCurrentDrawer();
                return;
            }

            const relicAffixBtn = e.target.closest('[data-relic-affix]');
            if (relicAffixBtn) {
                state.simRelicAffixTiers[relicAffixBtn.dataset.relicAffix] = Number(relicAffixBtn.dataset.tier);
                renderCurrentDrawer();
                return;
            }

            const gtreePathBtn = e.target.closest('[data-gtree-path]');
            if (gtreePathBtn) {
                state.treePathIdx = Number(gtreePathBtn.dataset.gtreePath);
                renderCombiner();
                return;
            }

            const openTreeBtn = e.target.closest('[data-open-tree]');
            if (openTreeBtn) {
                e.stopPropagation();
                openInGenealogyTree(openTreeBtn.dataset.openTree);
                return;
            }

            const infoBtn = e.target.closest('.gtree-info-btn[data-open-item]');
            if (infoBtn) {
                e.stopPropagation();
                openDrawer({ type: 'item', id: infoBtn.dataset.openItem });
                return;
            }

            const focusTreeNode = e.target.closest('[data-focus-tree]');
            if (focusTreeNode) {
                state.treeFocusId = focusTreeNode.dataset.focusTree;
                state.treePathIdx = 0;
                renderCombiner();
                return;
            }

            const openItem = e.target.closest('[data-open-item]');
            if (openItem) {
                openDrawer({ type: 'item', id: openItem.dataset.openItem });
                return;
            }

            const openRelic = e.target.closest('[data-open-relic]');
            if (openRelic) {
                openDrawer({ type: 'relic', id: openRelic.dataset.openRelic });
                return;
            }

            const openHero = e.target.closest('[data-open-hero]');
            if (openHero) {
                openDrawer({ type: 'hero', id: openHero.dataset.openHero });
            }
        });

        // Drawer close/back
        el.btnDrawerClose.addEventListener('click', closeDrawer);
        el.drawerBackdrop.addEventListener('click', closeDrawer);
        el.btnDrawerBack.addEventListener('click', goDrawerBack);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !el.detailDrawer.hidden) {
                closeDrawer();
            }
        });
    }

    bindEvents();
    loadCatalog(false);
})();
