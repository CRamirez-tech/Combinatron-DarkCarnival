<?php

declare(strict_types=1);

namespace App\Controllers\Games;

use App\Controllers\BaseController;
use App\Games\GameModuleInterface;
use App\Games\GameRegistry;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Shared base controller for individual game controllers under App\Controllers\Games\{Game}\.
 * Provides standard catalog, item detail, and cache refresh actions plus view context wiring.
 */
abstract class BaseGameController extends BaseController
{
    /** @var list<string> */
    protected $helpers = ['url'];

    protected GameRegistry $registry;
    protected GameModuleInterface $module;

    public function __construct()
    {
        $this->registry = new GameRegistry();
        $this->module   = $this->resolveModule();
    }

    abstract protected function resolveModule(): GameModuleInterface;

    /**
     * Render a game's dedicated view with standard shared metadata.
     *
     * @param array<string, mixed> $extra
     */
    protected function renderGameView(string $viewName, array $extra = []): string
    {
        $meta = $this->module->getMeta();

        return view($viewName, array_merge([
            'gameMeta'    => $meta,
            'allGames'    => $this->registry->listMeta(),
            'summary'     => $meta['summary'] ?? [],
            'generatedAt' => $meta['generatedAt'] ?? null,
        ], $extra));
    }

    /**
     * GET /api/games/{slug}/catalog
     */
    public function catalog(): ResponseInterface
    {
        $force = $this->request->getGet('refresh') === '1';

        return $this->response->setJSON($this->module->getCatalog($force));
    }

    /**
     * GET /api/games/{slug}/item/{itemId}
     */
    public function item(string $itemId): ResponseInterface
    {
        $detail = $this->module->getItemDetail($itemId);
        if ($detail === null) {
            return $this->response->setStatusCode(404)->setJSON([
                'error' => "Item not found in {$this->module->getSlug()}: {$itemId}",
            ]);
        }

        return $this->response->setJSON($detail);
    }

    /**
     * POST/GET /api/games/{slug}/refresh
     */
    public function refresh(): ResponseInterface
    {
        $this->module->clearCache();
        $catalog = $this->module->getCatalog(true);

        return $this->response->setJSON([
            'status'      => 'ok',
            'game'        => $this->module->getSlug(),
            'generatedAt' => $catalog['generatedAt'] ?? date('c'),
            'summary'     => $catalog['summary'] ?? [],
        ]);
    }

    /**
     * Parse comma-separated component IDs from `?components=`.
     *
     * @return list<string>
     */
    protected function parseComponentsQuery(): array
    {
        $raw = (string) ($this->request->getGet('components') ?? '');

        return array_values(array_filter(
            array_map('trim', explode(',', $raw)),
            static fn (string $c): bool => $c !== ''
        ));
    }
}
