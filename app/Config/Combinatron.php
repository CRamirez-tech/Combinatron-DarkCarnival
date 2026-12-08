<?php

declare(strict_types=1);

namespace Config;

use CodeIgniter\Config\BaseConfig;

/**
 * Combinatron configuration.
 *
 * Every public property can be overridden directly from `.env` using
 * the `combinatron.` prefix (e.g. `combinatron.dataDir = 'extraido'`).
 */
class Combinatron extends BaseConfig
{
    /**
     * Directory containing extracted game files (VDF / KV3 / localization).
     * Relative paths are resolved from ROOTPATH.
     */
    public string $dataDir = 'extraido';

    /**
     * Compiled catalog cache file path.
     * Relative filenames are placed inside WRITEPATH . 'cache/'.
     */
    public string $cacheFile = 'combinatron_catalog.json';

    /**
     * Directory on disk containing extracted game icons (PNG / SVG).
     * Relative paths are resolved from ROOTPATH.
     */
    public string $imagesDir = 'public/assets/game/panorama/images';

    /**
     * Public URL prefix matching $imagesDir (relative to base_url()).
     */
    public string $imagesPublicPath = 'assets/game/panorama/images';

    /**
     * Enable or disable JSON catalog caching in writable/cache/.
     */
    public bool $enableCache = true;
}
