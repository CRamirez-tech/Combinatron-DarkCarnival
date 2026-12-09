<?php

declare(strict_types=1);

namespace App\Games;

use App\Libraries\GameDataService;

/**
 * Central registry of all craftable/combinable games supported by Combinatron.
 * Register new GameModuleInterface implementations in the constructor to expose them
 * automatically in the main Hub (/), /games/{slug}, /api/games/{slug}/*, and /admin/update.
 */
class GameRegistry
{
    /** @var array<string, GameModuleInterface> */
    private array $modules = [];

    public function __construct(?GameDataService $sharedService = null)
    {
        $service = $sharedService ?? new GameDataService();
        $this->register(new Dota2Module($service));
        $this->register(new DarkCarnivalModule($service));
    }

    public function register(GameModuleInterface $module): void
    {
        $this->modules[$module->getSlug()] = $module;
    }

    /**
     * @return list<GameModuleInterface>
     */
    public function all(): array
    {
        return array_values($this->modules);
    }

    public function get(string $slug): ?GameModuleInterface
    {
        $normalized = strtolower(trim($slug));
        // Support underscore alias (dark_carnival -> dark-carnival) gracefully
        if ($normalized === 'dark_carnival') {
            $normalized = 'dark-carnival';
        }
        return $this->modules[$normalized] ?? null;
    }

    public function has(string $slug): bool
    {
        return $this->get($slug) !== null;
    }

    /**
     * Metadata cards for all registered games.
     *
     * @return list<array<string, mixed>>
     */
    public function listMeta(): array
    {
        return array_map(
            static fn (GameModuleInterface $m): array => $m->getMeta(),
            $this->all()
        );
    }

    /**
     * Allowed upload files grouped by game slug.
     *
     * @return array<string, array{name: string, slug: string, files: list<string>}>
     */
    public function getAllowedFilesByGame(): array
    {
        $out = [];
        foreach ($this->modules as $slug => $module) {
            $meta = $module->getMeta();
            $out[$slug] = [
                'name'  => (string) $meta['name'],
                'slug'  => $slug,
                'files' => $module->getAllowedDataFiles(),
            ];
        }
        return $out;
    }
}
