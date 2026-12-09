<!-- Shared Detail Slide-Over Drawer -->
<div id="drawerBackdrop" class="drawer-backdrop" hidden></div>
<aside id="detailDrawer" class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle" hidden>
    <div class="drawer-header">
        <div class="drawer-header-left">
            <button type="button" class="btn btn-sm btn-ghost" id="btnDrawerBack" hidden>← Volver</button>
            <div class="drawer-title-row">
                <div id="drawerIcon" class="drawer-icon" hidden></div>
                <div>
                    <div class="drawer-badges" id="drawerBadges"></div>
                    <h2 id="drawerTitle">Detalle</h2>
                    <code class="raw-id" id="drawerRawId"></code>
                </div>
            </div>
        </div>
        <button type="button" class="btn-close" id="btnDrawerClose" aria-label="Cerrar">✕</button>
    </div>
    <div class="drawer-body" id="drawerBody"></div>
</aside>
