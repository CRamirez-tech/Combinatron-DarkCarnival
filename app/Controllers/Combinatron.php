<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Libraries\GameDataService;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Main controller for the Combinatron item, combination, relic, and modifier explorer.
 */
class Combinatron extends BaseController
{
    /** @var list<string> */
    protected $helpers = ['url'];

    private GameDataService $gameData;

    public function __construct()
    {
        $this->gameData = new GameDataService();
    }

    /**
     * Render the main Combinatron web interface.
     */
    public function index(): ResponseInterface
    {
        return redirect()->to('/');
    }

    /**
     * GET /api/catalog
     * Returns the full compiled catalog JSON for the frontend explorer.
     */
    public function catalog(): ResponseInterface
    {
        $force = $this->request->getGet('refresh') === '1';
        $catalog = $this->gameData->getCatalog($force);

        return $this->response->setJSON($catalog);
    }

    /**
     * GET /api/items
     * Filterable items endpoint (?q=, ?category=, ?craftable=1, ?antique=1, ?scalable=1).
     */
    public function items(): ResponseInterface
    {
        $catalog = $this->gameData->getCatalog();
        $q         = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $category  = trim((string) ($this->request->getGet('category') ?? ''));
        $craftable = $this->request->getGet('craftable') === '1';
        $antique   = $this->request->getGet('antique') === '1';
        $scalable  = $this->request->getGet('scalable') === '1';
        $active    = $this->request->getGet('active');
        $hero      = trim((string) ($this->request->getGet('hero') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['items'],
            static function (array $item) use ($q, $category, $craftable, $antique, $scalable, $active, $hero): bool {
                if ($category !== '' && $item['category'] !== $category) {
                    return false;
                }
                if ($craftable && ($item['recipe'] === null || $item['recipe']['obsolete'])) {
                    return false;
                }
                if ($antique && ! $item['isAntique']) {
                    return false;
                }
                if ($scalable && ! $item['hasScaling']) {
                    return false;
                }
                if (($active === '1' || $active === '0') && (bool) ($item['activeInEvent'] ?? false) !== ($active === '1')) {
                    return false;
                }
                if ($hero !== '' && ! in_array($hero, $item['availableHeroes'] ?? [], true)) {
                    return false;
                }
                if ($q !== '') {
                    $haystack = mb_strtolower($item['name'] . ' ' . $item['id'] . ' ' . ($item['notes'] ?? ''));
                    if (! str_contains($haystack, $q)) {
                        $statMatch = false;
                        foreach ($item['stats'] as $st) {
                            if (str_contains(mb_strtolower($st['label'] . ' ' . $st['key']), $q)) {
                                $statMatch = true;
                                break;
                            }
                        }
                        if (! $statMatch) {
                            return false;
                        }
                    }
                }
                return true;
            }
        ));

        return $this->response->setJSON([
            'total' => count($filtered),
            'items' => $filtered,
        ]);
    }

    /**
     * GET /api/item/{id}
     * Returns detailed item data including its recursive crafting tree.
     */
    public function item(string $id): ResponseInterface
    {
        $game = $this->request->getGet('game');
        $gameStr = is_string($game) && in_array($game, ['dota2', 'dark_carnival'], true) ? $game : null;
        $detail = $this->gameData->getItemDetail($id, $gameStr);
        if ($detail === null) {
            return $this->response->setStatusCode(404)->setJSON([
                'error' => "Item not found: {$id}",
            ]);
        }

        return $this->response->setJSON($detail);
    }

    /**
     * GET /api/relics
     * Filterable relics endpoint (?q=, ?restriction=, ?activatable=1, ?hasAffixes=1).
     */
    public function relics(): ResponseInterface
    {
        $catalog = $this->gameData->getCatalog();
        $q           = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $restriction = trim((string) ($this->request->getGet('restriction') ?? ''));
        $activatable = $this->request->getGet('activatable') === '1';
        $hasAffixes  = $this->request->getGet('hasAffixes') === '1';
        $active      = $this->request->getGet('active');
        $hero        = trim((string) ($this->request->getGet('hero') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['relics'],
            static function (array $relic) use ($q, $restriction, $activatable, $hasAffixes, $active, $hero): bool {
                if ($restriction !== '' && $relic['restriction'] !== $restriction) {
                    return false;
                }
                if ($activatable && ! $relic['activatable']) {
                    return false;
                }
                if ($hasAffixes && $relic['affixes'] === []) {
                    return false;
                }
                if (($active === '1' || $active === '0') && (bool) ($relic['activeInEvent'] ?? false) !== ($active === '1')) {
                    return false;
                }
                if ($hero !== '' && ! in_array($hero, $relic['availableHeroes'] ?? [], true)) {
                    return false;
                }
                if ($q !== '') {
                    $haystack = mb_strtolower($relic['name'] . ' ' . $relic['id'] . ' ' . ($relic['heroName'] ?? ''));
                    if (! str_contains($haystack, $q)) {
                        return false;
                    }
                }
                return true;
            }
        ));

        return $this->response->setJSON([
            'total'  => count($filtered),
            'relics' => $filtered,
        ]);
    }

    /**
     * GET /api/affixes
     * Filterable affixes endpoint (?q=, ?pool=, ?hero=, ?target=).
     */
    public function affixes(): ResponseInterface
    {
        $catalog = $this->gameData->getCatalog();
        $q      = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $pool   = trim((string) ($this->request->getGet('pool') ?? ''));
        $hero   = trim((string) ($this->request->getGet('hero') ?? ''));
        $target = trim((string) ($this->request->getGet('target') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['affixes'],
            static function (array $affix) use ($q, $pool, $hero, $target): bool {
                if ($pool !== '' && $affix['pool'] !== $pool) {
                    return false;
                }
                if ($hero !== '' && $affix['hero'] !== $hero) {
                    return false;
                }
                if ($target !== '' && $affix['target'] !== $target) {
                    return false;
                }
                if ($q !== '') {
                    $haystack = mb_strtolower(
                        $affix['name'] . ' ' . $affix['id'] . ' ' . ($affix['heroName'] ?? '') . ' ' . ($affix['targetName'] ?? '') . ' ' . ($affix['eventNpc'] ?? '')
                    );
                    if (! str_contains($haystack, $q)) {
                        $effectMatch = false;
                        foreach ($affix['effects'] as $eff) {
                            if (str_contains(mb_strtolower($eff['label'] . ' ' . $eff['stat']), $q)) {
                                $effectMatch = true;
                                break;
                            }
                        }
                        if (! $effectMatch) {
                            return false;
                        }
                    }
                }
                return true;
            }
        ));

        return $this->response->setJSON([
            'total'   => count($filtered),
            'affixes' => $filtered,
        ]);
    }

    /**
     * GET /api/combinations?components=item_kaya,item_sange&antique=1
     * Returns craftable items matching the supplied component IDs (optionally filtered by antique status).
     */
    public function combinations(): ResponseInterface
    {
        $raw = (string) ($this->request->getGet('components') ?? '');
        $components = array_values(array_filter(
            array_map('trim', explode(',', $raw)),
            static fn (string $c): bool => $c !== ''
        ));

        $game = $this->request->getGet('game') === 'dota2' ? 'dota2' : 'dark_carnival';
        $result = $this->gameData->findCombinationsByComponents($components, $game);

        $antiqueParam = $this->request->getGet('antique');
        $activeParam  = $this->request->getGet('active');
        $heroParam    = trim((string) ($this->request->getGet('hero') ?? ''));

        if ($antiqueParam === '1' || $antiqueParam === '0' || $activeParam === '1' || $activeParam === '0' || $heroParam !== '') {
            $filtered = array_values(array_filter(
                $result['results'],
                static function (array $row) use ($antiqueParam, $activeParam, $heroParam): bool {
                    $it = $row['item'];
                    if (($antiqueParam === '1' || $antiqueParam === '0') && (bool) ($it['isAntique'] ?? false) !== ($antiqueParam === '1')) {
                        return false;
                    }
                    if (($activeParam === '1' || $activeParam === '0') && (bool) ($it['activeInEvent'] ?? false) !== ($activeParam === '1')) {
                        return false;
                    }
                    if ($heroParam !== '' && ! in_array($heroParam, $it['availableHeroes'] ?? [], true)) {
                        return false;
                    }
                    return true;
                }
            ));
            $result['results']      = $filtered;
            $result['totalMatches'] = count($filtered);
            $result['complete']     = count(array_filter(
                $filtered,
                static fn (array $row): bool => (bool) $row['match']['complete']
            ));
        }

        return $this->response->setJSON($result);
    }

    /**
     * POST /api/refresh (or GET /api/refresh)
     * Clears the compiled JSON cache and rebuilds it from /extraido.
     */
    public function refresh(): ResponseInterface
    {
        $this->gameData->clearCache();
        $catalog = $this->gameData->getCatalog(true);

        return $this->response->setJSON([
            'status'      => 'ok',
            'generatedAt' => $catalog['generatedAt'],
            'summary'     => $catalog['summary'],
        ]);
    }
}
