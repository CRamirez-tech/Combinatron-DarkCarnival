<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */

// Main Game Selector Hub
$routes->get('/', 'Games::index');
$routes->get('api/games', 'Games::apiList');

// Auto-load independent route files per game (app/Config/Routes/*.php)
$gameRouteFiles = glob(__DIR__ . '/Routes/*.php');
if (is_array($gameRouteFiles)) {
    sort($gameRouteFiles);
    foreach ($gameRouteFiles as $routeFile) {
        require $routeFile;
    }
}

// Protected manual upload admin endpoint
$routes->get('admin/update', 'AdminUpload::index');
$routes->group('api/admin', static function (RouteCollection $routes): void {
    $routes->post('status', 'AdminUpload::status');
    $routes->post('upload', 'AdminUpload::upload');
});

// Backwards-compatible generic endpoints
$routes->group('api', static function (RouteCollection $routes): void {
    $routes->get('catalog', 'Combinatron::catalog');
    $routes->get('items', 'Combinatron::items');
    $routes->get('item/(:segment)', 'Combinatron::item/$1');
    $routes->get('relics', 'Combinatron::relics');
    $routes->get('affixes', 'Combinatron::affixes');
    $routes->get('combinations', 'Combinatron::combinations');
    $routes->match(['GET', 'POST'], 'refresh', 'Combinatron::refresh');
});
