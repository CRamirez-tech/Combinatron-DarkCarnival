<!-- Shared Bootstrap 5.3 Detail Offcanvas -->
<div class="offcanvas offcanvas-end cb-offcanvas" tabindex="-1" id="detailDrawer" aria-labelledby="drawerTitle">
    <div class="offcanvas-header border-bottom bg-body-tertiary align-items-start gap-2">
        <div class="d-flex flex-column gap-2 flex-grow-1 min-w-0">
            <div>
                <button type="button" class="btn btn-sm btn-outline-secondary d-none" id="btnDrawerBack">← Volver</button>
            </div>
            <div class="d-flex align-items-center gap-3">
                <div id="drawerIcon" class="drawer-icon-box d-none"></div>
                <div class="min-w-0">
                    <div class="d-flex flex-wrap gap-1 mb-1" id="drawerBadges"></div>
                    <h2 class="h5 mb-0 text-truncate" id="drawerTitle">Detalle</h2>
                    <code class="small text-body-secondary" id="drawerRawId"></code>
                </div>
            </div>
        </div>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Cerrar"></button>
    </div>
    <div class="offcanvas-body d-flex flex-column gap-3" id="drawerBody"></div>
</div>
<script src="<?= esc(asset_v('assets/vendor/bootstrap/bootstrap.bundle.min.js')) ?>" defer></script>
