<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'Combinatron::index');
$routes->get('welcome', 'Home::index');

$routes->group('api', static function (RouteCollection $routes): void {
    $routes->get('catalog', 'Combinatron::catalog');
    $routes->get('items', 'Combinatron::items');
    $routes->get('item/(:segment)', 'Combinatron::item/$1');
    $routes->get('relics', 'Combinatron::relics');
    $routes->get('affixes', 'Combinatron::affixes');
    $routes->get('combinations', 'Combinatron::combinations');
    $routes->match(['GET', 'POST'], 'refresh', 'Combinatron::refresh');
});
