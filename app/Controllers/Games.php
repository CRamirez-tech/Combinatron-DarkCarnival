<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Games\GameRegistry;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Main Game Selector Hub controller (/ and /api/games).
 * Individual games live in their own controllers under App\Controllers\Games\{Game}\.
 */
class Games extends BaseController
{
    /** @var list<string> */
    protected $helpers = ['url'];

    private GameRegistry $registry;

    public function __construct()
    {
        $this->registry = new GameRegistry();
    }

    /**
     * GET /
     * Main Game Selector Hub with live search across all registered games.
     */
    public function index(): string
    {
        return view('games/hub', [
            'games' => $this->registry->listMeta(),
        ]);
    }

    /**
     * GET /api/games
     * JSON metadata list of all registered games.
     */
    public function apiList(): ResponseInterface
    {
        $games = $this->registry->listMeta();

        return $this->response->setJSON([
            'total' => count($games),
            'games' => $games,
        ]);
    }
}
