<?php

declare(strict_types=1);

namespace App\Games;

use App\Libraries\GameDataService;

/**
 * Modular game provider for the Dota 2 Dark Carnival Event
 * (custom recipes, Antiques achievement tracker, Relics, Affixes, Unwavering Condition, and event heroes).
 */
class DarkCarnivalModule implements GameModuleInterface
{
    private GameDataService $service;

    public function __construct(?GameDataService $service = null)
    {
        $this->service = $service ?? new GameDataService();
    }

    public function getSlug(): string
    {
        return 'dark-carnival';
    }

    public function getMeta(): array
    {
        $catalog = $this->getCatalog();
        $summary = $catalog['summary'] ?? [];

        return [
            'slug'         => $this->getSlug(),
            'uiKey'        => 'dark_carnival',
            'name'         => 'Dark Carnival',
            'subtitle'     => 'Evento · Combinaciones, Antigüedades, Reliquias y Modificadores',
            'description'  => 'Catálogo completo del modo Dark Carnival con sus recetas exclusivas, seguimiento del logro de Antigüedades, Reliquias, Modificadores (Affixes), Unwavering Condition y pools por héroe.',
            'icon'         => '◈',
            'accent'       => 'purple',
            'category'     => 'Evento · Dota 2',
            'tags'         => ['Dark Carnival', 'Antigüedades', 'Reliquias', 'Affixes', 'Unwavering Condition'],
            'patch'        => null,
            'patchVersion' => null,
            'url'          => site_url('games/' . $this->getSlug()),
            'apiBase'      => site_url('api/games/' . $this->getSlug()),
            'features'     => [
                'hasNeutrals'     => false,
                'hasNeutralSlot'  => false,
                'hasAntiques'     => true,
                'hasRelics'       => true,
                'hasAffixes'      => true,
                'specialSlotItem' => 'item_dark_carnival_unwavering_condition',
            ],
            'stats' => [
                ['label' => 'Recetas', 'value' => (int) ($summary['activeCraftables'] ?? 0)],
                ['label' => 'Antigüedades', 'value' => (int) ($summary['achievementAntiques'] ?? 0)],
                ['label' => 'Reliquias', 'value' => (int) ($summary['activeRelics'] ?? 0)],
                ['label' => 'Héroes', 'value' => (int) ($summary['totalHeroes'] ?? 0)],
            ],
            'summary'      => $summary,
            'generatedAt'  => $catalog['generatedAt'] ?? null,
        ];
    }

    public function getAllowedDataFiles(): array
    {
        return [
            'npc_items_custom.txt',
            'npc_items_relics.txt',
            'npc_items_souvenir_affixes.txt',
            'npc_items_affixes.txt',
            'npc_items_affixes_event_npcs.txt',
            'npc_items_levels_override.txt',
            'herolist.txt',
            'npc_heroes_custom.txt',
            'items_base.txt',
            'dark_carnival_game_mode.vdata',
            'dark_carnival_game_mode_item_pool.vdata',
            'dark_carnival_game_mode_achievements.vdata',
            'dark_carnival_game_mode_latam.txt',
            'dark_carnival_game_mode_english.txt',
            'abilities_latam.txt',
            'abilities_english.txt',
        ];
    }

    public function getCatalog(bool $forceRefresh = false): array
    {
        $full = $this->service->getCatalog($forceRefresh);
        $dc   = $full['darkCarnival'] ?? $full;

        return [
            'game'             => $this->getSlug(),
            'uiKey'            => 'dark_carnival',
            'generatedAt'      => $full['generatedAt'] ?? date('c'),
            'summary'          => $dc['summary'] ?? [],
            'items'            => $dc['items'] ?? [],
            'relics'           => $dc['relics'] ?? [],
            'affixes'          => $dc['affixes'] ?? [],
            'heroes'           => $dc['heroes'] ?? [],
            'recipeComponents' => $dc['recipeComponents'] ?? [],
            'achievements'     => $dc['achievements'] ?? [],
        ];
    }

    public function getItemDetail(string $itemId): ?array
    {
        return $this->service->getItemDetail($itemId, 'dark_carnival');
    }

    public function findCombinations(array $ownedComponents): array
    {
        return $this->service->findCombinationsByComponents($ownedComponents, 'dark_carnival');
    }

    public function clearCache(): bool
    {
        return $this->service->clearCache();
    }
}
