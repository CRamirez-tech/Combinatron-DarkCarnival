<!DOCTYPE html>
<html lang="es" data-bs-theme="dark">
<head>
    <?= view('games/_partials/head', ['title' => 'Combinatron — Actualización de Archivos', 'noindex' => true]) ?>
</head>
<body>
    <header class="navbar sticky-top bg-body-tertiary border-bottom shadow-sm">
        <div class="container-lg d-flex align-items-center justify-content-between gap-2 py-1">
            <div class="d-flex align-items-center gap-2">
                <div class="cb-brand-emblem rounded-3 border border-warning-subtle bg-warning bg-opacity-10 text-warning" aria-hidden="true">◈</div>
                <div>
                    <h1 class="h5 mb-0 fw-bold">Combinatron · Actualizar Datos</h1>
                    <div class="small text-body-secondary">Carga manual protegida de archivos extraídos por juego</div>
                </div>
            </div>
            <a class="btn btn-sm btn-outline-secondary" href="<?= esc(base_url('/')) ?>">← Volver a Juegos</a>
        </div>
    </header>

    <main class="container-lg py-4 d-flex flex-column gap-3">
        <?php if (! $isConfigured): ?>
            <div class="alert alert-warning mb-0">
                <strong>Endpoint deshabilitado:</strong> todavía no has configurado la contraseña en el entorno del servidor.
                Agrega <code>combinatron.adminPassword = 'tu_clave_segura'</code> en tu archivo <code>.env</code>
                (o la variable <code>COMBINATRON_ADMIN_PASSWORD</code> en Docker) y recarga esta página.
            </div>
        <?php endif; ?>

        <section class="card bg-body-tertiary shadow-sm">
            <div class="card-body">
                <h2 class="h6 fw-bold mb-1">1. Contraseña de administrador</h2>
                <p class="small text-body-secondary mb-3">
                    Se valida contra <code>combinatron.adminPassword</code> / <code>COMBINATRON_ADMIN_PASSWORD</code> inyectada por <code>.env</code>.
                </p>
                <div class="row g-2">
                    <div class="col-sm">
                        <input
                            type="password"
                            id="adminPassword"
                            class="form-control"
                            placeholder="Ingresa la contraseña configurada en .env"
                            autocomplete="current-password"
                            <?= $isConfigured ? '' : 'disabled' ?>
                        >
                    </div>
                    <div class="col-sm-auto">
                        <button type="button" class="btn btn-outline-secondary w-100" id="btnCheckStatus" <?= $isConfigured ? '' : 'disabled' ?>>
                            Verificar estado de /extraido
                        </button>
                    </div>
                </div>
            </div>
        </section>

        <section class="card bg-body-tertiary shadow-sm">
            <div class="card-body">
                <h2 class="h6 fw-bold mb-1">2. Subir archivos actualizados (.txt, .vdata, .inf, .json o .zip)</h2>
                <p class="small text-body-secondary mb-3">
                    Arrastra uno o varios archivos sueltos o un <code>.zip</code> que los contenga (incluso en subcarpetas, y opcionalmente íconos <code>.png</code>/<code>.svg</code> en <code>items/</code>, <code>heroes/</code> o <code>spellicons/</code>).
                </p>

                <input type="file" id="fileInput" multiple accept=".txt,.vdata,.zip,.inf,.json" hidden>
                <div id="dropzone" class="cb-dropzone rounded-3 p-4 text-center bg-dark" tabindex="0" role="button" aria-label="Seleccionar o arrastrar archivos">
                    <div class="fw-semibold mb-1">Arrastra tus archivos aquí o haz clic para seleccionar</div>
                    <div class="small text-body-secondary">Formatos permitidos: <code>.txt</code>, <code>.vdata</code>, <code>.inf</code>, <code>.json</code>, <code>.zip</code> (máx. 32 MB)</div>
                </div>

                <div id="fileQueue" class="d-flex flex-wrap gap-2 mt-3"></div>

                <div class="d-flex flex-wrap gap-2 mt-3">
                    <button type="button" class="btn btn-warning fw-semibold" id="btnUpload" disabled>↑ Subir y reconstruir catálogo</button>
                    <button type="button" class="btn btn-outline-secondary" id="btnClearQueue" disabled>Limpiar selección</button>
                </div>

                <div id="resultBox" class="alert mt-3 mb-0 d-none"></div>
            </div>
        </section>

        <section class="card bg-body-tertiary shadow-sm d-none" id="statusPanel">
            <div class="card-body">
                <h2 class="h6 fw-bold mb-1">Estado actual de archivos en <code>/extraido</code></h2>
                <div id="statusMeta" class="small text-body-secondary mb-3"></div>
                <div class="table-responsive">
                    <table class="table table-dark table-hover table-sm align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Archivo</th>
                                <th>Estado</th>
                                <th>Tamaño</th>
                                <th>Última actualización</th>
                            </tr>
                        </thead>
                        <tbody id="statusTableBody"></tbody>
                    </table>
                </div>
            </div>
        </section>

        <section class="card bg-body-tertiary shadow-sm">
            <div class="card-body">
                <h2 class="h6 fw-bold mb-2">Archivos permitidos por juego (whitelist) y scripts independientes</h2>
                <?php if (! empty($filesByGame)): ?>
                    <?php foreach ($filesByGame as $gInfo): ?>
                        <div class="mb-2">
                            <div class="small fw-semibold text-body-secondary mb-1"><?= esc($gInfo['name']) ?> (<code>/games/<?= esc($gInfo['slug']) ?></code>)</div>
                            <div class="d-flex flex-wrap gap-1">
                                <?php foreach ($gInfo['files'] as $fn): ?>
                                    <span class="badge text-bg-secondary bg-opacity-50 fw-normal"><code><?= esc($fn) ?></code></span>
                                <?php endforeach; ?>
                            </div>
                        </div>
                    <?php endforeach; ?>
                <?php endif; ?>
                <pre class="p-3 rounded bg-dark border border-secondary-subtle small mb-0 mt-3 overflow-auto"><code># Script independiente para Dota 2 (héroes, íconos, neutrales, ítems y versión de parche):
.\scripts\dota2\sync-dota2.ps1 -Url "<?= esc(site_url('api/admin/upload')) ?>" -FromDota

# Script independiente para Dark Carnival (directo desde DotaPath\game\dota_addons\dark_carnival, sin decompiler):
.\scripts\dark-carnival\sync-dark-carnival.ps1 -Url "<?= esc(site_url('api/admin/upload')) ?>" -FromDota

# Subida manual con curl:
curl -X POST <?= esc(site_url('api/admin/upload')) ?> \
  -H "X-Admin-Password: TU_PASSWORD" \
  -F "file=@extraido.zip"</code></pre>
            </div>
        </section>
    </main>

    <script src="<?= esc(asset_v('assets/vendor/bootstrap/bootstrap.bundle.min.js')) ?>" defer></script>
    <script>
        (() => {
            'use strict';

            const UPLOAD_URL = <?= json_encode(site_url('api/admin/upload'), JSON_UNESCAPED_SLASHES) ?>;
            const STATUS_URL = <?= json_encode(site_url('api/admin/status'), JSON_UNESCAPED_SLASHES) ?>;
            const IS_CONFIGURED = <?= $isConfigured ? 'true' : 'false' ?>;

            const passwordInput = document.getElementById('adminPassword');
            const btnCheckStatus = document.getElementById('btnCheckStatus');
            const fileInput = document.getElementById('fileInput');
            const dropzone = document.getElementById('dropzone');
            const fileQueueEl = document.getElementById('fileQueue');
            const btnUpload = document.getElementById('btnUpload');
            const btnClearQueue = document.getElementById('btnClearQueue');
            const resultBox = document.getElementById('resultBox');
            const statusPanel = document.getElementById('statusPanel');
            const statusMeta = document.getElementById('statusMeta');
            const statusTableBody = document.getElementById('statusTableBody');

            let queuedFiles = [];

            const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const fmtBytes = (b) => !b ? '0 B' : (b < 1024 ? `${b} B` : (b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`));

            function showResult(bsKind, html) {
                resultBox.className = `alert alert-${bsKind} mt-3 mb-0`;
                resultBox.innerHTML = html;
            }

            function updateButtons() {
                const hasPass = passwordInput.value.trim().length > 0;
                btnUpload.disabled = !IS_CONFIGURED || !hasPass || queuedFiles.length === 0;
                btnClearQueue.disabled = queuedFiles.length === 0;
            }

            function renderQueue() {
                fileQueueEl.innerHTML = queuedFiles.map((f, idx) => `
                    <span class="badge rounded-pill text-bg-secondary d-inline-flex align-items-center gap-2 px-3 py-2 fw-normal">
                        <span>${esc(f.name)} <span class="opacity-75">(${fmtBytes(f.size)})</span></span>
                        <button type="button" class="btn-close btn-close-white" style="font-size:0.6rem" data-rm="${idx}" aria-label="Quitar"></button>
                    </span>`).join('');
                updateButtons();
            }

            function addFiles(list) {
                for (const f of list) {
                    if (!queuedFiles.some((x) => x.name === f.name && x.size === f.size)) queuedFiles.push(f);
                }
                renderQueue();
            }

            function renderStatusTable(data) {
                if (!data || !Array.isArray(data.files)) return;
                statusPanel.classList.remove('d-none');
                const s = data.summary || {};
                const gen = data.generatedAt ? new Date(data.generatedAt).toLocaleString() : '—';
                statusMeta.innerHTML = `Última compilación: <strong>${esc(gen)}</strong> · Recetas Dark Carnival: <strong>${s.activeCraftables ?? 0}</strong> · Reliquias: <strong>${s.activeRelics ?? 0}</strong> · Affixes: <strong>${s.totalAffixes ?? 0}</strong>`;
                statusTableBody.innerHTML = data.files.map((row) => `
                    <tr>
                        <td><code>${esc(row.file)}</code></td>
                        <td>${row.exists ? '<span class="badge text-bg-success">✓ Presente</span>' : '<span class="badge text-bg-danger">✕ Faltante</span>'}</td>
                        <td>${fmtBytes(row.size)}</td>
                        <td>${esc(row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '—')}</td>
                    </tr>`).join('');
            }

            passwordInput.addEventListener('input', updateButtons);
            dropzone.addEventListener('click', () => fileInput.click());
            dropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
            fileInput.addEventListener('change', (e) => { if (e.target.files?.length) { addFiles(e.target.files); fileInput.value = ''; } });
            dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
            dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
            dropzone.addEventListener('drop', (e) => { e.preventDefault(); dropzone.classList.remove('is-dragover'); if (e.dataTransfer?.files) addFiles(e.dataTransfer.files); });
            fileQueueEl.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; queuedFiles.splice(Number(b.dataset.rm), 1); renderQueue(); });
            btnClearQueue.addEventListener('click', () => { queuedFiles = []; renderQueue(); });

            btnCheckStatus.addEventListener('click', async () => {
                const pwd = passwordInput.value;
                if (!pwd) return showResult('warning', 'Ingresa la contraseña antes de consultar el estado.');
                btnCheckStatus.disabled = true;
                try {
                    const resp = await fetch(STATUS_URL, { method: 'POST', headers: { 'X-Admin-Password': pwd } });
                    const data = await resp.json();
                    if (!resp.ok) return showResult('danger', `<strong>Error (${resp.status}):</strong> ${esc(data.error || 'No autorizado')}`);
                    renderStatusTable(data);
                    showResult('success', `✓ Contraseña válida. Directorio <code>/extraido</code> ${data.dataDirWritable ? 'con permisos de escritura' : 'SIN permisos de escritura'}.`);
                } catch (err) {
                    showResult('danger', `Error de red: ${esc(err.message)}`);
                } finally {
                    btnCheckStatus.disabled = false;
                }
            });

            btnUpload.addEventListener('click', async () => {
                const pwd = passwordInput.value;
                if (!pwd || queuedFiles.length === 0) return;
                const form = new FormData();
                for (const f of queuedFiles) form.append('files[]', f, f.name);
                btnUpload.disabled = true;
                btnUpload.textContent = 'Subiendo y reconstruyendo catálogo...';
                showResult('warning', 'Procesando archivos y recompilando el catálogo...');
                try {
                    const resp = await fetch(UPLOAD_URL, { method: 'POST', headers: { 'X-Admin-Password': pwd }, body: form });
                    const data = await resp.json();
                    if (!resp.ok) {
                        const ign = data.ignored?.length ? `<div class="small mt-1">Ignorados: ${esc(data.ignored.join(', '))}</div>` : '';
                        return showResult('danger', `<strong>Error (${resp.status}):</strong> ${esc(data.error || 'Error al subir')}${ign}`);
                    }
                    const names = (data.updatedDataFiles || []).map((x) => `<code>${esc(x.file)}</code> (${fmtBytes(x.size)})`).join(', ');
                    const iconsInfo = data.updatedIconsCount > 0 ? `<br>Íconos actualizados: <strong>${data.updatedIconsCount}</strong>` : '';
                    const ignInfo = data.ignoredCount > 0 ? `<br><span class="small">Ignorados (${data.ignoredCount}): ${esc((data.ignored || []).join(', '))}</span>` : '';
                    showResult('success', `<strong>✓ Actualización completada y catálogo reconstruido.</strong><br>Archivos de datos actualizados (${data.updatedDataCount}): ${names || 'ninguno'}${iconsInfo}${ignInfo}`);
                    queuedFiles = [];
                    renderQueue();
                    renderStatusTable(data);
                } catch (err) {
                    showResult('danger', `Error de red al subir: ${esc(err.message)}`);
                } finally {
                    btnUpload.textContent = '↑ Subir y reconstruir catálogo';
                    updateButtons();
                }
            });
        })();
    </script>
</body>
</html>
