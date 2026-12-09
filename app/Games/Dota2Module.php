<?php

declare(strict_types=1);

namespace App\Games;

use App\Libraries\GameDataService;

/**
 * Modular game provider for Dota 2 Base (items, recipes, neutral items, heroes, and patch version).
 */
class Dota2Module implements GameModuleInterface
{
    private GameDataService $service;

    public function __construct(?GameDataService $service = null)
    {
        $this->service = $service ?? new GameDataService();
    }

    public function getSlug(): string
    {
        return 'dota2';
    }

    public function getMeta(): array
    {
        $catalog = $this->getCatalog();
        $summary = $catalog['summary'] ?? [];
        $patch   = $catalog['patch'] ?? ['version' => null, 'clientVersion' => null, 'versionDate' => null, 'source' => 'unknown'];

        return [
            'slug'         => $this->getSlug(),
            'uiKey'        => 'dota2',
            'name'         => 'Dota 2',
            'subtitle'     => 'Ítems Base, Combinador, Ítems Neutrales y Héroes',
            'description'  => 'Explora todos los ítems comprables de la tienda de Dota 2, arma combinaciones en la cuadrícula de inventario 6+3+Neutral, consulta ítems neutrales y el roster completo de héroes.',
            'icon'         => '⚔',
            'accent'       => 'crimson',
            'category'     => 'MOBA · Juego Base',
            'tags'         => ['Dota 2', 'Recetas Base', 'Ítems Neutrales', 'Héroes', 'Inventario 6+3'],
            'patch'        => $patch,
            'patchVersion' => $patch['version'] ?? null,
            'url'          => site_url('games/' . $this->getSlug()),
            'apiBase'      => site_url('api/games/' . $this->getSlug()),
            'features'     => [
                'hasNeutrals'     => true,
                'hasNeutralSlot'  => true,
                'hasAntiques'     => false,
                'hasRelics'       => false,
                'hasAffixes'      => false,
                'specialSlotItem' => null,
            ],
            'stats' => [
                ['label' => 'Ítems', 'value' => (int) ($summary['totalItems'] ?? 0)],
                ['label' => 'Recetas', 'value' => (int) ($summary['craftableRecipes'] ?? 0)],
                ['label' => 'Neutrales', 'value' => (int) ($summary['totalNeutrals'] ?? 0)],
                ['label' => 'Héroes', 'value' => (int) ($summary['totalHeroes'] ?? 0)],
            ],
            'summary'      => $summary,
            'generatedAt'  => $catalog['generatedAt'] ?? null,
        ];
    }

    public function getAllowedDataFiles(): array
    {
        return [
            'items_base.txt',
            'npc_heroes.txt',
            'neutral_items.txt',
            'abilities_english.txt',
            'abilities_latam.txt',
            'patchnotes_english.txt',
            'steam.inf',
            'dota_patch.json',
        ];
    }

    public function getCatalog(bool $forceRefresh = false): array
    {
        $full = $this->service->getCatalog($forceRefresh);
        $dota = $full['dota2'] ?? [];

        return [
            'game'             => $this->getSlug(),
            'uiKey'            => 'dota2',
            'generatedAt'      => $full['generatedAt'] ?? date('c'),
            'patch'            => $dota['patch'] ?? null,
            'summary'          => $dota['summary'] ?? [],
            'items'            => $dota['items'] ?? [],
            'neutrals'         => $dota['neutrals'] ?? [],
            'heroes'           => $dota['heroes'] ?? [],
            'recipeComponents' => $dota['recipeComponents'] ?? [],
        ];
    }

    public function getItemDetail(string $itemId): ?array
    {
        return $this->service->getItemDetail($itemId, 'dota2');
    }

    public function findCombinations(array $ownedComponents): array
    {
        return $this->service->findCombinationsByComponents($ownedComponents, 'dota2');
    }

    public function clearCache(): bool
    {
        return $this->service->clearCache();
    }
}
