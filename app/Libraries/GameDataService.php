<?php

declare(strict_types=1);

namespace App\Libraries;

/**
 * Loads, normalizes, relates, and caches Dark Carnival (Dota 2) game data
 * extracted into the /extraido directory.
 */
class GameDataService
{
    private const SOURCE_FILES = [
        'custom_items'     => 'npc_items_custom.txt',
        'relics'           => 'npc_items_relics.txt',
        'souvenir_affixes' => 'npc_items_souvenir_affixes.txt',
        'affixes'          => 'npc_items_affixes.txt',
        'event_affixes'    => 'npc_items_affixes_event_npcs.txt',
        'levels_override'  => 'npc_items_levels_override.txt',
        'herolist'         => 'herolist.txt',
        'heroes_custom'    => 'npc_heroes_custom.txt',
        'items_base'       => 'items_base.txt',
        'base_heroes'      => 'npc_heroes.txt',
        'neutral_items'    => 'neutral_items.txt',
        'patchnotes_en'    => 'patchnotes_english.txt',
        'steam_inf'        => 'steam.inf',
        'dota_patch'       => 'dota_patch.json',
        'game_mode'        => 'dark_carnival_game_mode.vdata',
        'item_pool'        => 'dark_carnival_game_mode_item_pool.vdata',
        'achievements'     => 'dark_carnival_game_mode_achievements.vdata',
        'loc_dc_latam'     => 'dark_carnival_game_mode_latam.txt',
        'loc_dc_en'        => 'dark_carnival_game_mode_english.txt',
        'loc_ab_latam'     => 'abilities_latam.txt',
        'loc_ab_en'        => 'abilities_english.txt',
    ];

    private string $dataDir;
    private string $cacheFile;
    private string $imagesDir;
    private string $imagesPublicPath;
    private bool $enableCache;
    private VdfParser $parser;
    private Kv3Parser $kv3Parser;

    /** @var array<string, string>|null */
    private ?array $iconIndex = null;

    /** @var array<string, mixed>|null */
    private ?array $memoryCatalog = null;

    public function __construct(?string $dataDir = null, ?string $cacheFile = null)
    {
        /** @var \Config\Combinatron $cfg */
        $cfg = config('Combinatron');

        $this->dataDir          = $this->resolvePath($dataDir ?? $cfg->dataDir, ROOTPATH);
        $this->cacheFile        = $this->resolvePath($cacheFile ?? $cfg->cacheFile, WRITEPATH . 'cache' . DIRECTORY_SEPARATOR);
        $this->imagesDir        = $this->resolvePath($cfg->imagesDir, ROOTPATH);
        $this->imagesPublicPath = trim($cfg->imagesPublicPath, '/');
        $this->enableCache      = $cfg->enableCache;
        $this->parser           = new VdfParser();
        $this->kv3Parser        = new Kv3Parser();
    }

    private function resolvePath(string $path, string $baseDir): string
    {
        $trimmed = rtrim($path, '/\\');
        // Absolute Unix (/...) or Windows (C:\... or \\...) path
        if (str_starts_with($trimmed, '/') || preg_match('/^[A-Za-z]:[\/\\\\]/', $trimmed) === 1 || str_starts_with($trimmed, '\\\\')) {
            return $trimmed;
        }
        return rtrim($baseDir, '/\\') . DIRECTORY_SEPARATOR . ltrim($trimmed, '/\\');
    }

    /**
     * Get the full normalized catalog, using a file-signature validated JSON cache.
     *
     * @return array<string, mixed>
     */
    public function getCatalog(bool $forceRefresh = false): array
    {
        if (! $forceRefresh && $this->memoryCatalog !== null) {
            return $this->memoryCatalog;
        }

        $signature = $this->computeSourceSignature();

        if (! $forceRefresh && $this->enableCache && is_file($this->cacheFile)) {
            $raw = file_get_contents($this->cacheFile);
            if ($raw !== false) {
                $decoded = json_decode($raw, true);
                if (is_array($decoded) && ($decoded['signature'] ?? null) === $signature) {
                    $this->memoryCatalog = $decoded;
                    return $this->memoryCatalog;
                }
            }
        }

        $catalog = $this->buildCatalog($signature);
        if ($this->enableCache) {
            $this->writeCache($catalog);
        }
        $this->memoryCatalog = $catalog;

        return $catalog;
    }

    /**
     * Clear cached catalog JSON.
     */
    public function clearCache(): bool
    {
        $this->memoryCatalog = null;
        if (is_file($this->cacheFile)) {
            return unlink($this->cacheFile);
        }
        return true;
    }

    /**
     * Return the strict whitelist of source filenames consumed from /extraido.
     *
     * @return list<string>
     */
    public function getAllowedDataFiles(): array
    {
        return array_values(self::SOURCE_FILES);
    }

    /**
     * Absolute directory path where extracted game data files live.
     */
    public function getDataDir(): string
    {
        return $this->dataDir;
    }

    /**
     * Absolute directory path where extracted game icon files live.
     */
    public function getImagesDir(): string
    {
        return $this->imagesDir;
    }

    /**
     * Inspect presence, size, and last modification timestamp of every expected source file.
     *
     * @return list<array{file: string, exists: bool, size: int, updatedAt: string|null}>
     */
    public function getSourceFilesStatus(): array
    {
        $status = [];
        foreach (self::SOURCE_FILES as $fileName) {
            $path = $this->dataDir . DIRECTORY_SEPARATOR . $fileName;
            $exists = is_file($path);
            $mtime = $exists ? filemtime($path) : false;
            $size = $exists ? filesize($path) : false;

            $status[] = [
                'file'      => $fileName,
                'exists'    => $exists,
                'size'      => is_int($size) ? $size : 0,
                'updatedAt' => is_int($mtime) ? date('c', $mtime) : null,
            ];
        }

        return $status;
    }

    /**
     * Get full detail for a single item, including a recursive crafting tree.
     *
     * @return array<string, mixed>|null
     */
    public function getItemDetail(string $itemId, ?string $game = null): ?array
    {
        $catalog = $this->getCatalog();

        if ($game === 'dota2') {
            $dotaItemsById = $this->indexById($catalog['dota2']['items'] ?? []);
            if (isset($dotaItemsById[$itemId])) {
                $item = $dotaItemsById[$itemId];
                $item['recipeTree'] = $this->buildRecipeTree($itemId, $dotaItemsById, []);
                return $item;
            }
            $neutralsById = $this->indexById($catalog['dota2']['neutrals'] ?? []);
            return $neutralsById[$itemId] ?? null;
        }

        $itemsById = $this->indexById($catalog['items']);
        if (isset($itemsById[$itemId])) {
            $item = $itemsById[$itemId];
            $item['recipeTree'] = $this->buildRecipeTree($itemId, $itemsById, []);
            return $item;
        }

        if ($game === null) {
            $dotaItemsById = $this->indexById($catalog['dota2']['items'] ?? []);
            if (isset($dotaItemsById[$itemId])) {
                $item = $dotaItemsById[$itemId];
                $item['recipeTree'] = $this->buildRecipeTree($itemId, $dotaItemsById, []);
                return $item;
            }
            $neutralsById = $this->indexById($catalog['dota2']['neutrals'] ?? []);
            return $neutralsById[$itemId] ?? null;
        }

        return null;
    }

    /**
     * Find all craftable combinations that match (fully or partially) a set of owned components.
     *
     * @param list<string> $ownedComponents
     *
     * @return array<string, mixed>
     */
    public function findCombinationsByComponents(array $ownedComponents, string $game = 'dark_carnival'): array
    {
        $catalog = $this->getCatalog();
        $sourceItems = $game === 'dota2'
            ? ($catalog['dota2']['items'] ?? [])
            : $catalog['items'];

        // Build multiset of owned components (supports duplicate components like 2x Bracer for Vambrace)
        $ownedCounts = [];
        foreach ($ownedComponents as $compId) {
            $clean = trim($compId);
            if ($clean === '') {
                continue;
            }
            $ownedCounts[$clean] = ($ownedCounts[$clean] ?? 0) + 1;
        }

        $matches = [];

        foreach ($sourceItems as $item) {
            if ($item['recipe'] === null || $item['recipe']['obsolete']) {
                continue;
            }

            $bestPathResult = null;

            foreach ($item['recipe']['paths'] as $pathIndex => $pathComponents) {
                $tempOwned = $ownedCounts;
                $matched = [];
                $missing = [];

                foreach ($pathComponents as $req) {
                    $reqId = $req['id'];
                    if (($tempOwned[$reqId] ?? 0) > 0) {
                        $tempOwned[$reqId]--;
                        $matched[] = $req;
                    } else {
                        $missing[] = $req;
                    }
                }

                $total = count($pathComponents);
                $matchedCount = count($matched);
                if ($total === 0) {
                    continue;
                }

                $progress = $matchedCount / $total;
                if (
                    $bestPathResult === null
                    || $progress > $bestPathResult['progress']
                    || ($progress === $bestPathResult['progress'] && $matchedCount > $bestPathResult['matchedCount'])
                ) {
                    $bestPathResult = [
                        'pathIndex'    => $pathIndex,
                        'matched'      => $matched,
                        'missing'      => $missing,
                        'matchedCount' => $matchedCount,
                        'totalCount'   => $total,
                        'progress'     => round($progress, 4),
                        'complete'     => $missing === [],
                    ];
                }
            }

            if ($bestPathResult !== null && ($ownedCounts === [] || $bestPathResult['matchedCount'] > 0)) {
                $matches[] = [
                    'item'       => $item,
                    'recipeCost' => $item['recipe']['cost'],
                    'match'      => $bestPathResult,
                ];
            }
        }

        usort($matches, static function (array $a, array $b): int {
            if ($a['match']['complete'] !== $b['match']['complete']) {
                return $a['match']['complete'] ? -1 : 1;
            }
            if ($a['match']['progress'] !== $b['match']['progress']) {
                return $b['match']['progress'] <=> $a['match']['progress'];
            }
            if ($a['match']['matchedCount'] !== $b['match']['matchedCount']) {
                return $b['match']['matchedCount'] <=> $a['match']['matchedCount'];
            }
            return strcmp($a['item']['name'], $b['item']['name']);
        });

        return [
            'owned'       => $ownedComponents,
            'totalMatches'=> count($matches),
            'complete'    => count(array_filter($matches, static fn (array $m): bool => $m['match']['complete'])),
            'results'     => $matches,
        ];
    }

    /**
     * Build the full catalog from all VDF files in extraido/.
     *
     * @return array<string, mixed>
     */
    private function buildCatalog(string $signature): array
    {
        $rawCustomItems     = $this->loadRootBlock('custom_items');
        $rawRelics          = $this->loadRootBlock('relics');
        $rawSouvenirAffixes = $this->loadRootBlock('souvenir_affixes');
        $rawAffixes         = $this->loadRootBlock('affixes');
        $rawEventAffixes    = $this->loadRootBlock('event_affixes');
        $rawLevelsOverride  = $this->loadRootBlock('levels_override');
        $rawHeroList        = $this->loadRootBlock('herolist');
        $rawHeroesCustom    = $this->loadRootBlock('heroes_custom');

        // 1. Parse Heroes
        $heroesMap = $this->parseHeroes($rawHeroList, $rawHeroesCustom);

        // 2. Parse Levels Override (apply_stat_bonus / apply_active_bonus)
        $scalingMap = $this->parseLevelsOverride($rawLevelsOverride);

        // 3. Parse Custom Items & Recipes (plus referenced vanilla components)
        $itemsResult = $this->parseItemsAndRecipes($rawCustomItems, $scalingMap);
        $itemsById = $itemsResult['itemsById'];

        // 3b. Enrich Dark Carnival vanilla components with base Dota 2 prices & stats (without mixing base Dota 2 recipes into Dark Carnival)
        $rawBaseItems = $this->loadRootBlock('items_base');
        $this->enrichItemsWithBaseData($itemsById, $rawBaseItems, $scalingMap);
        $this->computeTotalCosts($itemsById);

        // 4. Parse Relics (Souvenirs)
        $relicsById = $this->parseRelics($rawRelics);

        // 4b. Apply Event Pools (active/inactive & hero-exclusive availability) + Achievements + Official Descriptions
        $locTokens = $this->loadLocalizationTokens();
        $englishItemNames = $this->loadEnglishItemNames();
        $this->applyEventPools($itemsById, $relicsById, $heroesMap);
        $achievementAntiqueIds = $this->applyAchievements($itemsById);
        $this->applyDescriptions($itemsById, $relicsById, $locTokens);

        // 4c. Build standalone Dota 2 Base catalog (base shop items & recipes, neutral items, and full Dota 2 hero roster)
        $dota2Catalog = $this->buildDota2Catalog($rawBaseItems, $locTokens, $englishItemNames);

        // 5. Parse all Affixes (Hero/Shard/Scepter/Item/Eldritch + Souvenir + EventNPC)
        $affixes = $this->parseAllAffixes(
            $rawAffixes,
            $rawSouvenirAffixes,
            $rawEventAffixes,
            $heroesMap,
            $relicsById
        );

        // Link Souvenir Affixes back to Relics, and Hero Affixes/Tomes/Relics back to Heroes
        foreach ($affixes as $affix) {
            if ($affix['pool'] === 'Souvenir' && $affix['target'] !== null && isset($relicsById[$affix['target']])) {
                $relicsById[$affix['target']]['affixes'][] = $affix['id'];
            }
            if ($affix['hero'] !== null && isset($heroesMap[$affix['hero']])) {
                $poolKey = in_array($affix['pool'], ['Hero', 'Shard', 'Scepter'], true) ? $affix['pool'] : 'Other';
                $heroesMap[$affix['hero']]['affixCounts'][$poolKey] = ($heroesMap[$affix['hero']]['affixCounts'][$poolKey] ?? 0) + 1;
                $heroesMap[$affix['hero']]['affixCounts']['total']++;
            }
        }

        // Link Tomes & Hero-specific Relics to Heroes
        foreach ($itemsById as $item) {
            if ($item['isTome'] && $item['tomeAbility'] !== null) {
                $heroKey = $this->matchHeroFromAbility($item['tomeAbility'], $heroesMap);
                if ($heroKey !== null) {
                    $heroesMap[$heroKey]['tomes'][] = [
                        'id'      => $item['id'],
                        'name'    => $item['name'],
                        'cost'    => $item['cost'],
                        'ability' => $item['tomeAbility'],
                    ];
                }
            }
        }

        foreach ($relicsById as $relic) {
            if ($relic['hero'] !== null) {
                $shortHero = preg_replace('/^npc_dota_hero_/', '', $relic['hero']);
                if ($shortHero !== null && isset($heroesMap[$shortHero])) {
                    $heroesMap[$shortHero]['relics'][] = [
                        'id'   => $relic['id'],
                        'name' => $relic['name'],
                        'cost' => $relic['cost'],
                    ];
                }
            }
        }

        // Sort collections nicely
        $items = array_values($itemsById);
        usort($items, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        $relics = array_values($relicsById);
        usort($relics, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        $heroes = array_values($heroesMap);
        usort($heroes, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        // Build popular recipe components list for the interactive Combination Finder
        $recipeComponents = [];
        foreach ($itemsById as $item) {
            if ($item['usedIn'] !== []) {
                $usedInCustom = 0;
                $usedInBase = 0;
                foreach ($item['usedIn'] as $u) {
                    if (($u['recipeOrigin'] ?? 'custom') === 'base') {
                        $usedInBase++;
                    } else {
                        $usedInCustom++;
                    }
                }
                $recipeComponents[] = [
                    'id'                => $item['id'],
                    'name'              => $item['name'],
                    'icon'              => $item['icon'],
                    'category'          => $item['category'],
                    'source'            => $item['source'],
                    'activeInEvent'     => $item['activeInEvent'],
                    'usedInCount'       => count($item['usedIn']),
                    'usedInCustomCount' => $usedInCustom,
                    'usedInBaseCount'   => $usedInBase,
                ];
            }
        }
        usort($recipeComponents, static function (array $a, array $b): int {
            if ($a['usedInCount'] !== $b['usedInCount']) {
                return $b['usedInCount'] <=> $a['usedInCount'];
            }
            return strcasecmp($a['name'], $b['name']);
        });

        // Summary KPIs
        $craftableCount = 0;
        $activeCraftableCount = 0;
        $customActiveCraftableCount = 0;
        $baseActiveCraftableCount = 0;
        $antiqueCount = 0;
        $activeAntiqueCount = 0;
        $tomeCount = 0;
        $customCount = 0;
        $scalableCount = 0;
        $exclusiveItemsCount = 0;

        foreach ($items as $it) {
            if ($it['recipe'] !== null && ! $it['recipe']['obsolete']) {
                $craftableCount++;
                if ($it['activeInEvent']) {
                    $activeCraftableCount++;
                    if (($it['recipe']['origin'] ?? 'custom') === 'base') {
                        $baseActiveCraftableCount++;
                    } else {
                        $customActiveCraftableCount++;
                    }
                }
            }
            if ($it['isAntique']) {
                $antiqueCount++;
                if ($it['activeInEvent']) {
                    $activeAntiqueCount++;
                }
            }
            if ($it['isTome']) {
                $tomeCount++;
            }
            if ($it['source'] === 'custom') {
                $customCount++;
            }
            if ($it['hasScaling']) {
                $scalableCount++;
            }
            if ($it['heroAvailability'] === 'exclusive') {
                $exclusiveItemsCount++;
            }
        }

        $activeRelicsCount = count(array_filter($relics, static fn (array $r): bool => (bool) ($r['activeInEvent'] ?? false)));

        $affixPools = [];
        foreach ($affixes as $af) {
            $p = $af['pool'];
            $affixPools[$p] = ($affixPools[$p] ?? 0) + 1;
        }

        $darkCarnivalSummary = [
            'totalItems'             => count($items),
            'customItems'            => $customCount,
            'craftableRecipes'       => $craftableCount,
            'activeCraftables'       => $activeCraftableCount,
            'customActiveCraftables' => $customActiveCraftableCount,
            'baseActiveCraftables'   => $baseActiveCraftableCount,
            'inactiveCraftables'     => $craftableCount - $activeCraftableCount,
            'antiques'               => $antiqueCount,
            'activeAntiques'         => $activeAntiqueCount,
            'achievementAntiques'    => count($achievementAntiqueIds),
            'exclusiveItems'         => $exclusiveItemsCount,
            'tomes'                  => $tomeCount,
            'scalableItems'          => $scalableCount,
            'totalRelics'            => count($relics),
            'activeRelics'           => $activeRelicsCount,
            'inactiveRelics'         => count($relics) - $activeRelicsCount,
            'totalAffixes'           => count($affixes),
            'affixPools'             => $affixPools,
            'totalHeroes'            => count($heroes),
            'recipeComponents'       => count($recipeComponents),
        ];

        $darkCarnivalBlock = [
            'summary'          => $darkCarnivalSummary,
            'items'            => $items,
            'relics'           => $relics,
            'affixes'          => $affixes,
            'heroes'           => $heroes,
            'recipeComponents' => $recipeComponents,
            'achievements'     => [
                'discoverAllAntiques' => $achievementAntiqueIds,
            ],
        ];

        return [
            'signature'        => $signature,
            'generatedAt'      => date('c'),
            'dota2'            => $dota2Catalog,
            'darkCarnival'     => $darkCarnivalBlock,
            // Top-level Dark Carnival keys preserved for API backwards compatibility
            'summary'          => $darkCarnivalSummary,
            'items'            => $items,
            'relics'           => $relics,
            'affixes'          => $affixes,
            'heroes'           => $heroes,
            'recipeComponents' => $recipeComponents,
            'achievements'     => [
                'discoverAllAntiques' => $achievementAntiqueIds,
            ],
        ];
    }

    /**
     * Parse playable heroes and custom hero overrides.
     *
     * @param array<string, mixed> $rawHeroList
     * @param array<string, mixed> $rawHeroesCustom
     *
     * @return array<string, array<string, mixed>>
     */
    private function parseHeroes(array $rawHeroList, array $rawHeroesCustom): array
    {
        $heroes = [];

        foreach ($rawHeroList as $heroId => $enabled) {
            if ((string) $enabled === '0') {
                continue;
            }
            $shortId = (string) preg_replace('/^npc_dota_hero_/', '', (string) $heroId);
            $heroes[$shortId] = [
                'id'              => (string) $heroId,
                'shortId'         => $shortId,
                'name'            => $this->humanizeHeroName($shortId),
                'icon'            => $this->lookupIcon(["heroes/{$heroId}_png.png"]),
                'customAbilities' => [],
                'tomes'           => [],
                'relics'          => [],
                'affixCounts'     => [
                    'Hero'    => 0,
                    'Shard'   => 0,
                    'Scepter' => 0,
                    'total'   => 0,
                ],
                'poolCounts'      => [
                    'items'         => 0,
                    'antiques'      => 0,
                    'souvenirs'     => 0,
                    'flexSouvenirs' => 0,
                ],
            ];
        }

        foreach ($rawHeroesCustom as $entryKey => $data) {
            if (! is_array($data)) {
                continue;
            }
            $overrideHero = (string) ($data['override_hero'] ?? '');
            if ($overrideHero === '') {
                continue;
            }
            $shortId = (string) preg_replace('/^npc_dota_hero_/', '', $overrideHero);
            if (! isset($heroes[$shortId])) {
                continue;
            }

            foreach ($data as $k => $v) {
                if (is_string($v) && preg_match('/^Ability\d+$/', (string) $k)) {
                    $heroes[$shortId]['customAbilities'][] = [
                        'slot'  => (string) $k,
                        'id'    => $v,
                        'label' => $this->humanizeAbilityName($v, $shortId),
                    ];
                }
            }
        }

        return $heroes;
    }

    /**
     * Parse npc_items_levels_override.txt to map each item's scalable stats.
     *
     * @param array<string, mixed> $rawLevelsOverride
     *
     * @return array<string, array<string, string>>
     */
    private function parseLevelsOverride(array $rawLevelsOverride): array
    {
        $map = [];
        foreach ($rawLevelsOverride as $itemId => $data) {
            if (! is_array($data) || ! isset($data['AbilityValues']) || ! is_array($data['AbilityValues'])) {
                continue;
            }
            $statMap = [];
            foreach ($data['AbilityValues'] as $statKey => $rules) {
                if (! is_array($rules)) {
                    continue;
                }
                if (($rules['apply_stat_bonus'] ?? null) === '1') {
                    $statMap[(string) $statKey] = 'stat';
                } elseif (($rules['apply_active_bonus'] ?? null) === '1') {
                    $statMap[(string) $statKey] = 'active';
                }
            }
            if ($statMap !== []) {
                $map[(string) $itemId] = $statMap;
            }
        }

        return $map;
    }

    /**
     * Parse custom items, recipes, and referenced vanilla items/components.
     *
     * @param array<string, mixed>               $rawCustomItems
     * @param array<string, array<string,string>> $scalingMap
     *
     * @return array{itemsById: array<string, array<string, mixed>>}
     */
    private function parseItemsAndRecipes(array $rawCustomItems, array $scalingMap): array
    {
        $recipesByResult = [];
        $itemsById = [];

        // Count comments to detect copy-paste duplicates
        $commentFreq = $this->countPrimaryComments($rawCustomItems);

        // Pass 1: Separate recipes from items
        foreach ($rawCustomItems as $key => $data) {
            if (! is_array($data)) {
                continue;
            }

            $isRecipe = (($data['ItemRecipe'] ?? '0') === '1') || isset($data['ItemRequirements']);
            if ($isRecipe) {
                $resultId = (string) ($data['ItemResult'] ?? '');
                if ($resultId === '') {
                    continue;
                }

                $paths = [];
                if (isset($data['ItemRequirements']) && is_array($data['ItemRequirements'])) {
                    foreach ($data['ItemRequirements'] as $reqLine) {
                        if (! is_string($reqLine)) {
                            continue;
                        }
                        $parts = array_filter(array_map('trim', explode(';', $reqLine)), static fn (string $p): bool => $p !== '');
                        $path = [];
                        foreach ($parts as $part) {
                            $isOptional = str_ends_with($part, '*');
                            $cleanId = rtrim($part, '*');
                            $path[] = [
                                'id'       => $cleanId,
                                'name'     => $this->humanizeItemId($cleanId),
                                'optional' => $isOptional,
                            ];
                        }
                        if ($path !== []) {
                            $paths[] = $path;
                        }
                    }
                }

                $recipesByResult[$resultId] = [
                    'id'       => (string) $key,
                    'origin'   => 'custom',
                    'cost'     => (int) ($data['ItemCost'] ?? 0),
                    'obsolete' => (($data['IsObsolete'] ?? '0') === '1'),
                    'paths'    => $paths,
                ];
                continue;
            }

            // Regular custom item
            [$name, $notes] = $this->resolveItemNameAndNotes((string) $key, $data, $commentFreq);
            $isAntique = (($data['IsAntique'] ?? '0') === '1');
            $isTome    = (($data['DarkCarnivalTome'] ?? '0') === '1');
            $isTool    = str_contains((string) $key, 'socket_tool') || str_contains((string) $key, 'enchantment_paper') || str_contains((string) $key, 'souvenir_activator');
            $isPickup  = str_contains((string) $key, 'pickup') || str_contains((string) $key, 'potion') || str_contains((string) $key, 'bag_of_gold') || str_contains((string) $key, 'tombstone') || str_contains((string) $key, 'fragile_egg') || str_contains((string) $key, 'stuffed_animal') || str_contains((string) $key, 'kraken_shell');

            $itemScaling = $scalingMap[(string) $key] ?? [];
            $stats = $this->normalizeAbilityValues($data['AbilityValues'] ?? [], $itemScaling);

            $category = 'utility';
            if ($isTome) {
                $category = 'tome';
            } elseif ($isAntique) {
                $category = 'antique';
            } elseif ($isTool) {
                $category = 'tool';
            } elseif ($isPickup) {
                $category = 'consumable';
            } elseif (str_starts_with((string) $key, 'item_dc_')) {
                $category = 'craftable';
            }

            $itemsById[(string) $key] = [
                'id'                  => (string) $key,
                'name'                => $name,
                'notes'               => $notes,
                'source'              => 'custom',
                'category'            => $category,
                'isAntique'           => $isAntique,
                'isTome'              => $isTome,
                'tomeAbility'         => isset($data['DarkCarnivalTomeLinkedAbility']) ? (string) $data['DarkCarnivalTomeLinkedAbility'] : null,
                'isObsolete'          => (($data['IsObsolete'] ?? '0') === '1'),
                'excludeInCraftables' => (($data['ExcludeInCraftables'] ?? '0') === '1'),
                'cost'                => (int) ($data['ItemCost'] ?? 0),
                'quality'             => isset($data['ItemQuality']) ? (string) $data['ItemQuality'] : null,
                'behavior'            => $this->parseBehavior($data['AbilityBehavior'] ?? null),
                'cooldown'            => isset($data['AbilityCooldown']) ? (string) $data['AbilityCooldown'] : null,
                'manaCost'            => isset($data['AbilityManaCost']) ? (string) $data['AbilityManaCost'] : null,
                'castRange'           => isset($data['AbilityCastRange']) ? (string) $data['AbilityCastRange'] : null,
                'disassemble'         => isset($data['ItemDisassembleRule']) ? (string) $data['ItemDisassembleRule'] : null,
                'texture'             => isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null,
                'icon'                => $this->resolveItemIcon((string) $key, isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null, $isTome),
                'stats'               => $stats,
                'levelsOverride'      => $this->formatScalingList($itemScaling),
                'hasScaling'          => $itemScaling !== [],
                'recipe'              => null,
                'usedIn'              => [],
            ];
        }

        // Pass 2: Attach recipes to items (and create entries for vanilla items that have custom DC recipes, e.g., Vampire Fangs, Broom Handle)
        foreach ($recipesByResult as $resultId => $recipe) {
            if (! isset($itemsById[$resultId])) {
                $itemScaling = $scalingMap[$resultId] ?? [];
                $itemsById[$resultId] = [
                    'id'                  => $resultId,
                    'name'                => $this->humanizeItemId($resultId),
                    'notes'               => 'Ítem base de Dota 2 con receta personalizada en Dark Carnival.',
                    'source'              => 'vanilla_recipe',
                    'category'            => 'craftable',
                    'isAntique'           => false,
                    'isTome'              => false,
                    'tomeAbility'         => null,
                    'isObsolete'          => $recipe['obsolete'],
                    'excludeInCraftables' => false,
                    'cost'                => 0,
                    'quality'             => null,
                    'behavior'            => [],
                    'cooldown'            => null,
                    'manaCost'            => null,
                    'castRange'           => null,
                    'disassemble'         => null,
                    'texture'             => null,
                    'icon'                => $this->resolveItemIcon($resultId, null, false),
                    'stats'               => [],
                    'levelsOverride'      => $this->formatScalingList($itemScaling),
                    'hasScaling'          => $itemScaling !== [],
                    'recipe'              => null,
                    'usedIn'              => [],
                ];
            }

            $itemsById[$resultId]['recipe'] = $recipe;
            if (! $itemsById[$resultId]['isAntique'] && ! $itemsById[$resultId]['isTome'] && ! $recipe['obsolete']) {
                $itemsById[$resultId]['category'] = 'craftable';
            }
        }

        // Pass 3: Ensure every referenced recipe component exists as an item, and build reverse "usedIn" links
        foreach ($recipesByResult as $resultId => $recipe) {
            if ($recipe['obsolete']) {
                continue;
            }
            $resultName = $itemsById[$resultId]['name'];
            $seenForResult = [];

            foreach ($recipe['paths'] as $pIdx => $path) {
                foreach ($path as $cIdx => $comp) {
                    $compId = $comp['id'];

                    if (! isset($itemsById[$compId])) {
                        $itemScaling = $scalingMap[$compId] ?? [];
                        $itemsById[$compId] = [
                            'id'                  => $compId,
                            'name'                => $this->humanizeItemId($compId),
                            'notes'               => 'Componente base de Dota 2 utilizado en recetas de Dark Carnival.',
                            'source'              => 'vanilla_component',
                            'category'            => 'component',
                            'isAntique'           => false,
                            'isTome'              => false,
                            'tomeAbility'         => null,
                            'isObsolete'          => false,
                            'excludeInCraftables' => false,
                            'cost'                => 0,
                            'quality'             => null,
                            'behavior'            => [],
                            'cooldown'            => null,
                            'manaCost'            => null,
                            'castRange'           => null,
                            'disassemble'         => null,
                            'texture'             => null,
                            'icon'                => $this->resolveItemIcon($compId, null, false),
                            'stats'               => [],
                            'levelsOverride'      => $this->formatScalingList($itemScaling),
                            'hasScaling'          => $itemScaling !== [],
                            'recipe'              => null,
                            'usedIn'              => [],
                        ];
                    }

                    // Update component display name inside the recipe path with canonical name
                    $itemsById[$resultId]['recipe']['paths'][$pIdx][$cIdx]['name'] = $itemsById[$compId]['name'];

                    if (! isset($seenForResult[$compId])) {
                        $seenForResult[$compId] = true;
                        $itemsById[$compId]['usedIn'][] = [
                            'id'           => $resultId,
                            'name'         => $resultName,
                            'recipeCost'   => $recipe['cost'],
                            'recipeOrigin' => 'custom',
                            'category'     => $itemsById[$resultId]['category'],
                        ];
                    }
                }
            }
        }

        // Pass 4: Also include remaining vanilla items from npc_items_levels_override.txt so users can inspect all scalable items
        foreach ($scalingMap as $itemId => $itemScaling) {
            if (isset($itemsById[$itemId])) {
                continue;
            }
            $itemsById[$itemId] = [
                'id'                  => $itemId,
                'name'                => $this->humanizeItemId($itemId),
                'notes'               => 'Ítem base de Dota 2 con reglas de escalado (Stat Bonus / Active Bonus) en Dark Carnival.',
                'source'              => 'vanilla_scalable',
                'category'            => 'component',
                'isAntique'           => false,
                'isTome'              => false,
                'tomeAbility'         => null,
                'isObsolete'          => false,
                'excludeInCraftables' => false,
                'cost'                => 0,
                'quality'             => null,
                'behavior'            => [],
                'cooldown'            => null,
                'manaCost'            => null,
                'castRange'           => null,
                'disassemble'         => null,
                'texture'             => null,
                'icon'                => $this->resolveItemIcon((string) $itemId, null, false),
                'stats'               => [],
                'levelsOverride'      => $this->formatScalingList($itemScaling),
                'hasScaling'          => true,
                'recipe'              => null,
                'usedIn'              => [],
            ];
        }

        return ['itemsById' => $itemsById];
    }

    /**
     * Parse Relics (Souvenirs) from npc_items_relics.txt.
     *
     * @param array<string, mixed> $rawRelics
     *
     * @return array<string, array<string, mixed>>
     */
    private function parseRelics(array $rawRelics): array
    {
        $relics = [];
        $commentFreq = $this->countPrimaryComments($rawRelics);

        foreach ($rawRelics as $key => $data) {
            if (! is_array($data)) {
                continue;
            }

            [$name, $notes] = $this->resolveRelicName((string) $key, $data, $commentFreq);

            $relics[(string) $key] = [
                'id'          => (string) $key,
                'name'        => $name,
                'notes'       => $notes,
                'cost'        => (int) ($data['ItemCost'] ?? 0),
                'activatable' => (($data['RelicActivatable'] ?? '0') === '1'),
                'disabled'    => (($data['RelicDisabled'] ?? '0') === '1'),
                'restriction' => isset($data['RelicRestriction']) ? (string) $data['RelicRestriction'] : null,
                'hero'        => isset($data['RelicHero']) ? (string) $data['RelicHero'] : null,
                'heroName'    => isset($data['RelicHero'])
                    ? $this->humanizeHeroName((string) preg_replace('/^npc_dota_hero_/', '', (string) $data['RelicHero']))
                    : null,
                'behavior'    => $this->parseBehavior($data['AbilityBehavior'] ?? null),
                'cooldown'    => isset($data['AbilityCooldown']) ? (string) $data['AbilityCooldown'] : null,
                'manaCost'    => isset($data['AbilityManaCost']) ? (string) $data['AbilityManaCost'] : null,
                'texture'     => isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null,
                'icon'        => $this->resolveItemIcon((string) $key, isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null, false),
                'stats'       => $this->normalizeAbilityValues($data['AbilityValues'] ?? [], []),
                'affixes'     => [],
            ];
        }

        return $relics;
    }

    /**
     * Parse all Affixes across npc_items_affixes.txt, npc_items_souvenir_affixes.txt, and npc_items_affixes_event_npcs.txt.
     *
     * @param array<string, mixed>               $rawAffixes
     * @param array<string, mixed>               $rawSouvenirAffixes
     * @param array<string, mixed>               $rawEventAffixes
     * @param array<string, array<string, mixed>> $heroesMap
     * @param array<string, array<string, mixed>> $relicsById
     *
     * @return list<array<string, mixed>>
     */
    private function parseAllAffixes(
        array $rawAffixes,
        array $rawSouvenirAffixes,
        array $rawEventAffixes,
        array $heroesMap,
        array $relicsById
    ): array {
        $affixes = [];

        // 1. Main affixes (Hero / Shard / Scepter / Item / Eldritch)
        foreach ($rawAffixes as $key => $data) {
            if (! is_array($data)) {
                continue;
            }
            $pool = (string) ($data['AffixPool'] ?? 'Hero');
            $affixes[] = $this->normalizeAffixEntry((string) $key, $data, $pool, 'npc_items_affixes.txt', $heroesMap, $relicsById);
        }

        // 2. Souvenir (Relic) affixes
        foreach ($rawSouvenirAffixes as $key => $data) {
            if (! is_array($data)) {
                continue;
            }
            $affixes[] = $this->normalizeAffixEntry((string) $key, $data, 'Souvenir', 'npc_items_souvenir_affixes.txt', $heroesMap, $relicsById);
        }

        // 3. Event NPC affixes
        foreach ($rawEventAffixes as $key => $data) {
            if (! is_array($data)) {
                continue;
            }
            $affixes[] = $this->normalizeAffixEntry((string) $key, $data, 'EventNPC', 'npc_items_affixes_event_npcs.txt', $heroesMap, $relicsById);
        }

        usort($affixes, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        return $affixes;
    }

    /**
     * Normalize a single affix entry into a consistent structure.
     *
     * @param array<string, mixed>               $data
     * @param array<string, array<string, mixed>> $heroesMap
     * @param array<string, array<string, mixed>> $relicsById
     *
     * @return array<string, mixed>
     */
    private function normalizeAffixEntry(
        string $key,
        array $data,
        string $pool,
        string $sourceFile,
        array $heroesMap,
        array $relicsById
    ): array {
        $effects = [];
        $primaryTarget = null;

        $av = $data['AbilityValues'] ?? [];
        if (is_array($av)) {
            foreach ($av as $k => $v) {
                if (is_array($v) && ! isset($v['value'])) {
                    // Nested ability/relic target -> stats
                    if ($primaryTarget === null) {
                        $primaryTarget = (string) $k;
                    }
                    foreach ($v as $statKey => $statVal) {
                        $rawStr = is_array($statVal) ? (string) ($statVal['value'] ?? '') : (string) $statVal;
                        $effects[] = [
                            'target' => (string) $k,
                            'stat'   => (string) $statKey,
                            'label'  => $this->humanizeStatKey((string) $statKey),
                            'values' => $this->splitTierValues($rawStr),
                            'raw'    => $rawStr,
                        ];
                    }
                } else {
                    // Flat stat value (Item / EventNPC affixes)
                    $rawStr = is_array($v) ? (string) ($v['value'] ?? '') : (string) $v;
                    $effects[] = [
                        'target' => null,
                        'stat'   => (string) $k,
                        'label'  => $this->humanizeStatKey((string) $k),
                        'values' => $this->splitTierValues($rawStr),
                        'raw'    => $rawStr,
                    ];
                }
            }
        }

        // Determine Hero & Target names
        $heroShort = null;
        $heroName = null;
        if (in_array($pool, ['Hero', 'Shard', 'Scepter'], true)) {
            $heroShort = $this->matchHeroFromAbility($primaryTarget ?? '', $heroesMap)
                ?? $this->matchHeroFromKey($key, $heroesMap);
            if ($heroShort !== null && isset($heroesMap[$heroShort])) {
                $heroName = $heroesMap[$heroShort]['name'];
            }
        }

        $targetName = null;
        if ($primaryTarget !== null) {
            if (isset($relicsById[$primaryTarget])) {
                $targetName = $relicsById[$primaryTarget]['name'];
            } else {
                $targetName = $this->humanizeAbilityName($primaryTarget, $heroShort);
            }
        }

        // Human-readable name from comment or key
        $name = $this->resolveAffixName($key, $data);

        // Event NPC name (Tubby, Tonko, Bashy, Splashy, Zappy, etc.)
        $eventNpc = null;
        if ($pool === 'EventNPC' && isset($data['__comment'])) {
            if (preg_match('/Event NPC\s*-\s*([^-|]+)/i', (string) $data['__comment'], $m)) {
                $eventNpc = trim($m[1]);
            }
        }

        $affixIcon = $this->resolveAffixIcon($data, $pool, $heroShort, $primaryTarget, $heroesMap, $relicsById);

        return [
            'id'               => $key,
            'name'             => $name,
            'icon'             => $affixIcon,
            'pool'             => $pool,
            'sourceFile'       => $sourceFile,
            'hero'             => $heroShort,
            'heroName'         => $heroName,
            'eventNpc'         => $eventNpc,
            'target'           => $primaryTarget,
            'targetName'       => $targetName,
            'modifierName'     => isset($data['AffixModifierName']) ? (string) $data['AffixModifierName'] : null,
            'adjective'        => isset($data['AffixAdjective']) ? (string) $data['AffixAdjective'] : null,
            'noun'             => isset($data['AffixNoun']) ? (string) $data['AffixNoun'] : null,
            'eldritchModifier' => isset($data['EldritchModifier']) ? (string) $data['EldritchModifier'] : null,
            'supportCondition' => isset($data['AffixSupportCondition']) ? (string) $data['AffixSupportCondition'] : null,
            'goldCost'         => isset($data['AbilityGoldCost']) ? $this->splitTierValues((string) $data['AbilityGoldCost']) : null,
            'dropDisabled'     => (($data['AffixDropDisabled'] ?? '0') === '1'),
            'splashyGain'      => isset($data['SplashyAttributeGain']) ? (string) $data['SplashyAttributeGain'] : null,
            'splashyLoss'      => isset($data['SplashyAttributeLoss']) ? (string) $data['SplashyAttributeLoss'] : null,
            'effects'          => $effects,
        ];
    }

    /**
     * Build a recursive crafting tree for an item.
     *
     * @param array<string, array<string, mixed>> $itemsById
     * @param array<string, bool>                 $visited
     *
     * @return array<string, mixed>
     */
    private function buildRecipeTree(string $itemId, array $itemsById, array $visited, int $depth = 0): array
    {
        $item = $itemsById[$itemId] ?? null;
        $node = [
            'id'         => $itemId,
            'name'       => $item['name'] ?? $this->humanizeItemId($itemId),
            'cost'       => $item['cost'] ?? 0,
            'category'   => $item['category'] ?? 'component',
            'source'     => $item['source'] ?? 'vanilla_component',
            'recipeCost' => 0,
            'paths'      => [],
        ];

        if ($item === null || $item['recipe'] === null || $item['recipe']['obsolete'] || isset($visited[$itemId]) || $depth >= 6) {
            return $node;
        }

        $visited[$itemId] = true;
        $node['recipeCost'] = $item['recipe']['cost'];

        foreach ($item['recipe']['paths'] as $path) {
            $children = [];
            foreach ($path as $comp) {
                $childNode = $this->buildRecipeTree($comp['id'], $itemsById, $visited, $depth + 1);
                $childNode['optional'] = $comp['optional'];
                $children[] = $childNode;
            }
            $node['paths'][] = $children;
        }

        return $node;
    }

    /**
     * Normalize AbilityValues into a uniform list of stat rows.
     *
     * @param mixed                  $abilityValues
     * @param array<string, string>  $scalingMap
     *
     * @return list<array<string, mixed>>
     */
    private function normalizeAbilityValues(mixed $abilityValues, array $scalingMap): array
    {
        if (! is_array($abilityValues)) {
            return [];
        }

        $stats = [];
        foreach ($abilityValues as $statKey => $val) {
            $affectedByAoe = false;
            $affixPercentReduction = false;
            $extra = [];

            if (is_array($val)) {
                $rawValue = (string) ($val['value'] ?? '');
                $affectedByAoe = (($val['affected_by_aoe_increase'] ?? '0') === '1');
                $affixPercentReduction = (($val['affix_percent_reduction'] ?? '0') === '1');
                foreach ($val as $ek => $ev) {
                    if (! in_array($ek, ['value', 'affected_by_aoe_increase', 'affix_percent_reduction'], true) && is_scalar($ev)) {
                        $extra[(string) $ek] = (string) $ev;
                    }
                }
            } else {
                $rawValue = (string) $val;
            }

            $numeric = is_numeric(trim($rawValue)) ? (float) trim($rawValue) : null;
            $stats[] = [
                'key'                   => (string) $statKey,
                'label'                 => $this->humanizeStatKey((string) $statKey),
                'raw'                   => $rawValue,
                'numeric'               => $numeric,
                'affectedByAoe'         => $affectedByAoe,
                'affixPercentReduction' => $affixPercentReduction,
                'scaling'               => $scalingMap[(string) $statKey] ?? null,
                'extra'                 => $extra,
            ];
        }

        return $stats;
    }

    /**
     * @param array<string, string> $scalingMap
     *
     * @return list<array{key: string, label: string, scaling: string}>
     */
    private function formatScalingList(array $scalingMap): array
    {
        $out = [];
        foreach ($scalingMap as $key => $type) {
            $out[] = [
                'key'     => $key,
                'label'   => $this->humanizeStatKey($key),
                'scaling' => $type,
            ];
        }
        return $out;
    }

    /**
     * @return array<string, mixed>
     */
    private function loadRootBlock(string $alias): array
    {
        $fileName = self::SOURCE_FILES[$alias];
        $path = $this->dataDir . DIRECTORY_SEPARATOR . $fileName;
        if (! is_file($path)) {
            return [];
        }

        $parsed = $this->parser->parseFile($path);
        $first = reset($parsed);

        return is_array($first) ? $first : [];
    }

    /**
     * Compute a lightweight fingerprint over all source files in extraido/ for cache validation.
     */
    private function computeSourceSignature(): string
    {
        $parts = ['v8-heroes-and-neutral-tiers'];
        foreach (self::SOURCE_FILES as $fileName) {
            $path = $this->dataDir . DIRECTORY_SEPARATOR . $fileName;
            if (is_file($path)) {
                $parts[] = $fileName . ':' . filemtime($path) . ':' . filesize($path);
            } else {
                $parts[] = $fileName . ':missing';
            }
        }
        $parts[] = 'icons:' . (is_dir($this->imagesDir) ? 'present' : 'absent');
        return sha1(implode('|', $parts));
    }

    /**
     * Parse dark_carnival_game_mode_achievements.vdata to mark the exact antiques
     * required for the "discover_all_antiques" achievement.
     *
     * @param array<string, array<string, mixed>> $itemsById
     *
     * @return list<string>
     */
    private function applyAchievements(array &$itemsById): array
    {
        $achFile = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['achievements'];
        $rawAch = is_file($achFile) ? $this->kv3Parser->parseFile($achFile) : [];

        $antiqueIds = [];
        $reqs = $rawAch['discover_all_antiques']['m_vecRequirements'] ?? [];
        if (is_array($reqs)) {
            foreach ($reqs as $req) {
                if (is_array($req) && isset($req['m_vecItemNames']) && is_array($req['m_vecItemNames'])) {
                    foreach ($req['m_vecItemNames'] as $id) {
                        if (is_string($id)) {
                            $antiqueIds[] = $id;
                        }
                    }
                }
            }
        }

        $antiqueIds = array_values(array_unique($antiqueIds));
        $antiqueSet = array_fill_keys($antiqueIds, true);

        foreach ($itemsById as $id => &$item) {
            $item['inAntiqueAchievement'] = isset($antiqueSet[$id]);
        }
        unset($item);

        return $antiqueIds;
    }

    /**
     * Build the standalone Dota 2 Base game catalog (shop items & recipes, neutral items,
     * and the complete Dota 2 hero roster) strictly separate from Dark Carnival event data.
     *
     * @param array<string, mixed>  $rawBaseItems
     * @param array<string, string> $locTokens
     * @param array<string, string> $englishItemNames
     *
     * @return array<string, mixed>
     */
    private function buildDota2Catalog(array $rawBaseItems, array $locTokens, array $englishItemNames): array
    {
        $baseRecipesByResult = [];
        $referencedComponents = [];

        // 1. Parse all non-obsolete Dota 2 base recipes
        foreach ($rawBaseItems as $key => $data) {
            if (! is_array($data)) {
                continue;
            }
            $isRecipe = (($data['ItemRecipe'] ?? '0') === '1') || isset($data['ItemRequirements']);
            if (! $isRecipe || (($data['IsObsolete'] ?? '0') === '1')) {
                continue;
            }
            $resultId = (string) ($data['ItemResult'] ?? '');
            if ($resultId === '') {
                continue;
            }

            $baseCost = (int) ($data['ItemCost'] ?? 0);
            $extraRecipeCost = 0;
            $paths = [];

            if (isset($data['ItemRequirements']) && is_array($data['ItemRequirements'])) {
                foreach ($data['ItemRequirements'] as $reqLine) {
                    if (! is_string($reqLine)) {
                        continue;
                    }
                    $parts = array_filter(array_map('trim', explode(';', $reqLine)), static fn (string $p): bool => $p !== '');
                    $path = [];
                    $pathExtraRecipeCost = 0;
                    foreach ($parts as $part) {
                        $isOptional = str_ends_with($part, '*');
                        $cleanId = rtrim($part, '*');
                        if ($cleanId === '') {
                            continue;
                        }
                        if (str_starts_with($cleanId, 'item_recipe_')) {
                            $refRecipe = $rawBaseItems[$cleanId] ?? null;
                            if (is_array($refRecipe) && isset($refRecipe['ItemCost']) && is_numeric($refRecipe['ItemCost'])) {
                                $pathExtraRecipeCost += (int) $refRecipe['ItemCost'];
                            }
                            continue;
                        }
                        $referencedComponents[$cleanId] = true;
                        $path[] = [
                            'id'       => $cleanId,
                            'name'     => $this->resolveBaseItemName($cleanId, $englishItemNames),
                            'optional' => $isOptional,
                        ];
                    }
                    if ($path !== []) {
                        $paths[] = $path;
                        if ($pathExtraRecipeCost > $extraRecipeCost) {
                            $extraRecipeCost = $pathExtraRecipeCost;
                        }
                    }
                }
            }

            if ($paths === []) {
                continue;
            }

            $baseRecipesByResult[$resultId] = [
                'id'       => (string) $key,
                'origin'   => 'base',
                'cost'     => $baseCost + $extraRecipeCost,
                'obsolete' => false,
                'paths'    => $paths,
            ];
        }

        // Optional neutral_items.txt tier map (Tier 1..5)
        $neutralTierMap = $this->parseNeutralTiers();
        $hasNeutralTierFile = $neutralTierMap !== [];

        $roshanDrops = [
            'item_aegis'           => true,
            'item_cheese'          => true,
            'item_refresher_shard' => true,
            'item_roshans_banner'  => true,
        ];
        $consumableIds = [
            'item_tango'           => true,
            'item_clarity'         => true,
            'item_flask'           => true,
            'item_enchanted_mango' => true,
            'item_faerie_fire'     => true,
            'item_blood_grenade'   => true,
            'item_dust'            => true,
            'item_smoke_of_deceit' => true,
            'item_ward_observer'   => true,
            'item_ward_sentry'     => true,
            'item_ward_dispenser'  => true,
            'item_tpscroll'        => true,
            'item_bottle'          => true,
            'item_aghanims_shard'  => true,
            'item_famango'         => true,
            'item_great_famango'   => true,
            'item_greater_famango' => true,
            'item_aegis'           => true,
            'item_cheese'          => true,
            'item_refresher_shard' => true,
            'item_roshans_banner'  => true,
        ];

        $dotaItemsById = [];
        $neutralsById  = [];

        // 2. Parse Dota 2 shop items and neutral items from items_base.txt
        foreach ($rawBaseItems as $key => $data) {
            if (! is_array($data) || ! str_starts_with((string) $key, 'item_')) {
                continue;
            }
            $id = (string) $key;
            if (str_starts_with($id, 'item_recipe_') || (($data['IsObsolete'] ?? '0') === '1')) {
                continue;
            }

            $isNeutralActive  = (($data['ItemIsNeutralActiveDrop'] ?? '0') === '1');
            $isNeutralPassive = (($data['ItemIsNeutralPassiveDrop'] ?? '0') === '1');

            if ($isNeutralActive || $isNeutralPassive) {
                $neutralKind = $isNeutralPassive ? 'enhancement' : 'artifact';
                $tierInfo = $neutralTierMap[$id] ?? null;
                $name = $this->resolveBaseItemName($id, $englishItemNames);
                $stats = $this->normalizeAbilityValues($data['AbilityValues'] ?? [], []);

                $neutral = [
                    'id'                  => $id,
                    'name'                => $name,
                    'notes'               => $neutralKind === 'enhancement'
                        ? 'Encantamiento neutral pasivo de Dota 2.'
                        : 'Artefacto neutral de Dota 2.',
                    'source'              => 'dota2_neutral',
                    'category'            => 'neutral',
                    'neutralKind'         => $neutralKind,
                    'tier'                => $tierInfo['tier'] ?? null,
                    'tiers'               => $tierInfo['tiers'] ?? [],
                    'activeInNeutralPool' => $hasNeutralTierFile ? ($tierInfo !== null) : true,
                    'isAntique'           => false,
                    'isTome'              => false,
                    'isObsolete'          => false,
                    'cost'                => 0,
                    'totalCost'           => 0,
                    'quality'             => isset($data['ItemQuality']) ? (string) $data['ItemQuality'] : null,
                    'behavior'            => $this->parseBehavior($data['AbilityBehavior'] ?? null),
                    'cooldown'            => isset($data['AbilityCooldown']) ? (string) $data['AbilityCooldown'] : null,
                    'manaCost'            => isset($data['AbilityManaCost']) ? (string) $data['AbilityManaCost'] : null,
                    'castRange'           => isset($data['AbilityCastRange']) ? (string) $data['AbilityCastRange'] : null,
                    'texture'             => isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null,
                    'icon'                => $this->resolveItemIcon($id, isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null, false),
                    'stats'               => $stats,
                    'levelsOverride'      => [],
                    'hasScaling'          => false,
                    'recipe'              => null,
                    'usedIn'              => [],
                    'activeInEvent'       => true,
                    'heroAvailability'    => 'all',
                    'availableHeroes'     => [],
                ];

                $rawDesc = $locTokens["dota_tooltip_ability_{$id}_description"] ?? null;
                $rawLore = $locTokens["dota_tooltip_ability_{$id}_lore"] ?? null;
                $neutral['descriptionSections'] = $rawDesc !== null ? $this->formatDescriptionSections($rawDesc, $neutral) : [];
                $neutral['lore'] = $rawLore !== null ? trim(strip_tags($rawLore)) : null;

                $neutralsById[$id] = $neutral;
                continue;
            }

            $cost = isset($data['ItemCost']) && is_numeric($data['ItemCost']) ? (int) $data['ItemCost'] : 0;
            $purchasable = (($data['ItemPurchasable'] ?? '1') !== '0');
            $hasRecipe = isset($baseRecipesByResult[$id]);
            $isUsedInRecipe = isset($referencedComponents[$id]);

            if (! $hasRecipe && ! $isUsedInRecipe && ! ($purchasable && $cost > 0) && ! isset($roshanDrops[$id])) {
                continue;
            }

            $shopTags = strtolower((string) ($data['ItemShopTags'] ?? ''));
            if ($hasRecipe) {
                $category = 'craftable';
            } elseif (isset($consumableIds[$id]) || str_contains($shopTags, 'consumable')) {
                $category = 'consumable';
            } else {
                $category = 'component';
            }

            $name = $this->resolveBaseItemName($id, $englishItemNames);
            $stats = $this->normalizeAbilityValues($data['AbilityValues'] ?? [], []);

            $item = [
                'id'                  => $id,
                'name'                => $name,
                'notes'               => null,
                'source'              => 'dota2_base',
                'category'            => $category,
                'isAntique'           => false,
                'isTome'              => false,
                'tomeAbility'         => null,
                'isObsolete'          => false,
                'excludeInCraftables' => false,
                'cost'                => $cost,
                'totalCost'           => $cost,
                'quality'             => isset($data['ItemQuality']) ? (string) $data['ItemQuality'] : null,
                'behavior'            => $this->parseBehavior($data['AbilityBehavior'] ?? null),
                'cooldown'            => isset($data['AbilityCooldown']) ? (string) $data['AbilityCooldown'] : null,
                'manaCost'            => isset($data['AbilityManaCost']) ? (string) $data['AbilityManaCost'] : null,
                'castRange'           => isset($data['AbilityCastRange']) ? (string) $data['AbilityCastRange'] : null,
                'disassemble'         => isset($data['ItemDisassembleRule']) ? (string) $data['ItemDisassembleRule'] : null,
                'texture'             => isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null,
                'icon'                => $this->resolveItemIcon($id, isset($data['AbilityTextureName']) ? (string) $data['AbilityTextureName'] : null, false),
                'stats'               => $stats,
                'levelsOverride'      => [],
                'hasScaling'          => false,
                'recipe'              => $baseRecipesByResult[$id] ?? null,
                'usedIn'              => [],
                'activeInEvent'       => true,
                'heroAvailability'    => 'all',
                'availableHeroes'     => [],
            ];

            $rawDesc = $locTokens["dota_tooltip_ability_{$id}_description"] ?? null;
            $rawLore = $locTokens["dota_tooltip_ability_{$id}_lore"] ?? null;
            $item['descriptionSections'] = $rawDesc !== null ? $this->formatDescriptionSections($rawDesc, $item) : [];
            $item['lore'] = $rawLore !== null ? trim(strip_tags($rawLore)) : null;

            $dotaItemsById[$id] = $item;
        }

        // 3. Build reverse usedIn links and sync component names for Dota 2 base items
        foreach ($dotaItemsById as $resultId => $item) {
            $recipe = $item['recipe'];
            if ($recipe === null || $recipe['obsolete']) {
                continue;
            }
            $seenForResult = [];
            foreach ($recipe['paths'] as $pIdx => $path) {
                foreach ($path as $cIdx => $comp) {
                    $compId = $comp['id'];
                    if (! isset($dotaItemsById[$compId])) {
                        continue;
                    }
                    $dotaItemsById[$resultId]['recipe']['paths'][$pIdx][$cIdx]['name'] = $dotaItemsById[$compId]['name'];
                    if (! isset($seenForResult[$compId])) {
                        $seenForResult[$compId] = true;
                        $dotaItemsById[$compId]['usedIn'][] = [
                            'id'           => $resultId,
                            'name'         => $item['name'],
                            'recipeCost'   => $recipe['cost'],
                            'recipeOrigin' => 'base',
                            'category'     => $item['category'],
                        ];
                    }
                }
            }
        }

        // 4. Compute recursive total gold costs & pathCosts
        $this->computeTotalCosts($dotaItemsById);

        // 5. Build sorted collections
        $dotaItems = array_values($dotaItemsById);
        usort($dotaItems, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));

        $dotaNeutrals = array_values($neutralsById);
        usort($dotaNeutrals, static function (array $a, array $b): int {
            $ta = $a['tier'] ?? 99;
            $tb = $b['tier'] ?? 99;
            if ($ta !== $tb) {
                return $ta <=> $tb;
            }
            if ($a['neutralKind'] !== $b['neutralKind']) {
                return $a['neutralKind'] === 'artifact' ? -1 : 1;
            }
            return strcasecmp($a['name'], $b['name']);
        });

        $dotaRecipeComponents = [];
        foreach ($dotaItemsById as $it) {
            if ($it['usedIn'] !== []) {
                $dotaRecipeComponents[] = [
                    'id'          => $it['id'],
                    'name'        => $it['name'],
                    'icon'        => $it['icon'],
                    'category'    => $it['category'],
                    'cost'        => $it['totalCost'],
                    'usedInCount' => count($it['usedIn']),
                ];
            }
        }
        usort($dotaRecipeComponents, static function (array $a, array $b): int {
            if ($a['usedInCount'] !== $b['usedInCount']) {
                return $b['usedInCount'] <=> $a['usedInCount'];
            }
            return strcasecmp($a['name'], $b['name']);
        });

        // 6. Parse complete Dota 2 Base Hero roster (npc_heroes.txt if present, fallback to Dota2HeroRoster)
        $dotaHeroes = $this->parseDota2BaseHeroes();
        $patchInfo  = $this->resolveDota2PatchInfo();

        $craftableCount = count(array_filter($dotaItems, static fn (array $it): bool => $it['recipe'] !== null && ! $it['recipe']['obsolete']));
        $artifactCount = count(array_filter($dotaNeutrals, static fn (array $n): bool => $n['neutralKind'] === 'artifact'));
        $enhancementCount = count(array_filter($dotaNeutrals, static fn (array $n): bool => $n['neutralKind'] === 'enhancement'));
        $heroesSource = ($dotaHeroes[0]['source'] ?? 'roster');

        return [
            'patch' => $patchInfo,
            'summary' => [
                'totalItems'          => count($dotaItems),
                'craftableRecipes'    => $craftableCount,
                'totalNeutrals'       => count($dotaNeutrals),
                'neutralArtifacts'    => $artifactCount,
                'neutralEnhancements' => $enhancementCount,
                'hasNeutralTiers'     => $hasNeutralTierFile,
                'totalHeroes'         => count($dotaHeroes),
                'heroesSource'        => $heroesSource,
                'recipeComponents'    => count($dotaRecipeComponents),
                'patchVersion'        => $patchInfo['version'],
            ],
            'items'            => $dotaItems,
            'neutrals'         => $dotaNeutrals,
            'heroes'           => $dotaHeroes,
            'recipeComponents' => $dotaRecipeComponents,
        ];
    }

    /**
     * Detect the current Dota 2 patch version from extracted game files:
     * 1. dota_patch.json (explicit metadata exported by sync-dota2.ps1)
     * 2. patchnotes_english.txt (official Valve DOTA_Patch_X_YYz tokens)
     * 3. steam.inf (ClientVersion & VersionDate)
     * 4. abilities_english.txt (fallback: highest // 7.XX patch marker)
     *
     * @return array{version: string|null, clientVersion: string|null, versionDate: string|null, source: string}
     */
    private function resolveDota2PatchInfo(): array
    {
        $version = null;
        $clientVersion = null;
        $versionDate = null;
        $source = 'unknown';

        // Read steam.inf metadata if present (ClientVersion, VersionDate)
        $steamInfPath = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['steam_inf'];
        if (is_file($steamInfPath)) {
            $inf = (string) @file_get_contents($steamInfPath);
            if (preg_match('/^ClientVersion\s*=\s*(\S+)/m', $inf, $m)) {
                $clientVersion = trim($m[1]);
            }
            if (preg_match('/^VersionDate\s*=\s*(.+)$/m', $inf, $m)) {
                $versionDate = trim($m[1]);
            }
        }

        // 1. Explicit dota_patch.json
        $patchJsonPath = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['dota_patch'];
        if (is_file($patchJsonPath)) {
            $raw = @file_get_contents($patchJsonPath);
            if (is_string($raw)) {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    if (! empty($decoded['patch']) && is_string($decoded['patch'])) {
                        $version = trim($decoded['patch']);
                        $source = 'dota_patch.json';
                    }
                    if (! empty($decoded['clientVersion']) && is_string($decoded['clientVersion'])) {
                        $clientVersion = trim($decoded['clientVersion']);
                    }
                    if (! empty($decoded['versionDate']) && is_string($decoded['versionDate'])) {
                        $versionDate = trim($decoded['versionDate']);
                    }
                }
            }
        }

        // 2. Official patchnotes_english.txt (highest DOTA_Patch_7_42b token)
        if ($version === null) {
            $pnPath = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['patchnotes_en'];
            if (is_file($pnPath)) {
                $pn = (string) @file_get_contents($pnPath);
                if (preg_match_all('/"DOTA_Patch_(\d+)_(\d+)([a-z]?)(?:_|")/i', $pn, $matches, PREG_SET_ORDER)) {
                    $best = $this->pickHighestDotaPatch($matches);
                    if ($best !== null) {
                        $version = $best;
                        $source = 'patchnotes_english.txt';
                    }
                }
            }
        }

        // 3. Fallback: highest 7.XX comment/marker in abilities_english.txt
        if ($version === null) {
            $abPath = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['loc_ab_en'];
            if (is_file($abPath)) {
                $ab = (string) @file_get_contents($abPath);
                if (preg_match_all('/\b(7)\.(\d{2})([a-z]?)\b/', $ab, $matches, PREG_SET_ORDER)) {
                    $best = $this->pickHighestDotaPatch($matches);
                    if ($best !== null) {
                        $version = $best;
                        $source = 'abilities_english.txt';
                    }
                }
            }
        }

        // 4. Fallback to steam.inf ClientVersion if still unknown
        if ($version === null && $clientVersion !== null) {
            $version = 'Build ' . $clientVersion;
            $source = 'steam.inf';
        }

        return [
            'version'       => $version,
            'clientVersion' => $clientVersion,
            'versionDate'   => $versionDate,
            'source'        => $source,
        ];
    }

    /**
     * @param list<array<int, string>> $matches
     */
    private function pickHighestDotaPatch(array $matches): ?string
    {
        $bestScore = -1;
        $bestLabel = null;
        foreach ($matches as $m) {
            $major = (int) $m[1];
            $minor = (int) $m[2];
            $letter = strtolower($m[3] ?? '');
            $letterScore = $letter !== '' ? (ord($letter) - ord('a') + 1) : 0;
            $score = ($major * 100000) + ($minor * 100) + $letterScore;
            if ($score > $bestScore) {
                $bestScore = $score;
                $bestLabel = "{$major}.{$minor}{$letter}";
            }
        }
        return $bestLabel;
    }

    /**
     * Parse optional extraido/neutral_items.txt to obtain official Tier 1..5 membership
     * (supports both Dota 2 7.38+ `neutral_tiers -> item_pools / enhancements` and flat legacy formats).
     *
     * @return array<string, array{tier: int, tiers: list<int>}>
     */
    private function parseNeutralTiers(): array
    {
        $raw = $this->loadRootBlock('neutral_items');
        if ($raw === []) {
            return [];
        }

        $tiersBlock = is_array($raw['neutral_tiers'] ?? null) ? $raw['neutral_tiers'] : $raw;
        $map = [];

        $addItem = static function (string $itemId, int $tierNum) use (&$map): void {
            if (! str_starts_with($itemId, 'item_')) {
                return;
            }
            if (! isset($map[$itemId])) {
                $map[$itemId] = ['tier' => $tierNum, 'tiers' => [$tierNum]];
                return;
            }
            if (! in_array($tierNum, $map[$itemId]['tiers'], true)) {
                $map[$itemId]['tiers'][] = $tierNum;
                sort($map[$itemId]['tiers']);
                $map[$itemId]['tier'] = $map[$itemId]['tiers'][0];
            }
        };

        $walkItems = static function (mixed $node, int $tierNum) use (&$walkItems, $addItem): void {
            if (! is_array($node)) {
                return;
            }
            foreach ($node as $k => $v) {
                $key = (string) $k;
                if ($key === '__comment') {
                    continue;
                }
                if (is_array($v)) {
                    $walkItems($v, $tierNum);
                } elseif (str_starts_with($key, 'item_') && (string) $v !== '0') {
                    $addItem($key, $tierNum);
                }
            }
        };

        foreach ($tiersBlock as $tierKey => $tierBlock) {
            if (! is_array($tierBlock) || ! is_numeric((string) $tierKey)) {
                continue;
            }
            $tierNum = (int) $tierKey;
            foreach (['item_pools', 'items', 'enhancements'] as $sectionKey) {
                if (isset($tierBlock[$sectionKey]) && is_array($tierBlock[$sectionKey])) {
                    $walkItems($tierBlock[$sectionKey], $tierNum);
                }
            }
        }

        return $map;
    }

    /**
     * Parse full Dota 2 hero roster from extraido/npc_heroes.txt if present,
     * falling back to Dota2HeroRoster::all() so all 127 Dota 2 heroes are available immediately.
     *
     * @return list<array<string, mixed>>
     */
    private function parseDota2BaseHeroes(): array
    {
        $fallback = Dota2HeroRoster::all();
        $rawBaseHeroes = $this->loadRootBlock('base_heroes');
        $heroes = [];

        $attrMap = [
            'DOTA_ATTRIBUTE_STRENGTH'     => 'strength',
            'DOTA_ATTRIBUTE_AGILITY'      => 'agility',
            'DOTA_ATTRIBUTE_INTELLECT'    => 'intelligence',
            'DOTA_ATTRIBUTE_ALL'          => 'universal',
        ];
        $atkMap = [
            'DOTA_UNIT_CAP_MELEE_ATTACK'  => 'Melee',
            'DOTA_UNIT_CAP_RANGED_ATTACK' => 'Ranged',
        ];

        $baseDefaults = is_array($rawBaseHeroes['npc_dota_hero_base'] ?? null) ? $rawBaseHeroes['npc_dota_hero_base'] : [];
        $pick = static function (array $data, string $key) use ($baseDefaults): mixed {
            return $data[$key] ?? ($baseDefaults[$key] ?? null);
        };

        if ($rawBaseHeroes !== []) {
            foreach ($rawBaseHeroes as $heroId => $data) {
                if (! is_array($data) || ! str_starts_with((string) $heroId, 'npc_dota_hero_')) {
                    continue;
                }
                if (in_array((string) $heroId, ['npc_dota_hero_base', 'npc_dota_hero_target_dummy'], true)) {
                    continue;
                }
                if (($data['Enabled'] ?? '1') === '0') {
                    continue;
                }
                $shortId = (string) preg_replace('/^npc_dota_hero_/', '', (string) $heroId);
                $fb = $fallback[$shortId] ?? null;

                $primaryAttr = $attrMap[(string) ($pick($data, 'AttributePrimary') ?? '')] ?? ($fb[1] ?? 'universal');
                $attackType  = $atkMap[(string) ($pick($data, 'AttackCapabilities') ?? '')] ?? ($fb[2] ?? 'Melee');
                $rolesRaw    = (string) ($data['Role'] ?? '');
                $roles       = $rolesRaw !== '' ? array_values(array_filter(array_map('trim', explode(',', $rolesRaw)))) : [];

                $numOrNull = static fn (mixed $v): ?float => is_numeric($v) ? (float) $v : null;
                $intOrNull = static fn (mixed $v): ?int => is_numeric($v) ? (int) $v : null;

                $heroes[$shortId] = [
                    'id'          => (string) $heroId,
                    'shortId'     => $shortId,
                    'name'        => $fb[0] ?? $this->humanizeHeroName($shortId),
                    'icon'        => $this->lookupIcon(["heroes/npc_dota_hero_{$shortId}_png.png", "heroes/npc_dota_hero_{$shortId}.png"]),
                    'primaryAttr' => $primaryAttr,
                    'attackType'  => $attackType,
                    'roles'       => $roles,
                    'complexity'  => $intOrNull($pick($data, 'Complexity')),
                    'moveSpeed'   => $intOrNull($pick($data, 'MovementSpeed')),
                    'baseStr'     => $intOrNull($pick($data, 'AttributeBaseStrength')),
                    'baseAgi'     => $intOrNull($pick($data, 'AttributeBaseAgility')),
                    'baseInt'     => $intOrNull($pick($data, 'AttributeBaseIntelligence')),
                    'strGain'     => $numOrNull($pick($data, 'AttributeStrengthGain')),
                    'agiGain'     => $numOrNull($pick($data, 'AttributeAgilityGain')),
                    'intGain'     => $numOrNull($pick($data, 'AttributeIntelligenceGain')),
                    'armor'       => $numOrNull($pick($data, 'ArmorPhysical')),
                    'attackRange' => $intOrNull($pick($data, 'AttackRange')),
                    'attackMin'   => $intOrNull($pick($data, 'AttackDamageMin')),
                    'attackMax'   => $intOrNull($pick($data, 'AttackDamageMax')),
                    'source'      => 'npc_heroes',
                ];
            }
        }

        if ($heroes === []) {
            foreach ($fallback as $shortId => [$name, $primaryAttr, $attackType]) {
                $heroes[$shortId] = [
                    'id'          => 'npc_dota_hero_' . $shortId,
                    'shortId'     => $shortId,
                    'name'        => $name,
                    'icon'        => $this->lookupIcon(["heroes/npc_dota_hero_{$shortId}_png.png", "heroes/npc_dota_hero_{$shortId}.png"]),
                    'primaryAttr' => $primaryAttr,
                    'attackType'  => $attackType,
                    'roles'       => [],
                    'complexity'  => null,
                    'moveSpeed'   => null,
                    'baseStr'     => null,
                    'baseAgi'     => null,
                    'baseInt'     => null,
                    'strGain'     => null,
                    'agiGain'     => null,
                    'intGain'     => null,
                    'armor'       => null,
                    'attackRange' => null,
                    'attackMin'   => null,
                    'attackMax'   => null,
                    'source'      => 'roster',
                ];
            }
        }

        $list = array_values($heroes);
        usort($list, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']));
        return $list;
    }

    /**
     * Load official English display names for Dota 2 items from abilities_english.txt.
     *
     * @return array<string, string>
     */
    private function loadEnglishItemNames(): array
    {
        $path = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['loc_ab_en'];
        if (! is_file($path)) {
            return [];
        }
        $content = file_get_contents($path);
        if ($content === false) {
            return [];
        }
        if (str_starts_with($content, "\xEF\xBB\xBF")) {
            $content = substr($content, 3);
        }

        $names = [];
        if (preg_match_all('/"DOTA_Tooltip_[Aa]bility_(item_[a-zA-Z0-9_]+)"\s+"((?:[^"\\\\]|\\\\.)*)"/u', $content, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $id = strtolower($m[1]);
                if (isset($names[$id]) || str_ends_with($id, '_description') || str_ends_with($id, '_lore')) {
                    continue;
                }
                $val = trim(stripcslashes($m[2]));
                if ($val !== '') {
                    $names[$id] = $val;
                }
            }
        }

        return $names;
    }

    /**
     * Resolve display name for a Dota 2 base/neutral item (preserving leveled names like Dagon 1..5).
     *
     * @param array<string, string> $englishItemNames
     */
    private function resolveBaseItemName(string $id, array $englishItemNames): string
    {
        if (preg_match('/^item_dagon(?:_([2-5]))?$/', $id, $m) === 1) {
            $lvl = $m[1] ?? '1';
            return "Dagon (Level {$lvl})";
        }
        if (isset($englishItemNames[strtolower($id)])) {
            return $englishItemNames[strtolower($id)];
        }
        return $this->humanizeItemId($id);
    }

    /**
     * Attach standard Dota 2 shop recipes from items_base.txt for catalog items
     * that do not already have a custom Dark Carnival recipe, expanding recursively
     * down to their base purchasable components.
     *
     * @param array<string, array<string, mixed>>  $itemsById
     * @param array<string, mixed>                 $rawBaseItems
     * @param array<string, array<string, string>> $scalingMap
     */
    private function attachBaseRecipes(array &$itemsById, array $rawBaseItems, array $scalingMap): void
    {
        if ($rawBaseItems === []) {
            return;
        }

        // 1. Index all non-obsolete base Dota 2 recipes by ItemResult
        $baseRecipesByResult = [];
        foreach ($rawBaseItems as $key => $data) {
            if (! is_array($data)) {
                continue;
            }
            $isRecipe = (($data['ItemRecipe'] ?? '0') === '1') || isset($data['ItemRequirements']);
            if (! $isRecipe || (($data['IsObsolete'] ?? '0') === '1')) {
                continue;
            }
            $resultId = (string) ($data['ItemResult'] ?? '');
            if ($resultId === '') {
                continue;
            }

            $baseCost = (int) ($data['ItemCost'] ?? 0);
            $extraRecipeCost = 0;
            $paths = [];

            if (isset($data['ItemRequirements']) && is_array($data['ItemRequirements'])) {
                foreach ($data['ItemRequirements'] as $reqLine) {
                    if (! is_string($reqLine)) {
                        continue;
                    }
                    $parts = array_filter(array_map('trim', explode(';', $reqLine)), static fn (string $p): bool => $p !== '');
                    $path = [];
                    $pathExtraRecipeCost = 0;
                    foreach ($parts as $part) {
                        $isOptional = str_ends_with($part, '*');
                        $cleanId = rtrim($part, '*');
                        if ($cleanId === '') {
                            continue;
                        }
                        // Fold referenced recipe scrolls (e.g. item_recipe_dagon in Dagon 2..5) into recipe gold cost
                        if (str_starts_with($cleanId, 'item_recipe_')) {
                            $refRecipe = $rawBaseItems[$cleanId] ?? null;
                            if (is_array($refRecipe) && isset($refRecipe['ItemCost']) && is_numeric($refRecipe['ItemCost'])) {
                                $pathExtraRecipeCost += (int) $refRecipe['ItemCost'];
                            }
                            continue;
                        }
                        $path[] = [
                            'id'       => $cleanId,
                            'name'     => $this->humanizeItemId($cleanId),
                            'optional' => $isOptional,
                        ];
                    }
                    if ($path !== []) {
                        $paths[] = $path;
                        if ($pathExtraRecipeCost > $extraRecipeCost) {
                            $extraRecipeCost = $pathExtraRecipeCost;
                        }
                    }
                }
            }

            if ($paths === []) {
                continue;
            }

            $baseRecipesByResult[$resultId] = [
                'id'       => (string) $key,
                'origin'   => 'base',
                'cost'     => $baseCost + $extraRecipeCost,
                'obsolete' => false,
                'paths'    => $paths,
            ];
        }

        // 2. BFS expand base recipes for every existing item without a custom recipe
        $queue = [];
        $queued = [];
        foreach ($itemsById as $id => $item) {
            if ($item['recipe'] === null && isset($baseRecipesByResult[$id])) {
                $queue[] = $id;
                $queued[$id] = true;
            }
        }

        $idx = 0;
        while ($idx < count($queue)) {
            $resultId = $queue[$idx++];
            if (! isset($itemsById[$resultId]) || $itemsById[$resultId]['recipe'] !== null || ! isset($baseRecipesByResult[$resultId])) {
                continue;
            }

            $recipe = $baseRecipesByResult[$resultId];
            $itemsById[$resultId]['recipe'] = $recipe;
            if (! $itemsById[$resultId]['isAntique'] && ! $itemsById[$resultId]['isTome']) {
                $itemsById[$resultId]['category'] = 'craftable';
            }

            $resultName = $itemsById[$resultId]['name'];
            $seenForResult = [];

            foreach ($recipe['paths'] as $pIdx => $path) {
                foreach ($path as $cIdx => $comp) {
                    $compId = $comp['id'];

                    if (! isset($itemsById[$compId])) {
                        $itemScaling = $scalingMap[$compId] ?? [];
                        $itemsById[$compId] = [
                            'id'                  => $compId,
                            'name'                => $this->humanizeItemId($compId),
                            'notes'               => 'Componente base de la tienda de Dota 2.',
                            'source'              => 'vanilla_base_component',
                            'category'            => 'component',
                            'isAntique'           => false,
                            'isTome'              => false,
                            'tomeAbility'         => null,
                            'isObsolete'          => false,
                            'excludeInCraftables' => false,
                            'cost'                => 0,
                            'quality'             => null,
                            'behavior'            => [],
                            'cooldown'            => null,
                            'manaCost'            => null,
                            'castRange'           => null,
                            'disassemble'         => null,
                            'texture'             => null,
                            'icon'                => $this->resolveItemIcon($compId, null, false),
                            'stats'               => [],
                            'levelsOverride'      => $this->formatScalingList($itemScaling),
                            'hasScaling'          => $itemScaling !== [],
                            'recipe'              => null,
                            'usedIn'              => [],
                        ];
                    }

                    // Keep component display name synchronized with canonical item name
                    $itemsById[$resultId]['recipe']['paths'][$pIdx][$cIdx]['name'] = $itemsById[$compId]['name'];

                    // Link reverse "usedIn" reference if not already present
                    if (! isset($seenForResult[$compId])) {
                        $seenForResult[$compId] = true;
                        $alreadyLinked = false;
                        foreach ($itemsById[$compId]['usedIn'] as $existing) {
                            if ($existing['id'] === $resultId) {
                                $alreadyLinked = true;
                                break;
                            }
                        }
                        if (! $alreadyLinked) {
                            $itemsById[$compId]['usedIn'][] = [
                                'id'           => $resultId,
                                'name'         => $resultName,
                                'recipeCost'   => $recipe['cost'],
                                'recipeOrigin' => 'base',
                                'category'     => $itemsById[$resultId]['category'],
                            ];
                        }
                    }

                    // Recursively expand sub-components that also have base Dota 2 recipes
                    if (! isset($queued[$compId]) && $itemsById[$compId]['recipe'] === null && isset($baseRecipesByResult[$compId])) {
                        $queue[] = $compId;
                        $queued[$compId] = true;
                    }
                }
            }
        }
    }

    /**
     * Enrich vanilla items with base Dota 2 ItemCost, AbilityValues, cooldown, manaCost, etc.
     *
     * @param array<string, array<string, mixed>> $itemsById
     * @param array<string, mixed>                $rawBaseItems
     * @param array<string, array<string, string>> $scalingMap
     */
    private function enrichItemsWithBaseData(array &$itemsById, array $rawBaseItems, array $scalingMap): void
    {
        if ($rawBaseItems === []) {
            return;
        }

        foreach ($itemsById as $id => &$item) {
            $base = $rawBaseItems[$id] ?? null;
            if (! is_array($base)) {
                continue;
            }

            if ($item['cost'] <= 0 && isset($base['ItemCost']) && is_numeric($base['ItemCost'])) {
                $item['cost'] = (int) $base['ItemCost'];
            }
            if ($item['stats'] === [] && isset($base['AbilityValues']) && is_array($base['AbilityValues'])) {
                $item['stats'] = $this->normalizeAbilityValues($base['AbilityValues'], $scalingMap[$id] ?? []);
            }
            if ($item['quality'] === null && isset($base['ItemQuality']) && is_string($base['ItemQuality'])) {
                $item['quality'] = $base['ItemQuality'];
            }
            if ($item['behavior'] === [] && isset($base['AbilityBehavior'])) {
                $item['behavior'] = $this->parseBehavior($base['AbilityBehavior']);
            }
            if ($item['cooldown'] === null && isset($base['AbilityCooldown']) && is_string($base['AbilityCooldown'])) {
                $item['cooldown'] = $base['AbilityCooldown'];
            }
            if ($item['manaCost'] === null && isset($base['AbilityManaCost']) && is_string($base['AbilityManaCost'])) {
                $item['manaCost'] = $base['AbilityManaCost'];
            }
            if ($item['castRange'] === null && isset($base['AbilityCastRange']) && is_string($base['AbilityCastRange'])) {
                $item['castRange'] = $base['AbilityCastRange'];
            }
        }
        unset($item);
    }

    /**
     * Recursively compute total gold cost for every item and every recipe path.
     *
     * @param array<string, array<string, mixed>> $itemsById
     */
    private function computeTotalCosts(array &$itemsById): void
    {
        $memo = [];

        $resolveCost = static function (string $id, array $visiting) use (&$itemsById, &$memo, &$resolveCost): int {
            if (isset($memo[$id])) {
                return $memo[$id];
            }
            if (isset($visiting[$id]) || ! isset($itemsById[$id])) {
                return 0;
            }
            $visiting[$id] = true;
            $item = $itemsById[$id];

            $recipe = $item['recipe'];
            if ($recipe !== null && ! $recipe['obsolete'] && $recipe['paths'] !== []) {
                $pathCosts = [];
                foreach ($recipe['paths'] as $path) {
                    $sum = (int) $recipe['cost'];
                    foreach ($path as $comp) {
                        $sum += $resolveCost($comp['id'], $visiting);
                    }
                    $pathCosts[] = $sum;
                }
                $itemsById[$id]['recipe']['pathCosts'] = $pathCosts;

                $computed = min($pathCosts);
                $total = $item['cost'] > 0 ? $item['cost'] : $computed;
                $memo[$id] = $total;
                return $total;
            }

            $memo[$id] = (int) $item['cost'];
            return $memo[$id];
        };

        foreach (array_keys($itemsById) as $id) {
            $total = $resolveCost($id, []);
            $itemsById[$id]['totalCost'] = $total;
            if ($itemsById[$id]['cost'] <= 0 && $total > 0) {
                $itemsById[$id]['cost'] = $total;
            }
        }
    }

    /**
     * Parse Dark Carnival Act 2 item pools (.vdata) and tag every item & relic with
     * activeInEvent, heroAvailability, and exact availableHeroes lists.
     *
     * @param array<string, array<string, mixed>> $itemsById
     * @param array<string, array<string, mixed>> $relicsById
     * @param array<string, array<string, mixed>> $heroesMap
     */
    private function applyEventPools(array &$itemsById, array &$relicsById, array &$heroesMap): void
    {
        $allHeroIds = array_keys($heroesMap);
        sort($allHeroIds);
        $totalHeroes = count($allHeroIds);

        $poolFile = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['item_pool'];
        $gmFile   = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES['game_mode'];

        $rawPools = is_file($poolFile) ? $this->kv3Parser->parseFile($poolFile) : [];
        $rawGm    = is_file($gmFile) ? $this->kv3Parser->parseFile($gmFile) : [];

        $itemDirectHeroes = [];     // itemId => [heroShort => true]
        $antiqueDirectHeroes = [];  // itemId => [heroShort => true]
        $relicPrimaryHeroes = [];   // relicId => [heroShort => true]
        $relicFlexHeroes = [];      // relicId => [heroShort => true]

        foreach ($rawPools as $key => $entry) {
            if ($key === 'generic_data_type' || ! is_array($entry)) {
                continue;
            }
            $heroName = (string) ($entry['m_sHeroName'] ?? '');
            $heroShort = $heroName !== ''
                ? (string) preg_replace('/^npc_dota_hero_/', '', $heroName)
                : (string) $key;

            $mItems = $entry['m_Items']['m_vecItemNames'] ?? [];
            if (is_array($mItems)) {
                foreach ($mItems as $itId) {
                    if (is_string($itId)) {
                        $itemDirectHeroes[$itId][$heroShort] = true;
                    }
                }
                if (isset($heroesMap[$heroShort])) {
                    $heroesMap[$heroShort]['poolCounts']['items'] = count($mItems);
                }
            }

            $mAntiques = $entry['m_Antiques']['m_vecItemNames'] ?? [];
            if (is_array($mAntiques)) {
                foreach ($mAntiques as $itId) {
                    if (is_string($itId)) {
                        $antiqueDirectHeroes[$itId][$heroShort] = true;
                    }
                }
                if (isset($heroesMap[$heroShort])) {
                    $heroesMap[$heroShort]['poolCounts']['antiques'] = count($mAntiques);
                }
            }

            $mSouvenirs = $entry['m_Souvenirs']['m_vecItemNames'] ?? [];
            if (is_array($mSouvenirs)) {
                foreach ($mSouvenirs as $relId) {
                    if (is_string($relId)) {
                        $relicPrimaryHeroes[$relId][$heroShort] = true;
                    }
                }
                if (isset($heroesMap[$heroShort])) {
                    $heroesMap[$heroShort]['poolCounts']['souvenirs'] = count($mSouvenirs);
                }
            }

            $mFlex = $entry['m_FlexSouvenirPool']['m_vecItemNames'] ?? [];
            if (is_array($mFlex)) {
                foreach ($mFlex as $relId) {
                    if (is_string($relId)) {
                        $relicFlexHeroes[$relId][$heroShort] = true;
                    }
                }
                if (isset($heroesMap[$heroShort])) {
                    $heroesMap[$heroShort]['poolCounts']['flexSouvenirs'] = count($mFlex);
                }
            }
        }

        // Limited-Time Offer items (available to all heroes in the shop)
        $ltoSet = [];
        $act2 = is_array($rawGm['dark_carnival_act2'] ?? null) ? $rawGm['dark_carnival_act2'] : [];
        foreach (['m_LimitedTimeOfferItems', 'm_LimitedTimeOfferAugmentTools'] as $ltoKey) {
            $vec = $act2[$ltoKey]['m_vecItemNames'] ?? [];
            if (is_array($vec)) {
                foreach ($vec as $itId) {
                    if (is_string($itId)) {
                        $ltoSet[$itId] = true;
                    }
                }
            }
        }

        // Helper: collect direct heroes + inherited heroes from active parent recipes (usedIn)
        $resolveItemHeroes = static function (string $id, array $visiting) use (
            &$itemsById,
            &$itemDirectHeroes,
            &$antiqueDirectHeroes,
            &$ltoSet,
            &$allHeroIds,
            &$resolveItemHeroes
        ): array {
            if (isset($visiting[$id])) {
                return [];
            }
            $visiting[$id] = true;

            if (isset($ltoSet[$id])) {
                return array_fill_keys($allHeroIds, true);
            }

            $heroes = array_merge(
                $itemDirectHeroes[$id] ?? [],
                $antiqueDirectHeroes[$id] ?? []
            );

            $item = $itemsById[$id] ?? null;
            if ($item !== null) {
                foreach ($item['usedIn'] as $parent) {
                    $parentHeroes = $resolveItemHeroes($parent['id'], $visiting);
                    foreach ($parentHeroes as $h => $_) {
                        $heroes[$h] = true;
                    }
                }
            }

            return $heroes;
        };

        // Also check vanilla recipes from items_base.txt so base components of active vanilla items (e.g. BKB, Mjollnir) are recognized as active
        foreach ($itemsById as $id => &$item) {
            $directSet = array_merge(
                $itemDirectHeroes[$id] ?? [],
                $antiqueDirectHeroes[$id] ?? []
            );
            $directList = array_keys($directSet);
            sort($directList);

            $inLto = isset($ltoSet[$id]);

            // Special handling for utility/socket/pickup/tome items
            $heroSet = $resolveItemHeroes($id, []);
            if ($item['isTome'] && $item['tomeAbility'] !== null) {
                $tomeHero = $this->matchHeroFromAbility($item['tomeAbility'], $heroesMap);
                if ($tomeHero !== null) {
                    $heroSet[$tomeHero] = true;
                    $directList = [$tomeHero];
                }
            }

            $isGlobalUtility = in_array($item['category'], ['tool', 'consumable', 'utility'], true)
                && ! $item['isObsolete']
                && $id !== 'item_dc_unknown_antique'
                && $id !== 'item_dc_divine_regalia_broken';

            if ($isGlobalUtility) {
                $heroSet = array_fill_keys($allHeroIds, true);
            }

            $availableList = array_keys($heroSet);
            sort($availableList);

            $active = ! $item['isObsolete'] && ($availableList !== [] || $inLto);
            if (! $active) {
                $availability = 'inactive';
            } elseif ($inLto || ($totalHeroes > 0 && count($availableList) >= $totalHeroes)) {
                $availability = 'all';
            } else {
                $availability = 'exclusive';
            }

            $item['activeInEvent']      = $active;
            $item['heroAvailability']   = $availability;
            $item['availableHeroes']    = $availableList;
            $item['directHeroes']       = $directList;
            $item['inLimitedTimeOffer'] = $inLto;
        }
        unset($item);

        // Relics availability
        foreach ($relicsById as $relId => &$relic) {
            $primary = array_keys($relicPrimaryHeroes[$relId] ?? []);
            sort($primary);
            $flex = array_keys($relicFlexHeroes[$relId] ?? []);
            sort($flex);
            $combined = array_values(array_unique(array_merge($primary, $flex)));
            sort($combined);

            $active = ! $relic['disabled'] && $combined !== [];
            if (! $active) {
                $availability = 'inactive';
            } elseif ($totalHeroes > 0 && count($combined) >= $totalHeroes) {
                $availability = 'all';
            } else {
                $availability = 'exclusive';
            }

            $relic['activeInEvent']    = $active;
            $relic['heroAvailability'] = $availability;
            $relic['availableHeroes']  = $combined;
            $relic['primaryHeroes']    = $primary;
            $relic['flexHeroes']       = $flex;
        }
        unset($relic);
    }

    /**
     * Load item & relic localization tokens (Latam Spanish priority, English fallback).
     *
     * @return array<string, string>
     */
    private function loadLocalizationTokens(): array
    {
        $tokens = [];
        $order = ['loc_dc_latam', 'loc_ab_latam', 'loc_dc_en', 'loc_ab_en'];

        foreach ($order as $alias) {
            $path = $this->dataDir . DIRECTORY_SEPARATOR . self::SOURCE_FILES[$alias];
            if (! is_file($path)) {
                continue;
            }
            $content = file_get_contents($path);
            if ($content === false) {
                continue;
            }
            if (str_starts_with($content, "\xEF\xBB\xBF")) {
                $content = substr($content, 3);
            }

            // Fast targeted extraction of item/relic/affix tooltip tokens
            if (preg_match_all('/"(DOTA_Tooltip_[Aa]bility_item_[^"]+)"\s+"((?:[^"\\\\]|\\\\.)*)"/u', $content, $matches, PREG_SET_ORDER)) {
                foreach ($matches as $m) {
                    $lk = strtolower($m[1]);
                    if (isset($tokens[$lk])) {
                        continue;
                    }
                    $val = stripcslashes($m[2]);
                    if (trim($val) !== '') {
                        $tokens[$lk] = $val;
                    }
                }
            }
        }

        return $tokens;
    }

    /**
     * Attach formatted descriptions (with %stat% placeholders interpolated) to Items and Relics.
     *
     * @param array<string, array<string, mixed>> $itemsById
     * @param array<string, array<string, mixed>> $relicsById
     * @param array<string, string>               $locTokens
     */
    private function applyDescriptions(array &$itemsById, array &$relicsById, array $locTokens): void
    {
        foreach ($itemsById as $id => &$item) {
            $altId = (string) preg_replace('/^item_dc_/', 'item_', $id);
            $rawDesc = $locTokens["dota_tooltip_ability_{$id}_description"]
                ?? $locTokens["dota_tooltip_ability_{$altId}_description"]
                ?? null;

            $rawLore = $locTokens["dota_tooltip_ability_{$id}_lore"]
                ?? $locTokens["dota_tooltip_ability_{$altId}_lore"]
                ?? null;

            $item['descriptionSections'] = $rawDesc !== null
                ? $this->formatDescriptionSections($rawDesc, $item)
                : [];
            $item['lore'] = $rawLore !== null ? trim(strip_tags($rawLore)) : null;
        }
        unset($item);

        foreach ($relicsById as $id => &$relic) {
            $rawDesc = $locTokens["dota_tooltip_ability_{$id}_description"] ?? null;
            $rawLore = $locTokens["dota_tooltip_ability_{$id}_lore"] ?? null;

            $relic['descriptionSections'] = $rawDesc !== null
                ? $this->formatDescriptionSections($rawDesc, $relic)
                : [];
            $relic['lore'] = $rawLore !== null ? trim(strip_tags($rawLore)) : null;
        }
        unset($relic);
    }

    /**
     * Interpolate %stat_key% placeholders and parse Valve <h1>/<br> markup into clean sections.
     *
     * @param array<string, mixed> $entity
     *
     * @return list<array{heading: string|null, body: string}>
     */
    private function formatDescriptionSections(string $rawDesc, array $entity): array
    {
        $statLookup = [];
        foreach (($entity['stats'] ?? []) as $st) {
            $statLookup[strtolower((string) $st['key'])] = (string) $st['raw'];
        }
        if (! empty($entity['cooldown'])) {
            $statLookup['abilitycooldown'] = (string) $entity['cooldown'];
        }
        if (! empty($entity['manaCost'])) {
            $statLookup['abilitymanacost'] = (string) $entity['manaCost'];
        }
        if (! empty($entity['castRange'])) {
            $statLookup['abilitycastrange'] = (string) $entity['castRange'];
        }

        // Replace %stat_name% placeholders with actual values; preserve %% as literal %
        $text = str_replace('%%', '__PCT__', $rawDesc);
        $text = (string) preg_replace_callback('/%([a-zA-Z0-9_]+)%/', static function (array $m) use ($statLookup): string {
            $k = strtolower($m[1]);
            if (isset($statLookup[$k])) {
                return $statLookup[$k];
            }
            return $m[0];
        }, $text);
        $text = str_replace('__PCT__', '%', $text);

        // Normalize <br> tags to newlines
        $text = (string) preg_replace('/<br\s*\/?>/i', "\n", $text);

        // Split on <h1>...</h1> blocks cleanly
        $sections = [];
        $parts = preg_split('/(<h1>.*?<\/h1>)/is', $text, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY);
        if (! is_array($parts)) {
            $clean = trim(strip_tags($text));
            return $clean !== '' ? [['heading' => null, 'body' => $clean]] : [];
        }

        $pendingHeading = null;
        foreach ($parts as $part) {
            if (preg_match('/^<h1>(.*?)<\/h1>$/is', $part, $hm)) {
                $pendingHeading = trim(strip_tags($hm[1]));
                continue;
            }
            $body = trim(strip_tags($part));
            $body = (string) preg_replace("/\n{3,}/", "\n\n", $body);
            if ($body !== '' || $pendingHeading !== null) {
                $sections[] = [
                    'heading' => $pendingHeading,
                    'body'    => $body,
                ];
                $pendingHeading = null;
            }
        }

        if ($pendingHeading !== null) {
            $sections[] = ['heading' => $pendingHeading, 'body' => ''];
        }

        return $sections;
    }

    /**
     * Index extracted game image files once per build.
     *
     * @return array<string, string>
     */
    private function getIconIndex(): array
    {
        if ($this->iconIndex !== null) {
            return $this->iconIndex;
        }

        $this->iconIndex = [];
        if (! is_dir($this->imagesDir)) {
            return $this->iconIndex;
        }

        $iterator = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($this->imagesDir, \FilesystemIterator::SKIP_DOTS)
        );
        $baseLen = strlen($this->imagesDir) + 1;

        foreach ($iterator as $file) {
            if (! $file->isFile()) {
                continue;
            }
            $rel = str_replace('\\', '/', substr($file->getPathname(), $baseLen));
            $this->iconIndex[strtolower($rel)] = $this->imagesPublicPath . '/' . $rel;
        }

        return $this->iconIndex;
    }

    /**
     * @param list<string> $candidates
     */
    private function lookupIcon(array $candidates): ?string
    {
        $index = $this->getIconIndex();
        foreach ($candidates as $candidate) {
            if ($candidate === '') {
                continue;
            }
            $key = strtolower(ltrim(str_replace('\\', '/', $candidate), '/'));
            if (isset($index[$key])) {
                return $index[$key];
            }
        }
        return null;
    }

    private function resolveItemIcon(string $itemId, ?string $texture, bool $isTome): ?string
    {
        $candidates = [];

        if ($texture !== null && $texture !== '') {
            if (str_starts_with($texture, 'file://{images}/')) {
                $sub = substr($texture, strlen('file://{images}/'));
                $candidates[] = $sub;
                $candidates[] = (string) preg_replace('/\.png$/i', '_png.png', $sub);
            } else {
                $noItem = (string) preg_replace('/^item_/', '', $texture);
                $candidates[] = "items/{$noItem}_png.png";
                $candidates[] = "items/{$noItem}.png";
                $candidates[] = "items/{$texture}_png.png";
                $candidates[] = "items/{$texture}.png";
            }
        }

        $idNoItem = (string) preg_replace('/^item_/', '', $itemId);
        $idNoDc   = (string) preg_replace('/^item_(dark_carnival_|dc_)/', '', $itemId);

        $candidates[] = "items/{$idNoItem}_png.png";
        $candidates[] = "items/dark_carnival_game_mode/{$idNoItem}_png.png";
        $candidates[] = "items/{$idNoDc}_png.png";
        $candidates[] = "items/dark_carnival_game_mode/{$idNoDc}_png.png";
        $candidates[] = "items/dark_carnival_game_mode/dc_{$idNoDc}_png.png";

        if ($isTome) {
            $candidates[] = 'items/dark_carnival_game_mode/dark_carnival_aghanims_tome_png.png';
        }
        if (str_contains($itemId, 'bag_of_gold')) {
            $candidates[] = 'items/dark_carnival_game_mode/bag_of_gold_png.png';
        }

        return $this->lookupIcon($candidates);
    }

    /**
     * @param array<string, mixed>               $data
     * @param array<string, array<string, mixed>> $heroesMap
     * @param array<string, array<string, mixed>> $relicsById
     */
    private function resolveAffixIcon(
        array $data,
        string $pool,
        ?string $heroShort,
        ?string $primaryTarget,
        array $heroesMap,
        array $relicsById
    ): ?string {
        $rawTex = (string) ($data['TextureName'] ?? $data['AbilityTextureName'] ?? '');
        if ($rawTex !== '') {
            $candidates = [];
            if (str_starts_with($rawTex, 'file://{images}/')) {
                $sub = substr($rawTex, strlen('file://{images}/'));
                $candidates[] = $sub;
                $candidates[] = (string) preg_replace('/\.png$/i', '_png.png', $sub);
            } else {
                $noItem = (string) preg_replace('/^item_/', '', $rawTex);
                $candidates[] = "items/{$noItem}_png.png";
                $candidates[] = "items/{$rawTex}_png.png";
            }
            $hit = $this->lookupIcon($candidates);
            if ($hit !== null) {
                return $hit;
            }
        }

        if ($pool === 'Souvenir' && $primaryTarget !== null && isset($relicsById[$primaryTarget]['icon'])) {
            return $relicsById[$primaryTarget]['icon'];
        }

        if ($heroShort !== null && isset($heroesMap[$heroShort]['icon'])) {
            return $heroesMap[$heroShort]['icon'];
        }

        return $this->lookupIcon(['items/dark_carnival_game_mode/dark_carnival_enchantment_paper_png.png']);
    }

    /**
     * Persist compiled catalog to writable/cache/.
     *
     * @param array<string, mixed> $catalog
     */
    private function writeCache(array $catalog): void
    {
        $dir = dirname($this->cacheFile);
        if (! is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        $json = json_encode($catalog, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json !== false) {
            @file_put_contents($this->cacheFile, $json, LOCK_EX);
        }
    }

    /**
     * @param list<array<string, mixed>> $list
     *
     * @return array<string, array<string, mixed>>
     */
    private function indexById(array $list): array
    {
        $map = [];
        foreach ($list as $entry) {
            $map[(string) $entry['id']] = $entry;
        }
        return $map;
    }

    /**
     * @param array<string, mixed> $entries
     *
     * @return array<string, int>
     */
    private function countPrimaryComments(array $entries): array
    {
        $counts = [];
        foreach ($entries as $data) {
            if (! is_array($data) || empty($data['__comment'])) {
                continue;
            }
            $primary = $this->extractPrimaryCommentLine((string) $data['__comment']);
            if ($primary !== '') {
                $counts[$primary] = ($counts[$primary] ?? 0) + 1;
            }
        }
        return $counts;
    }

    private function extractPrimaryCommentLine(string $comment): string
    {
        $parts = array_values(array_filter(
            array_map('trim', explode('|', $comment)),
            static fn (string $p): bool => $p !== '' && ! in_array(strtoupper($p), ['DC RELICS', 'GENERAL', 'ITEM INFO', 'SPECIAL'], true)
        ));

        return $parts[0] ?? '';
    }

    /**
     * @param array<string, mixed> $data
     * @param array<string, int>   $commentFreq
     *
     * @return array{0: string, 1: string|null}
     */
    private function resolveItemNameAndNotes(string $key, array $data, array $commentFreq): array
    {
        $comment = isset($data['__comment']) ? (string) $data['__comment'] : '';
        $parts = array_values(array_filter(
            array_map('trim', explode('|', $comment)),
            static fn (string $p): bool => $p !== '' && ! in_array(strtoupper($p), ['DC RELICS', 'GENERAL', 'ITEM INFO', 'SPECIAL'], true)
        ));

        $primary = $parts[0] ?? '';
        $notes = count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : null;

        if ($primary !== '' && ($commentFreq[$primary] ?? 0) <= 1) {
            $cleaned = (string) preg_replace('/^DC\s*-\s*/i', '', $primary);
            $cleaned = (string) preg_replace('/^DC\s+/i', '', $cleaned);
            // Fix minor Valve typo in source comment ("Divine Reglia" -> "Divine Regalia")
            if ($cleaned === 'Divine Reglia') {
                $cleaned = 'Divine Regalia';
            }
            return [$cleaned, $notes];
        }

        return [$this->humanizeItemId($key), $notes];
    }

    /**
     * @param array<string, mixed> $data
     * @param array<string, int>   $commentFreq
     *
     * @return array{0: string, 1: string|null}
     */
    private function resolveRelicName(string $key, array $data, array $commentFreq): array
    {
        $comment = isset($data['__comment']) ? (string) $data['__comment'] : '';
        $parts = array_values(array_filter(
            array_map('trim', explode('|', $comment)),
            static fn (string $p): bool => $p !== '' && ! in_array(strtoupper($p), ['DC RELICS', 'GENERAL', 'ITEM INFO', 'SPECIAL'], true)
        ));

        $primary = $parts[0] ?? '';
        $notes = count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : null;

        // Avoid duplicated copy-paste comments (e.g., aggrons_lucky_tibia had "DC Relic - Gummy Vitamin")
        if ($primary !== '' && ($commentFreq[$primary] ?? 0) <= 1) {
            $cleaned = (string) preg_replace('/^DC\s+Relic\s*-\s*/i', '', $primary);
            $cleaned = (string) preg_replace('/^DC\s*-\s*/i', '', $cleaned);
            return [$cleaned, $notes];
        }

        $cleanKey = (string) preg_replace('/^item_dark_carnival_relic_/', '', $key);
        return [$this->titleCaseWords($cleanKey), $notes];
    }

    /**
     * @param array<string, mixed> $data
     */
    private function resolveAffixName(string $key, array $data): string
    {
        $comment = isset($data['__comment']) ? (string) $data['__comment'] : '';
        $primary = $this->extractPrimaryCommentLine($comment);
        if ($primary !== '') {
            $cleaned = (string) preg_replace('/^DC\s+Affix\s*-\s*/i', '', $primary);
            $cleaned = (string) preg_replace('/^Event\s+NPC\s*-\s*/i', '', $cleaned);
            return $cleaned;
        }

        $cleanKey = (string) preg_replace('/^item_dark_carnival_affix_(relic_|event_npc_|eldritch_)?/', '', $key);
        return $this->titleCaseWords($cleanKey);
    }

    /**
     * @param array<string, array<string, mixed>> $heroesMap
     */
    private function matchHeroFromAbility(string $abilityName, array $heroesMap): ?string
    {
        if ($abilityName === '') {
            return null;
        }
        // Sort longest hero shortIds first to avoid partial prefix ambiguity
        $heroIds = array_keys($heroesMap);
        usort($heroIds, static fn (string $a, string $b): int => strlen($b) <=> strlen($a));

        foreach ($heroIds as $h) {
            if (str_starts_with($abilityName, $h . '_') || str_contains($abilityName, '_' . $h . '_')) {
                return $h;
            }
        }
        return null;
    }

    /**
     * @param array<string, array<string, mixed>> $heroesMap
     */
    private function matchHeroFromKey(string $key, array $heroesMap): ?string
    {
        $heroIds = array_keys($heroesMap);
        usort($heroIds, static fn (string $a, string $b): int => strlen($b) <=> strlen($a));

        foreach ($heroIds as $h) {
            if (str_contains($key, '_' . $h . '_')) {
                return $h;
            }
        }
        return null;
    }

    /**
     * @return list<string>
     */
    private function parseBehavior(mixed $raw): array
    {
        if (! is_string($raw) || trim($raw) === '') {
            return [];
        }
        $parts = array_map('trim', explode('|', $raw));
        $out = [];
        foreach ($parts as $p) {
            if ($p === '') {
                continue;
            }
            $clean = (string) preg_replace('/^DOTA_ABILITY_BEHAVIOR_/', '', $p);
            $out[] = $this->titleCaseWords(strtolower($clean));
        }
        return $out;
    }

    /**
     * @return list<string>
     */
    private function splitTierValues(string $raw): array
    {
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return [];
        }
        $parts = preg_split('/\s+/', $trimmed);
        return is_array($parts) ? array_values($parts) : [$trimmed];
    }

    private function humanizeItemId(string $id): string
    {
        $special = [
            'item_pers'                => 'Perseverance',
            'item_lifesteal'           => 'Morbid Mask',
            'item_sobi_mask'           => "Sage's Mask",
            'item_mantle'              => 'Mantle of Intelligence',
            'item_relic'               => 'Sacred Relic',
            'item_ancient_janggo'      => 'Drum of Endurance',
            'item_lesser_crit'         => 'Crystalys',
            'item_greater_crit'        => 'Daedalus',
            'item_boots'               => 'Boots of Speed',
            'item_boots_of_elves'      => 'Band of Elvenskin',
            'item_ogre_axe'            => 'Ogre Axe',
            'item_ultimate_orb'        => 'Ultimate Orb',
            'item_armlet'              => 'Armlet of Mordiggian',
            'item_assault'             => 'Assault Cuirass',
            'item_basher'              => 'Skull Basher',
            'item_berserkers_sabatons' => 'Sabatons of Mordiggian',
            'item_bfury'               => 'Battle Fury',
            'item_blight_stone'        => 'Orb of Blight',
            'item_blink'               => 'Blink Dagger',
            'item_branches'            => 'Iron Branch',
            'item_crellas_crozier'     => "Crella's Crozier",
            'item_cyclone'             => "Eul's Scepter of Divinity",
            'item_dagon'               => 'Dagon (Level 1)',
            'item_dagon_2'             => 'Dagon (Level 2)',
            'item_dagon_3'             => 'Dagon (Level 3)',
            'item_dagon_4'             => 'Dagon (Level 4)',
            'item_dagon_5'             => 'Dagon (Level 5)',
            'item_devastator'          => 'Parasma',
            'item_eagle'               => 'Eaglesong',
            'item_famango'             => 'Healing Lotus',
            'item_gauntlets'           => 'Gauntlets of Strength',
            'item_ghost'               => 'Ghost Scepter',
            'item_gloves'              => 'Gloves of Haste',
            'item_great_famango'       => 'Great Healing Lotus',
            'item_greater_famango'     => 'Greater Healing Lotus',
            'item_gungir'              => 'Gleipnir',
            'item_heart'               => 'Heart of Tarrasque',
            'item_heavens_halberd'     => "Heaven's Halberd",
            'item_hydras_breath'       => "Hydra's Breath",
            'item_invis_sword'         => 'Shadow Blade',
            'item_manta'               => 'Manta Style',
            'item_necronomicon_3'      => 'Necronomicon (Level 3)',
            'item_orchid'              => 'Orchid Malevolence',
            'item_pipe'                => 'Pipe of Insight',
            'item_rapier'              => 'Divine Rapier',
            'item_refresher'           => 'Refresher Orb',
            'item_ristuls_devotion'    => "Ristul's Devotion",
            'item_robe'                => 'Robe of the Magi',
            'item_sheepstick'          => 'Scythe of Vyse',
            'item_shivas_guard'        => "Shiva's Guard",
            'item_skadi'               => 'Eye of Skadi',
            'item_slippers'            => 'Slippers of Agility',
            'item_specialists_array'   => "Specialist's Array",
            'item_sphere'              => "Linken's Sphere",
            'item_travel_boots'        => 'Boots of Travel',
            'item_travel_boots_2'      => 'Boots of Travel 2',
            'item_ultimate_scepter'    => "Aghanim's Scepter",
            'item_ultimate_scepter_2'  => "Aghanim's Blessing",
            'item_vladmir'             => "Vladmir's Offering",
            'item_ward_dispenser'      => 'Observer and Sentry Wards',
            'item_ward_observer'       => 'Observer Ward',
            'item_ward_sentry'         => 'Sentry Ward',
        ];

        if (isset($special[$id])) {
            return $special[$id];
        }

        $clean = (string) preg_replace('/^item_(dark_carnival_|dc_)?/', '', $id);
        return $this->titleCaseWords($clean);
    }

    private function humanizeHeroName(string $shortId): string
    {
        $special = [
            'shredder'            => 'Timbersaw',
            'windrunner'          => 'Windranger',
            'keeper_of_the_light' => 'Keeper of the Light',
            'legion_commander'    => 'Legion Commander',
            'crystal_maiden'      => 'Crystal Maiden',
            'troll_warlord'       => 'Troll Warlord',
            'dark_seer'           => 'Dark Seer',
            'void_spirit'         => 'Void Spirit',
            'arc_warden'          => 'Arc Warden',
            'spirit_breaker'      => 'Spirit Breaker',
        ];

        return $special[$shortId] ?? $this->titleCaseWords($shortId);
    }

    private function humanizeAbilityName(string $abilityId, ?string $heroShort): string
    {
        $clean = $abilityId;
        if ($heroShort !== null && str_starts_with($clean, $heroShort . '_')) {
            $clean = substr($clean, strlen($heroShort) + 1);
        }
        $clean = (string) preg_replace('/^darkcarnival_/', '', $clean);
        $clean = (string) preg_replace('/_dc$/', '', $clean);
        $clean = (string) preg_replace('/^dc_/', '', $clean);

        return $this->titleCaseWords($clean);
    }

    private function humanizeStatKey(string $statKey): string
    {
        $special = [
            'AbilityCooldown'  => 'Cooldown',
            'AbilityManaCost'  => 'Mana Cost',
            'AbilityCastRange' => 'Cast Range',
            'AbilityDuration'  => 'Duration',
            'AbilityCharges'   => 'Charges',
            'additional_levels'=> 'Additional Levels',
        ];

        if (isset($special[$statKey])) {
            return $special[$statKey];
        }

        // Convert camelCase to snake_case before title-casing
        $snake = (string) preg_replace('/([a-z])([A-Z])/', '$1_$2', $statKey);
        $label = $this->titleCaseWords(strtolower($snake));

        // Polish common Dota abbreviations
        $replacements = [
            ' Pct'  => ' (%)',
            ' Hp '  => ' HP ',
            ' Hp'   => ' HP',
            ' Mp '  => ' MP ',
            ' Mp'   => ' MP',
            ' Aoe ' => ' AoE ',
            ' Aoe'  => ' AoE',
            ' Dps'  => ' DPS',
            ' Str'  => ' STR',
            ' Agi'  => ' AGI',
            ' Int'  => ' INT',
            ' Xp'   => ' XP',
        ];

        return str_replace(array_keys($replacements), array_values($replacements), $label);
    }

    private function titleCaseWords(string $snake): string
    {
        $words = explode('_', str_replace('-', '_', $snake));
        $minor = ['of', 'the', 'and', 'in', 'on', 'per', 'to', 'by', 'for', 'a', 'an'];
        $out = [];

        foreach ($words as $idx => $word) {
            if ($word === '') {
                continue;
            }
            $lower = strtolower($word);
            if ($idx > 0 && in_array($lower, $minor, true)) {
                $out[] = $lower;
            } else {
                $out[] = ucfirst($lower);
            }
        }

        return implode(' ', $out);
    }
}
