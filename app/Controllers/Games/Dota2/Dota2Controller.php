<?php

declare(strict_types=1);

namespace App\Controllers\Games\Dota2;

use App\Controllers\Games\BaseGameController;
use App\Games\Dota2Module;
use App\Games\GameModuleInterface;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Dedicated controller & filter endpoints for Dota 2 Base (/games/dota2 & /api/games/dota2/*).
 */
class Dota2Controller extends BaseGameController
{
    protected function resolveModule(): GameModuleInterface
    {
        return $this->registry->get('dota2') ?? new Dota2Module();
    }

    /**
     * GET /games/dota2
     */
    public function index(): string
    {
        return $this->renderGameView('games/dota2/index');
    }

    /**
     * GET /api/games/dota2/items?q=&category=craftable|component|consumable&maxCost=
     */
    public function items(): ResponseInterface
    {
        $catalog  = $this->module->getCatalog();
        $q        = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $category = trim((string) ($this->request->getGet('category') ?? ''));
        $maxCost  = $this->request->getGet('maxCost');

        $filtered = array_values(array_filter(
            $catalog['items'] ?? [],
            static function (array $item) use ($q, $category, $maxCost): bool {
                if ($category === 'craftable' && ($item['recipe'] === null || $item['recipe']['obsolete'])) {
                    return false;
                }
                if (in_array($category, ['component', 'consumable'], true) && $item['category'] !== $category) {
                    return false;
                }
                if (is_numeric($maxCost) && (int) ($item['totalCost'] ?? 0) > (int) $maxCost) {
                    return false;
                }
                if ($q !== '') {
                    $hay = mb_strtolower($item['name'] . ' ' . $item['id']);
                    if (! str_contains($hay, $q)) {
                        $statHit = false;
                        foreach (($item['stats'] ?? []) as $st) {
                            if (str_contains(mb_strtolower($st['label'] . ' ' . $st['key']), $q)) {
                                $statHit = true;
                                break;
                            }
                        }
                        if (! $statHit) {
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
     * GET /api/games/dota2/neutrals?q=&kind=artifact|enhancement&tier=1..5
     */
    public function neutrals(): ResponseInterface
    {
        $catalog = $this->module->getCatalog();
        $q       = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $kind    = trim((string) ($this->request->getGet('kind') ?? ''));
        $tier    = trim((string) ($this->request->getGet('tier') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['neutrals'] ?? [],
            static function (array $n) use ($q, $kind, $tier): bool {
                if ($kind !== '' && ($n['neutralKind'] ?? '') !== $kind) {
                    return false;
                }
                if ($tier !== '' && (string) ($n['tier'] ?? '') !== $tier) {
                    return false;
                }
                if ($q !== '') {
                    $hay = mb_strtolower($n['name'] . ' ' . $n['id'] . ' ' . ($n['notes'] ?? ''));
                    if (! str_contains($hay, $q)) {
                        return false;
                    }
                }
                return true;
            }
        ));

        return $this->response->setJSON([
            'total'    => count($filtered),
            'neutrals' => $filtered,
        ]);
    }

    /**
     * GET /api/games/dota2/heroes?q=&attr=strength|agility|intelligence|universal&attack=Melee|Ranged
     */
    public function heroes(): ResponseInterface
    {
        $catalog = $this->module->getCatalog();
        $q       = mb_strtolower(trim((string) ($this->request->getGet('q') ?? '')));
        $attr    = trim((string) ($this->request->getGet('attr') ?? ''));
        $attack  = trim((string) ($this->request->getGet('attack') ?? ''));

        $filtered = array_values(array_filter(
            $catalog['heroes'] ?? [],
            static function (array $h) use ($q, $attr, $attack): bool {
                if ($attr !== '' && ($h['primaryAttr'] ?? '') !== $attr) {
                    return false;
                }
                if ($attack !== '' && ($h['attackType'] ?? '') !== $attack) {
                    return false;
                }
                if ($q !== '' && ! str_contains(mb_strtolower($h['name'] . ' ' . $h['shortId']), $q)) {
                    return false;
                }
                return true;
            }
        ));

        return $this->response->setJSON([
            'total'  => count($filtered),
            'heroes' => $filtered,
        ]);
    }

    /**
     * GET /api/games/dota2/combinations?components=...&cost=low|mid|high
     */
    public function combinations(): ResponseInterface
    {
        $result = $this->module->findCombinations($this->parseComponentsQuery());
        $costFilter = trim((string) ($this->request->getGet('cost') ?? ''));

        if (in_array($costFilter, ['low', 'mid', 'high'], true)) {
            $filtered = array_values(array_filter(
                $result['results'],
                static function (array $row) use ($costFilter): bool {
                    $cost = (int) ($row['item']['totalCost'] ?? $row['item']['cost'] ?? 0);
                    if ($costFilter === 'low') {
                        return $cost <= 2500;
                    }
                    if ($costFilter === 'mid') {
                        return $cost > 2500 && $cost <= 4500;
                    }
                    return $cost > 4500;
                }
            ));
            $result['results']      = $filtered;
            $result['totalMatches'] = count($filtered);
            $result['complete']     = count(array_filter($filtered, static fn (array $r): bool => (bool) $r['match']['complete']));
        }

        return $this->response->setJSON($result);
    }
}
