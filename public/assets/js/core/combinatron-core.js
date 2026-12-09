/**
 * Combinatron Core (Bootstrap 5.3) — Shared UI helpers, native Bootstrap Offcanvas Drawer,
 * 6+3(+Neutral) HUD Inventory engine, Recipe Evaluator, and Genealogy Tree helpers.
 */
(() => {
    'use strict';

    function getConfig() {
        return window.COMBINATRON_CONFIG || {
            gameSlug: 'dota2',
            assetBaseUrl: '/',
            catalogUrl: '/api/games/dota2/catalog',
            refreshUrl: '/api/games/dota2/refresh',
            itemUrlBase: '/api/games/dota2/item/',
        };
    }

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
        return (getConfig().assetBaseUrl || '/') + relPath;
    }

    function renderIcon(relPath, alt, variant = 'item') {
        const clsMap = {
            item: 'game-icon',
            relic: 'game-icon game-icon-relic',
            hero: 'game-icon game-icon-hero',
            sm: 'game-icon-sm',
            tree: 'game-icon-tree',
            slot: 'hud-slot-img',
        };
        const cls = clsMap[variant] || 'game-icon';
        const url = iconUrl(relPath);
        if (!url) {
            if (variant === 'sm') return '';
            const glyph = variant === 'relic' ? '✦' : (variant === 'hero' ? '⚑' : '❖');
            return `<span class="${cls} game-icon-fallback" aria-hidden="true">${glyph}</span>`;
        }
        return `<img class="${cls}" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
    }

    function renderPriceStack(item) {
        const total = item.totalCost || item.cost || 0;
        const hasRecipe = item.recipe && !item.recipe.obsolete;
        const recipeCost = hasRecipe ? (item.recipe.cost || 0) : 0;

        if (!hasRecipe) {
            return total > 0 ? `<span class="badge text-bg-warning">${total.toLocaleString('es-ES')}g</span>` : '';
        }

        const totalHtml = total > 0
            ? `<span class="badge text-bg-warning" title="Costo total incluyendo componentes y receta">Total ${total.toLocaleString('es-ES')}g</span>`
            : '';
        const recipeHtml = `<span class="small text-body-secondary" style="font-size:0.72rem;">Receta ${recipeCost.toLocaleString('es-ES')}g</span>`;

        return `<div class="d-flex flex-column align-items-end gap-1 flex-shrink-0">${totalHtml}${recipeHtml}</div>`;
    }

    function renderDescriptionHtml(entity) {
        const sections = entity.descriptionSections || [];
        if (sections.length === 0 && !entity.lore) {
            return '';
        }
        const blocks = sections.map((sec) => `
            <div class="mb-2">
                ${sec.heading ? `<div class="fw-semibold text-warning small">${esc(sec.heading)}</div>` : ''}
                ${sec.body ? `<div class="small text-body-secondary" style="white-space:pre-line">${esc(sec.body)}</div>` : ''}
            </div>`
        ).join('');
        const loreHtml = entity.lore ? `<div class="small fst-italic text-body-secondary border-top pt-2 mt-2">${esc(entity.lore)}</div>` : '';
        return `<div class="p-3 rounded bg-dark border border-secondary-subtle mb-2">${blocks}${loreHtml}</div>`;
    }

    function setBtnGroupActive(groupEl, activeBtn) {
        if (!groupEl) return;
        groupEl.querySelectorAll('button.btn').forEach((btn) => {
            const isAct = btn === activeBtn;
            btn.classList.toggle('btn-warning', isAct);
            btn.classList.toggle('active', isAct);
            btn.classList.toggle('btn-outline-secondary', !isAct);
        });
    }

    function setBtnGroupValue(groupEl, attrName, value) {
        if (!groupEl) return;
        const target = groupEl.querySelector(`button.btn[data-${attrName}="${value}"]`);
        if (target) setBtnGroupActive(groupEl, target);
    }

    function createStatusController(bannerEl) {
        return {
            show(msg, isError = false) {
                if (!bannerEl) return;
                bannerEl.classList.remove('d-none', 'alert-secondary', 'alert-danger');
                if (isError) {
                    bannerEl.classList.add('alert-danger');
                    bannerEl.innerHTML = `<span>⚠ ${esc(msg)}</span>`;
                } else {
                    bannerEl.classList.add('alert-secondary');
                    bannerEl.innerHTML = `<div class="spinner-border spinner-border-sm text-warning" role="status" aria-hidden="true"></div><span>${esc(msg)}</span>`;
                }
            },
            hide() {
                if (bannerEl) bannerEl.classList.add('d-none');
            },
        };
    }

    async function fetchCatalog(forceRefresh = false) {
        const cfg = getConfig();
        if (forceRefresh) {
            const refreshResp = await fetch(cfg.refreshUrl, { method: 'POST' });
            if (!refreshResp.ok) {
                throw new Error(`HTTP ${refreshResp.status} al refrescar caché`);
            }
        }
        const resp = await fetch(cfg.catalogUrl + (forceRefresh ? '?refresh=1' : ''));
        if (!resp.ok) {
            throw new Error(`HTTP ${resp.status} al cargar el catálogo`);
        }
        return resp.json();
    }

    function setActiveTab(tabName) {
        document.querySelectorAll('.nav-link[data-tab]').forEach((btn) => {
            const isActive = btn.dataset.tab === tabName;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        document.querySelectorAll('.tab-panel').forEach((panel) => {
            panel.classList.toggle('d-none', panel.id !== `tab-${tabName}`);
        });
    }

    /**
     * Native Bootstrap 5.3 Offcanvas Detail Drawer with navigation history stack.
     */
    function createDrawerController(onRender) {
        const els = {
            drawer: document.getElementById('detailDrawer'),
            btnBack: document.getElementById('btnDrawerBack'),
            icon: document.getElementById('drawerIcon'),
            badges: document.getElementById('drawerBadges'),
            title: document.getElementById('drawerTitle'),
            rawId: document.getElementById('drawerRawId'),
            body: document.getElementById('drawerBody'),
        };

        const stack = [];
        let current = null;

        function getOffcanvas() {
            if (!els.drawer || !window.bootstrap?.Offcanvas) return null;
            return window.bootstrap.Offcanvas.getOrCreateInstance(els.drawer);
        }

        function setIcon(relPath, alt, kind = 'item') {
            const url = iconUrl(relPath);
            els.icon.classList.remove('is-relic', 'is-hero');
            if (!url) {
                els.icon.classList.add('d-none');
                els.icon.innerHTML = '';
                return;
            }
            if (kind === 'relic') els.icon.classList.add('is-relic');
            if (kind === 'hero') els.icon.classList.add('is-hero');
            els.icon.classList.remove('d-none');
            els.icon.innerHTML = `<img src="${esc(url)}" alt="${esc(alt)}">`;
        }

        function open(descriptor, pushHistory = true) {
            if (pushHistory && current) {
                stack.push(current);
            }
            current = descriptor;
            els.btnBack.classList.toggle('d-none', stack.length === 0);
            onRender(current, { els, setIcon });
            const oc = getOffcanvas();
            if (oc) oc.show();
        }

        function rerender() {
            if (current) {
                onRender(current, { els, setIcon });
            }
        }

        function close() {
            const oc = getOffcanvas();
            if (oc) oc.hide();
            stack.length = 0;
            current = null;
        }

        function back() {
            const prev = stack.pop();
            if (!prev) {
                close();
                return;
            }
            open(prev, false);
        }

        if (els.btnBack) els.btnBack.addEventListener('click', back);
        if (els.drawer) {
            els.drawer.addEventListener('hidden.bs.offcanvas', () => {
                stack.length = 0;
                current = null;
            });
        }

        return {
            open,
            close,
            back,
            rerender,
            getCurrent: () => current,
            els,
            setIcon,
        };
    }

    /**
     * Reusable 6-slot main inventory + 3-slot stash (+ optional neutral slot) HUD manager
     * with recipe combining and undo history.
     */
    function createHudInventory(options = {}) {
        const mainSize = options.mainSize || 6;
        const stashSize = options.stashSize || 3;
        const specialItemId = options.specialItemId || null;

        const inv = {
            main: Array(mainSize).fill(null),
            stash: Array(stashSize).fill(null),
            neutral: null,
            undoStack: [],
        };

        let feedbackTimer = null;

        function showFeedback(feedbackEl, msg, kind = 'success') {
            if (!feedbackEl) return;
            const map = { ok: 'success', warn: 'warning', info: 'info', error: 'danger' };
            const bs = map[kind] || kind;
            feedbackEl.className = `alert alert-${bs} py-2 px-2 mb-0 small`;
            feedbackEl.textContent = msg;
            if (feedbackTimer) window.clearTimeout(feedbackTimer);
            feedbackTimer = window.setTimeout(() => {
                feedbackEl.classList.add('d-none');
            }, 4200);
        }

        function pushUndo() {
            inv.undoStack.push({
                main: [...inv.main],
                stash: [...inv.stash],
                neutral: inv.neutral,
            });
            if (inv.undoStack.length > 30) inv.undoStack.shift();
        }

        function undo() {
            const prev = inv.undoStack.pop();
            if (!prev) return false;
            inv.main = prev.main;
            inv.stash = prev.stash;
            inv.neutral = prev.neutral;
            return true;
        }

        function clearAll() {
            if (!inv.main.some(Boolean) && !inv.stash.some(Boolean) && inv.neutral === null) return false;
            pushUndo();
            inv.main = Array(mainSize).fill(null);
            inv.stash = Array(stashSize).fill(null);
            inv.neutral = null;
            return true;
        }

        function addItem(itemId, preferMainOnly = false) {
            const mainFree = inv.main.indexOf(null);
            if (mainFree !== -1) {
                pushUndo();
                inv.main[mainFree] = itemId;
                return { ok: true, zone: 'main', slot: mainFree };
            }
            if (!preferMainOnly) {
                const stashFree = inv.stash.indexOf(null);
                if (stashFree !== -1) {
                    pushUndo();
                    inv.stash[stashFree] = itemId;
                    return { ok: true, zone: 'stash', slot: stashFree };
                }
            }
            return { ok: false, zone: null, slot: -1 };
        }

        function clearSlot(zone, idx) {
            if (zone === 'main' && idx >= 0 && idx < mainSize && inv.main[idx] !== null) {
                pushUndo();
                inv.main[idx] = null;
                return true;
            }
            if (zone === 'stash' && idx >= 0 && idx < stashSize && inv.stash[idx] !== null) {
                pushUndo();
                inv.stash[idx] = null;
                return true;
            }
            if (zone === 'neutral' && inv.neutral !== null) {
                pushUndo();
                inv.neutral = null;
                return true;
            }
            return false;
        }

        function setNeutral(neutralId) {
            pushUndo();
            inv.neutral = neutralId;
        }

        function combineRecipe(targetItem, pathIdx = 0) {
            if (!targetItem || !targetItem.recipe || targetItem.recipe.obsolete) {
                return { ok: false, reason: 'no_recipe' };
            }
            const path = targetItem.recipe.paths[pathIdx] || targetItem.recipe.paths[0] || [];
            const nextMain = [...inv.main];
            const nextStash = [...inv.stash];
            const consumedNames = [];
            let firstFreedMain = -1;
            let firstFreedStash = -1;

            for (const req of path) {
                const mIdx = nextMain.indexOf(req.id);
                if (mIdx !== -1) {
                    nextMain[mIdx] = null;
                    if (firstFreedMain === -1) firstFreedMain = mIdx;
                    consumedNames.push(req.name);
                    continue;
                }
                const sIdx = nextStash.indexOf(req.id);
                if (sIdx !== -1) {
                    nextStash[sIdx] = null;
                    if (firstFreedStash === -1) firstFreedStash = sIdx;
                    consumedNames.push(req.name);
                }
            }

            let placed = false;
            if (firstFreedMain !== -1) {
                nextMain[firstFreedMain] = targetItem.id;
                placed = true;
            } else {
                const emptyMain = nextMain.indexOf(null);
                if (emptyMain !== -1) {
                    nextMain[emptyMain] = targetItem.id;
                    placed = true;
                } else if (firstFreedStash !== -1) {
                    nextStash[firstFreedStash] = targetItem.id;
                    placed = true;
                } else {
                    const emptyStash = nextStash.indexOf(null);
                    if (emptyStash !== -1) {
                        nextStash[emptyStash] = targetItem.id;
                        placed = true;
                    }
                }
            }

            if (!placed) return { ok: false, reason: 'full' };

            pushUndo();
            inv.main = nextMain;
            inv.stash = nextStash;
            return { ok: true, consumedNames };
        }

        function getOwnedList() {
            return [...inv.main, ...inv.stash].filter(Boolean);
        }

        function getOwnedCounts() {
            const counts = {};
            for (const id of getOwnedList()) counts[id] = (counts[id] || 0) + 1;
            return counts;
        }

        function renderSlots(itemsMap, mainGridEl, stashGridEl, mainCountEl, stashCountEl, undoBtnEl) {
            if (mainCountEl) mainCountEl.textContent = `${inv.main.filter(Boolean).length} / ${mainSize}`;
            if (stashCountEl) stashCountEl.textContent = `${inv.stash.filter(Boolean).length} / ${stashSize}`;
            if (undoBtnEl) undoBtnEl.disabled = inv.undoStack.length === 0;

            const renderSlot = (zone, idx, itemId) => {
                if (!itemId) {
                    return `<div class="hud-slot" title="${zone === 'main' ? `Inventario #${idx + 1}` : `Stash #${idx + 1}`} (vacío)"><span class="small text-body-secondary opacity-50 fw-semibold">${idx + 1}</span></div>`;
                }
                const item = itemsMap.get(itemId);
                const name = item ? item.name : itemId;
                const isSpecial = specialItemId !== null && itemId === specialItemId;
                return `
                    <div class="hud-slot is-filled ${isSpecial ? 'is-special' : ''}" title="${esc(name)} — Clic en ✕ para quitar">
                        <button type="button" class="hud-slot-main-btn" data-open-item="${esc(itemId)}" title="Ver ficha de ${esc(name)}">
                            ${renderIcon(item?.icon, name, 'slot')}
                            <span class="hud-slot-label">${esc(name)}</span>
                        </button>
                        <button type="button" class="hud-slot-remove" data-clear-slot="${zone}:${idx}" title="Quitar ${esc(name)}">✕</button>
                    </div>`;
            };

            if (mainGridEl) mainGridEl.innerHTML = inv.main.map((id, idx) => renderSlot('main', idx, id)).join('');
            if (stashGridEl) stashGridEl.innerHTML = inv.stash.map((id, idx) => renderSlot('stash', idx, id)).join('');
        }

        return {
            state: inv,
            pushUndo,
            undo,
            clearAll,
            addItem,
            clearSlot,
            setNeutral,
            combineRecipe,
            getOwnedList,
            getOwnedCounts,
            renderSlots,
            showFeedback,
        };
    }

    function evaluateRecipePath(item, ownedCounts) {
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
            if (!best || progress > best.progress || (progress === best.progress && matched.length > best.matched.length)) {
                best = { pathIdx, path, matched, missing, total, progress, complete: missing.length === 0 };
            }
        });
        return best;
    }

    function getRecipeDepth(itemId, itemsMap, visited = new Set()) {
        const item = itemsMap.get(itemId);
        if (!item || !item.recipe || item.recipe.obsolete || item.recipe.paths.length === 0 || visited.has(itemId)) return 1;
        const nextVisited = new Set(visited);
        nextVisited.add(itemId);
        let maxChild = 0;
        for (const path of item.recipe.paths) {
            for (const comp of path) {
                const d = getRecipeDepth(comp.id, itemsMap, nextVisited);
                if (d > maxChild) maxChild = d;
            }
        }
        return 1 + maxChild;
    }

    function buildRecipeTree(itemId, itemsMap, visited = new Set(), depth = 0) {
        const item = itemsMap.get(itemId);
        const node = { id: itemId, name: item ? item.name : itemId, cost: item ? item.cost : 0, recipeCost: 0, paths: [] };
        if (!item || !item.recipe || item.recipe.obsolete || visited.has(itemId) || depth >= 6) return node;
        const nextVisited = new Set(visited);
        nextVisited.add(itemId);
        node.recipeCost = item.recipe.cost;
        node.paths = item.recipe.paths.map((path) =>
            path.map((comp) => ({ ...buildRecipeTree(comp.id, itemsMap, nextVisited, depth + 1), optional: comp.optional }))
        );
        return node;
    }

    function renderDrawerTreeHtml(node, itemsMap, isRoot = false, pathIndex = 0) {
        const activePath = node.paths[pathIndex] || node.paths[0] || [];
        const costText = node.cost > 0 ? ` (${node.cost.toLocaleString('es-ES')}g)` : '';
        const recipeTag = node.recipeCost > 0 ? ` <span class="badge text-bg-warning ms-1">+ Receta ${node.recipeCost.toLocaleString('es-ES')}g</span>` : '';
        const optTag = node.optional ? ' <span class="badge text-bg-secondary ms-1">opcional</span>' : '';
        const childrenHtml = activePath.length > 0 ? activePath.map((ch) => renderDrawerTreeHtml(ch, itemsMap, false, 0)).join('') : '';
        const nodeItem = itemsMap.get(node.id);
        return `
            <div class="tree-node ${isRoot ? 'root-node' : ''}">
                <button type="button" class="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-2 text-start mb-1" data-open-item="${esc(node.id)}">
                    ${renderIcon(nodeItem?.icon, node.name, 'sm')}
                    <strong class="text-body">${esc(node.name)}</strong><span class="text-body-secondary">${esc(costText)}</span>${optTag}${recipeTag}
                </button>
                ${childrenHtml}
            </div>`;
    }

    window.CombinatronCore = {
        getConfig,
        esc,
        fmtNum,
        iconUrl,
        renderIcon,
        renderPriceStack,
        renderDescriptionHtml,
        setBtnGroupActive,
        setBtnGroupValue,
        createStatusController,
        fetchCatalog,
        setActiveTab,
        createDrawerController,
        createHudInventory,
        evaluateRecipePath,
        getRecipeDepth,
        buildRecipeTree,
        renderDrawerTreeHtml,
    };
})();
