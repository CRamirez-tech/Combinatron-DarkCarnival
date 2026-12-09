<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */

// Dedicated web route for Dota 2 Base
$routes->get('games/dota2', 'Games\Dota2\Dota2Controller::index');

// Dedicated API routes for Dota 2 Base
$routes->group('api/games/dota2', ['namespace' => 'App\Controllers\Games\Dota2'], static function (RouteCollection $routes): void {
    $routes->get('catalog', 'Dota2Controller::catalog');
    $routes->get('items', 'Dota2Controller::items');
    $routes->get('item/(:segment)', 'Dota2Controller::item/$1');
    $routes->get('neutrals', 'Dota2Controller::neutrals');
    $routes->get('heroes', 'Dota2Controller::heroes');
    $routes->get('combinations', 'Dota2Controller::combinations');
    $routes->match(['GET', 'POST'], 'refresh', 'Dota2Controller::refresh');
});
