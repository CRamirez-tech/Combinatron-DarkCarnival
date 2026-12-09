<?php

/**
 * The goal of this file is to allow developers a location
 * where they can overwrite core procedural functions and
 * replace them with their own. This file is loaded during
 * the bootstrap process and is called during the framework's
 * execution.
 *
 * This can be looked at as a `master helper` file that is
 * loaded early on, and may also contain additional functions
 * that you'd like to use throughout your entire application
 *
 * @see: https://codeigniter.com/user_guide/extending/common.html
 */

if (! function_exists('asset_v')) {
    /**
     * Build a cache-busted public asset URL using the file's modification timestamp (?v=<mtime>)
     * so Cloudflare and browser caches always load the latest CSS/JS after deployment.
     */
    function asset_v(string $relativePath): string
    {
        $clean = ltrim($relativePath, '/');
        $fullPath = FCPATH . str_replace('/', DIRECTORY_SEPARATOR, $clean);
        $url = base_url($clean);

        if (is_file($fullPath)) {
            $mtime = filemtime($fullPath);
            if ($mtime !== false) {
                return $url . '?v=' . $mtime;
            }
        }

        return $url;
    }
}
