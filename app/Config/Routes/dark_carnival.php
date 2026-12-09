<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */

// Dedicated web routes for Dark Carnival (plus underscore alias redirect/support)
$routes->get('games/dark-carnival', 'Games\DarkCarnival\DarkCarnivalController::index');
$routes->get('games/dark_carnival', 'Games\DarkCarnival\DarkCarnivalController::index');

// Dedicated API routes for Dark Carnival
$routes->group('api/games/dark-carnival', ['namespace' => 'App\Controllers\Games\DarkCarnival'], static function (RouteCollection $routes): void {
    $routes->get('catalog', 'DarkCarnivalController::catalog');
    $routes->get('items', 'DarkCarnivalController::items');
    $routes->get('item/(:segment)', 'DarkCarnivalController::item/$1');
    $routes->get('relics', 'DarkCarnivalController::relics');
    $routes->get('affixes', 'DarkCarnivalController::affixes');
    $routes->get('heroes', 'DarkCarnivalController::heroes');
    $routes->get('combinations', 'DarkCarnivalController::combinations');
    $routes->match(['GET', 'POST'], 'refresh', 'DarkCarnivalController::refresh');
});
