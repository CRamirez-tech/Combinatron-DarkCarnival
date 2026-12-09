<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="robots" content="noindex, nofollow">
    <title>Combinatron — Actualización de Archivos del Juego</title>
    <link rel="stylesheet" href="<?= esc(base_url('assets/css/combinatron.css')) ?>">
    <style>
        .admin-wrap {
            max-width: 960px;
            margin: 0 auto;
            padding: 1.5rem;
            display: flex;
            flex-direction: column;
            gap: 1.25rem;
        }
        .admin-panel {
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 1.25rem 1.4rem;
            box-shadow: var(--shadow);
        }
        .admin-panel h2 {
            margin: 0 0 0.45rem;
            font-size: 1.05rem;
        }
        .admin-alert {
            padding: 0.9rem 1rem;
            border-radius: var(--radius-sm);
            border: 1px solid var(--border-strong);
            background: rgba(148, 163, 184, 0.08);
            font-size: 0.9rem;
            line-height: 1.5;
        }
        .admin-alert.is-warn {
            background: var(--amber-bg);
            border-color: rgba(245, 158, 11, 0.4);
            color: #fde68a;
        }
        .admin-alert.is-error {
            background: var(--crimson-bg);
            border-color: rgba(244, 63, 94, 0.45);
            color: #fecdd3;
        }
        .admin-alert.is-ok {
            background: var(--emerald-bg);
            border-color: rgba(16, 185, 129, 0.45);
            color: #a7f3d0;
        }
        .admin-row {
            display: flex;
            gap: 0.75rem;
            align-items: center;
            flex-wrap: wrap;
            margin-top: 0.75rem;
        }
        .admin-input {
            flex: 1 1 260px;
            background: var(--bg-input);
            color: var(--text);
            border: 1px solid var(--border-strong);
            border-radius: var(--radius-sm);
            padding: 0.65rem 0.85rem;
            font-size: 0.95rem;
        }
        .admin-input:focus {
            outline: none;
            border-color: var(--gold);
        }
        .dropzone {
            margin-top: 0.9rem;
            border: 2px dashed var(--border-strong);
            border-radius: var(--radius);
            padding: 1.8rem 1.2rem;
            text-align: center;
            background: rgba(14, 19, 30, 0.65);
            cursor: pointer;
            transition: border-color 0.15s ease, background 0.15s ease;
        }
        .dropzone:hover,
        .dropzone.is-dragover {
            border-color: var(--gold);
            background: rgba(234, 179, 8, 0.07);
        }
        .dropzone-title {
            font-weight: 600;
            margin-bottom: 0.35rem;
        }
        .file-queue {
            display: flex;
            flex-wrap: wrap;
            gap: 0.5rem;
            margin-top: 0.85rem;
        }
        .file-pill {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            padding: 0.35rem 0.65rem;
            border-radius: 999px;
            background: var(--bg-elevated);
            border: 1px solid var(--border-strong);
            font-size: 0.82rem;
        }
        .file-pill button {
            background: none;
            border: none;
            color: var(--text-muted);
            cursor: pointer;
            padding: 0;
            font-size: 0.85rem;
        }
        .file-pill button:hover {
            color: var(--crimson);
        }
        .admin-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 0.75rem;
            font-size: 0.85rem;
        }
        .admin-table th,
        .admin-table td {
            padding: 0.5rem 0.6rem;
            border-bottom: 1px solid var(--border);
            text-align: left;
        }
        .admin-table th {
            color: var(--text-muted);
            font-weight: 600;
        }
        .whitelist-grid {
            display: flex;
            flex-wrap: wrap;
            gap: 0.4rem;
            margin-top: 0.6rem;
        }
        .code-block {
            margin: 0.65rem 0 0;
            padding: 0.85rem 1rem;
            border-radius: var(--radius-sm);
            background: var(--bg-input);
            border: 1px solid var(--border);
            overflow-x: auto;
            font-size: 0.82rem;
            line-height: 1.5;
        }
        .btn-primary {
            background: linear-gradient(135deg, rgba(234, 179, 8, 0.25), rgba(168, 85, 247, 0.25));
            border: 1px solid rgba(234, 179, 8, 0.45);
            color: var(--text);
            font-weight: 600;
        }
        .btn-primary:hover:not(:disabled) {
            border-color: var(--gold);
        }
        .btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    </style>
</head>
<body>
    <header class="topbar">
        <div class="topbar-inner">
            <div class="brand">
                <div class="brand-emblem" aria-hidden="true">◈</div>
                <div>
                    <h1>Combinatron · Actualizar Datos</h1>
                    <p class="subtitle">Carga manual protegida de archivos extraídos por juego</p>
                </div>
            </div>
            <div class="topbar-actions">
                <a class="btn btn-ghost" href="<?= esc(base_url('/')) ?>">← Volver a Juegos</a>
            </div>
        </div>
    </header>

    <main class="admin-wrap">
        <?php if (! $isConfigured): ?>
            <div class="admin-alert is-warn">
                <strong>Endpoint deshabilitado:</strong> todavía no has configurado la contraseña en el entorno del servidor.
                Agrega <code>combinatron.adminPassword = 'tu_clave_segura'</code> en tu archivo <code>.env</code>
                (o la variable de entorno <code>COMBINATRON_ADMIN_PASSWORD</code> en Docker) y recarga esta página.
            </div>
        <?php endif; ?>

        <section class="admin-panel">
            <h2>1. Contraseña de administrador</h2>
            <p class="muted-text">
                Se valida contra <code>combinatron.adminPassword</code> / <code>COMBINATRON_ADMIN_PASSWORD</code> inyectada por <code>.env</code>.
            </p>
            <div class="admin-row">
                <input
                    type="password"
                    id="adminPassword"
                    class="admin-input"
                    placeholder="Ingresa la contraseña configurada en .env"
                    autocomplete="current-password"
                    <?= $isConfigured ? '' : 'disabled' ?>
                >
                <button type="button" class="btn btn-ghost" id="btnCheckStatus" <?= $isConfigured ? '' : 'disabled' ?>>
                    Verificar estado de /extraido
                </button>
            </div>
        </section>

        <section class="admin-panel">
            <h2>2. Subir archivos actualizados (.txt, .vdata, .inf, .json o .zip)</h2>
            <p class="muted-text">
                Puedes arrastrar uno o varios archivos sueltos o un <code>.zip</code> que los contenga
                (incluso en subcarpetas, y opcionalmente íconos <code>.png</code>/<code>.svg</code> en <code>items/</code>, <code>heroes/</code> o <code>spellicons/</code>).
                Solo se aceptan los archivos de la lista blanca y el catálogo se reconstruye automáticamente.
            </p>

            <input type="file" id="fileInput" multiple accept=".txt,.vdata,.zip,.inf,.json" hidden>
            <div id="dropzone" class="dropzone" tabindex="0" role="button" aria-label="Seleccionar o arrastrar archivos">
                <div class="dropzone-title">Arrastra tus archivos aquí o haz clic para seleccionar</div>
                <div class="muted-text">Formatos permitidos: <code>.txt</code>, <code>.vdata</code>, <code>.inf</code>, <code>.json</code>, <code>.zip</code> (máx. 32 MB por subida)</div>
            </div>

            <div id="fileQueue" class="file-queue"></div>

            <div class="admin-row">
                <button type="button" class="btn btn-primary" id="btnUpload" disabled>
                    ↑ Subir y reconstruir catálogo
                </button>
                <button type="button" class="btn btn-ghost" id="btnClearQueue" disabled>
                    Limpiar selección
                </button>
            </div>

            <div id="resultBox" class="admin-alert" hidden style="margin-top: 1rem;"></div>
        </section>

        <section class="admin-panel" id="statusPanel" hidden>
            <h2>Estado actual de archivos en <code>/extraido</code></h2>
            <div id="statusMeta" class="muted-text"></div>
            <table class="admin-table">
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
        </section>

        <section class="admin-panel">
            <h2>Archivos permitidos por juego (whitelist) y scripts independientes</h2>
            <?php if (! empty($filesByGame)): ?>
                <?php foreach ($filesByGame as $gInfo): ?>
                    <div style="margin-top: 0.75rem;">
                        <strong style="font-size: 0.85rem; color: var(--text-muted);"><?= esc($gInfo['name']) ?> (<code>/games/<?= esc($gInfo['slug']) ?></code>)</strong>
                        <div class="whitelist-grid">
                            <?php foreach ($gInfo['files'] as $fn): ?>
                                <span class="badge badge-component"><code><?= esc($fn) ?></code></span>
                            <?php endforeach; ?>
                        </div>
                    </div>
                <?php endforeach; ?>
            <?php endif; ?>
            <pre class="code-block"><code># Script independiente para Dota 2 (héroes, íconos, neutrales, ítems y versión de parche):
.\scripts\dota2\sync-dota2.ps1 -Url "<?= esc(site_url('api/admin/upload')) ?>" -FromDota

# Script independiente para Dark Carnival (directo desde DotaPath\game\dota_addons\dark_carnival, sin decompiler):
.\scripts\dark-carnival\sync-dark-carnival.ps1 -Url "<?= esc(site_url('api/admin/upload')) ?>" -FromDota

# Subida manual con curl:
curl -X POST <?= esc(site_url('api/admin/upload')) ?> \
  -H "X-Admin-Password: TU_PASSWORD" \
  -F "file=@extraido.zip"</code></pre>
        </section>
    </main>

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

            function esc(str) {
                return String(str ?? '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;');
            }

            function fmtBytes(bytes) {
                if (!bytes || bytes <= 0) return '0 B';
                if (bytes < 1024) return `${bytes} B`;
                if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
                return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
            }

            function showResult(kind, html) {
                resultBox.hidden = false;
                resultBox.className = `admin-alert is-${kind}`;
                resultBox.innerHTML = html;
            }

            function updateButtons() {
                const hasPass = passwordInput.value.trim().length > 0;
                btnUpload.disabled = !IS_CONFIGURED || !hasPass || queuedFiles.length === 0;
                btnClearQueue.disabled = queuedFiles.length === 0;
            }

            function renderQueue() {
                if (queuedFiles.length === 0) {
                    fileQueueEl.innerHTML = '';
                    updateButtons();
                    return;
                }
                fileQueueEl.innerHTML = queuedFiles.map((f, idx) => `
                    <span class="file-pill">
                        <span>${esc(f.name)}</span>
                        <span class="muted-text">(${fmtBytes(f.size)})</span>
                        <button type="button" data-rm="${idx}" title="Quitar">✕</button>
                    </span>
                `).join('');
                updateButtons();
            }

            function addFiles(fileList) {
                for (const f of fileList) {
                    const dup = queuedFiles.some((x) => x.name === f.name && x.size === f.size);
                    if (!dup) queuedFiles.push(f);
                }
                renderQueue();
            }

            function renderStatusTable(data) {
                if (!data || !Array.isArray(data.files)) return;
                statusPanel.hidden = false;
                const s = data.summary || {};
                const gen = data.generatedAt ? new Date(data.generatedAt).toLocaleString() : '—';
                statusMeta.innerHTML = `Última compilación: <strong>${esc(gen)}</strong> · Recetas Dark Carnival: <strong>${s.activeCraftables ?? 0}</strong> · Reliquias: <strong>${s.activeRelics ?? 0}</strong> · Affixes: <strong>${s.totalAffixes ?? 0}</strong>`;

                statusTableBody.innerHTML = data.files.map((row) => {
                    const badge = row.exists
                        ? '<span class="badge badge-stat">✓ Presente</span>'
                        : '<span class="badge badge-warn">✕ Faltante</span>';
                    const dt = row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '—';
                    return `
                        <tr>
                            <td><code>${esc(row.file)}</code></td>
                            <td>${badge}</td>
                            <td>${fmtBytes(row.size)}</td>
                            <td>${esc(dt)}</td>
                        </tr>`;
                }).join('');
            }

            passwordInput.addEventListener('input', updateButtons);
            dropzone.addEventListener('click', () => fileInput.click());
            dropzone.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInput.click();
                }
            });
            fileInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    addFiles(e.target.files);
                    fileInput.value = '';
                }
            });
            dropzone.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropzone.classList.add('is-dragover');
            });
            dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
            dropzone.addEventListener('drop', (e) => {
                e.preventDefault();
                dropzone.classList.remove('is-dragover');
                if (e.dataTransfer && e.dataTransfer.files) {
                    addFiles(e.dataTransfer.files);
                }
            });
            fileQueueEl.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-rm]');
                if (!btn) return;
                queuedFiles.splice(Number(btn.dataset.rm), 1);
                renderQueue();
            });
            btnClearQueue.addEventListener('click', () => {
                queuedFiles = [];
                renderQueue();
            });

            btnCheckStatus.addEventListener('click', async () => {
                const pwd = passwordInput.value;
                if (!pwd) {
                    showResult('warn', 'Ingresa la contraseña antes de consultar el estado.');
                    return;
                }
                btnCheckStatus.disabled = true;
                try {
                    const resp = await fetch(STATUS_URL, {
                        method: 'POST',
                        headers: { 'X-Admin-Password': pwd },
                    });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showResult('error', `<strong>Error (${resp.status}):</strong> ${esc(data.error || 'No autorizado')}`);
                        return;
                    }
                    renderStatusTable(data);
                    showResult('ok', `✓ Contraseña válida. Directorio <code>/extraido</code> ${data.dataDirWritable ? 'con permisos de escritura' : 'SIN permisos de escritura'}.`);
                } catch (err) {
                    showResult('error', `Error de red: ${esc(err.message)}`);
                } finally {
                    btnCheckStatus.disabled = false;
                }
            });

            btnUpload.addEventListener('click', async () => {
                const pwd = passwordInput.value;
                if (!pwd || queuedFiles.length === 0) return;

                const form = new FormData();
                for (const f of queuedFiles) {
                    form.append('files[]', f, f.name);
                }

                btnUpload.disabled = true;
                btnUpload.textContent = 'Subiendo y reconstruyendo catálogo...';
                showResult('warn', 'Procesando archivos y recompilando el catálogo...');

                try {
                    const resp = await fetch(UPLOAD_URL, {
                        method: 'POST',
                        headers: { 'X-Admin-Password': pwd },
                        body: form,
                    });
                    const data = await resp.json();
                    if (!resp.ok) {
                        const ign = (data.ignored && data.ignored.length > 0)
                            ? `<div class="muted-text" style="margin-top:0.4rem;">Ignorados: ${esc(data.ignored.join(', '))}</div>`
                            : '';
                        showResult('error', `<strong>Error (${resp.status}):</strong> ${esc(data.error || 'Error al subir')}${ign}`);
                        return;
                    }

                    const updatedNames = (data.updatedDataFiles || []).map((x) => `<code>${esc(x.file)}</code> (${fmtBytes(x.size)})`).join(', ');
                    const iconsInfo = data.updatedIconsCount > 0 ? `<br>Íconos actualizados: <strong>${data.updatedIconsCount}</strong>` : '';
                    const ignInfo = data.ignoredCount > 0 ? `<br><span class="muted-text">Ignorados (${data.ignoredCount}): ${esc((data.ignored || []).join(', '))}</span>` : '';

                    showResult(
                        'ok',
                        `<strong>✓ Actualización completada y catálogo reconstruido.</strong><br>` +
                        `Archivos de datos actualizados (${data.updatedDataCount}): ${updatedNames || 'ninguno'}` +
                        iconsInfo + ignInfo
                    );

                    queuedFiles = [];
                    renderQueue();
                    renderStatusTable(data);
                } catch (err) {
                    showResult('error', `Error de red al subir: ${esc(err.message)}`);
                } finally {
                    btnUpload.textContent = '↑ Subir y reconstruir catálogo';
                    updateButtons();
                }
            });
        })();
    </script>
</body>
</html>
