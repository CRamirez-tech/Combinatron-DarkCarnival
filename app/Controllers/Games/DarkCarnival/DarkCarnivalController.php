<?php

declare(strict_types=1);

namespace App\Controllers\Games\DarkCarnival;

use App\Controllers\Games\BaseGameController;
use App\Games\DarkCarnivalModule;
use App\Games\GameModuleInterface;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Dedicated controller & filter endpoints for Dark Carnival (/games/dark-carnival & /api/games/dark-carnival/*).
 */
class DarkCarnivalController extends BaseGameController
{
    protected function resolveModule(): GameModuleInterface
    {
        return $this->registry->get('dark-carnival') ?? new DarkCarnivalModule();
    }

    /**
     * GET /games/dark-carnival
     */
    public function index(): string
    {
        return $this->renderGameView('games/dark_carnival/index');
    }

    /**
     * GET /api/games/dark-carnival/items?q=&category=&craftable=1&antique=1&scalable=1&active=1&hero=
     */
    public function items(): ResponseInterface
    {
        $catalog   = $this->module->getCatalog();
        $q         = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $category  = trim((string) ($this->request->getGet('category') ?? ''));
        $craftable = $this->request->getGet('craftable') === '1';
        $antique   = $this->request->getGet('antique') === '1';
        $scalable  = $this->request->getGet('scalable') === '1';
        $active    = $this->request->getGet('active');
        $hero      = trim((string) ($this->request->getGet('hero') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['items'] ?? [],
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
                    $hay = mb_strtolower($item['name'] . ' ' . $item['id'] . ' ' . ($item['notes'] ?? ''));
                    if (! str_contains($hay, $q)) {
                        return false;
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
     * GET /api/games/dark-carnival/relics?q=&restriction=&activatable=1&hasAffixes=1&active=1&hero=
     */
    public function relics(): ResponseInterface
    {
        $catalog     = $this->module->getCatalog();
        $q           = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $restriction = trim((string) ($this->request->getGet('restriction') ?? ''));
        $activatable = $this->request->getGet('activatable') === '1';
        $hasAffixes  = $this->request->getGet('hasAffixes') === '1';
        $active      = $this->request->getGet('active');
        $hero        = trim((string) ($this->request->getGet('hero') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['relics'] ?? [],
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
                if ($q !== '' && ! str_contains(mb_strtolower($relic['name'] . ' ' . $relic['id'] . ' ' . ($relic['heroName'] ?? '')), $q)) {
                    return false;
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
     * GET /api/games/dark-carnival/affixes?q=&pool=&hero=&target=
     */
    public function affixes(): ResponseInterface
    {
        $catalog = $this->module->getCatalog();
        $q       = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $pool    = trim((string) ($this->request->getGet('pool') ?? ''));
        $hero    = trim((string) ($this->request->getGet('hero') ?? ''));
        $target  = trim((string) ($this->request->getGet('target') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['affixes'] ?? [],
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
                    $hay = mb_strtolower($affix['name'] . ' ' . $affix['id'] . ' ' . ($affix['heroName'] ?? '') . ' ' . ($affix['targetName'] ?? ''));
                    if (! str_contains($hay, $q)) {
                        return false;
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
     * GET /api/games/dark-carnival/heroes?q=
     */
    public function heroes(): ResponseInterface
    {
        $catalog = $this->module->getCatalog();
        $q       = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));

        $filtered = array_values(array_filter(
            $catalog['heroes'] ?? [],
            static fn (array $h): bool => $q === '' || str_contains(mb_strtolower($h['name'] . ' ' . $h['shortId']), $q)
        ));

        return $this->response->setJSON([
            'total'  => count($filtered),
            'heroes' => $filtered,
        ]);
    }

    /**
     * GET /api/games/dark-carnival/combinations?components=...&antique=1|0&active=1|0&hero=
     */
    public function combinations(): ResponseInterface
    {
        $result       = $this->module->findCombinations($this->parseComponentsQuery());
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
            $result['complete']     = count(array_filter($filtered, static fn (array $r): bool => (bool) $r['match']['complete']));
        }

        return $this->response->setJSON($result);
    }
}
