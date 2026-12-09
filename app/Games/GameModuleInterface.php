<?php

declare(strict_types=1);

namespace App\Games;

/**
 * Contract implemented by every game module registered in Combinatron.
 * Adding a new craftable/combinable game only requires implementing this interface
 * and registering it in GameRegistry.
 */
interface GameModuleInterface
{
    /**
     * URL-safe unique slug used for routes (/games/{slug} and /api/games/{slug}/*).
     */
    public function getSlug(): string;

    /**
     * Metadata & live summary used by the Game Selector Hub (/) and /api/games.
     *
     * @return array<string, mixed>
     */
    public function getMeta(): array;

    /**
     * Whitelist of data filenames belonging to this game module for /admin/update.
     *
     * @return list<string>
     */
    public function getAllowedDataFiles(): array;

    /**
     * Full normalized catalog for this game only.
     *
     * @return array<string, mixed>
     */
    public function getCatalog(bool $forceRefresh = false): array;

    /**
     * Full detail & recursive recipe tree for an item in this game.
     *
     * @return array<string, mixed>|null
     */
    public function getItemDetail(string $itemId): ?array;

    /**
     * Evaluate craftable combinations against owned components for this game.
     *
     * @param list<string> $ownedComponents
     *
     * @return array<string, mixed>
     */
    public function findCombinations(array $ownedComponents): array;

    /**
     * Clear cached data for this game.
     */
    public function clearCache(): bool;
}
