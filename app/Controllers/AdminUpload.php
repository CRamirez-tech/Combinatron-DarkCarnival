<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Games\GameRegistry;
use App\Libraries\GameDataService;
use CodeIgniter\HTTP\Files\UploadedFile;
use CodeIgniter\HTTP\ResponseInterface;
use Config\Combinatron as CombinatronConfig;
use ZipArchive;

/**
 * Password-protected admin endpoint for uploading updated extracted Dota 2 / Dark Carnival
 * game files (.txt, .vdata, or .zip containing them and optional .png/.svg icons)
 * and rebuilding the catalog cache automatically.
 */
class AdminUpload extends BaseController
{
    private const MAX_SINGLE_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per extracted file
    private const MAX_TOTAL_BYTES       = 80 * 1024 * 1024; // 80 MB total per request
    private const MAX_ZIP_ENTRIES       = 3000;

    /** @var list<string> */
    protected $helpers = ['url'];

    private GameDataService $gameData;
    private CombinatronConfig $cfg;

    public function __construct()
    {
        $this->gameData = new GameDataService();
        /** @var CombinatronConfig $cfg */
        $cfg = config('Combinatron');
        $this->cfg = $cfg;
    }

    /**
     * GET /admin/update
     * Renders the protected manual file upload interface.
     */
    public function index(): string
    {
        $registry = new GameRegistry($this->gameData);

        return view('admin/upload', [
            'isConfigured' => $this->cfg->resolveAdminPassword() !== '',
            'allowedFiles' => $this->gameData->getAllowedDataFiles(),
            'filesByGame'  => $registry->getAllowedFilesByGame(),
        ]);
    }

    /**
     * POST /api/admin/status
     * Returns current status of all expected files in /extraido (requires admin password).
     */
    public function status(): ResponseInterface
    {
        $authError = $this->verifyPassword();
        if ($authError !== null) {
            return $authError;
        }

        $catalog = $this->gameData->getCatalog();

        return $this->response->setJSON([
            'status'            => 'ok',
            'dataDirWritable'   => is_writable($this->gameData->getDataDir()),
            'imagesDirWritable' => is_writable($this->gameData->getImagesDir()),
            'generatedAt'       => $catalog['generatedAt'] ?? null,
            'summary'           => $catalog['summary'] ?? [],
            'files'             => $this->gameData->getSourceFilesStatus(),
        ]);
    }

    /**
     * POST /api/admin/upload
     * Accepts whitelisted .txt/.vdata files or .zip archives, updates /extraido
     * (and optionally game icons), clears cache, and rebuilds the catalog.
     */
    public function upload(): ResponseInterface
    {
        $authError = $this->verifyPassword();
        if ($authError !== null) {
            return $authError;
        }

        $dataDir = $this->gameData->getDataDir();
        if (! is_dir($dataDir) && ! @mkdir($dataDir, 0775, true)) {
            return $this->response->setStatusCode(500)->setJSON([
                'error' => 'No se pudo crear el directorio de datos (/extraido).',
            ]);
        }
        if (! is_writable($dataDir)) {
            return $this->response->setStatusCode(500)->setJSON([
                'error' => 'El directorio de datos (/extraido) no tiene permisos de escritura para el servidor web.',
            ]);
        }

        $uploadedFiles = $this->collectUploadedFiles();
        if ($uploadedFiles === []) {
            return $this->response->setStatusCode(400)->setJSON([
                'error' => 'No se recibió ningún archivo. Envía uno o más archivos en "files[]" o "file".',
            ]);
        }

        // Build case-insensitive whitelist: lowercase => canonical filename
        $allowedMap = [];
        foreach ($this->gameData->getAllowedDataFiles() as $fn) {
            $allowedMap[strtolower($fn)] = $fn;
        }
        // Also accept raw Dota 2 VPK filename `items.txt` as an alias for `items_base.txt`
        $allowedMap['items.txt'] = 'items_base.txt';

        $updatedDataFiles = [];
        $updatedIcons     = [];
        $ignored          = [];
        $errors           = [];
        $totalBytes       = 0;

        foreach ($uploadedFiles as $file) {
            if (! $file->isValid()) {
                $errors[] = sprintf(
                    '%s: error de subida (%s)',
                    $file->getClientName() ?: 'archivo',
                    $file->getErrorString()
                );
                continue;
            }

            $origName = (string) $file->getClientName();
            $baseName = basename(str_replace('\\', '/', $origName));
            $ext      = strtolower(pathinfo($baseName, PATHINFO_EXTENSION));
            $tmpPath  = $file->getTempName();

            if ($ext === 'zip') {
                $this->processZipArchive(
                    $tmpPath,
                    $allowedMap,
                    $dataDir,
                    $this->gameData->getImagesDir(),
                    $updatedDataFiles,
                    $updatedIcons,
                    $ignored,
                    $errors,
                    $totalBytes
                );
                continue;
            }

            $lowerBase = strtolower($baseName);
            if (! isset($allowedMap[$lowerBase])) {
                $ignored[] = $baseName;
                continue;
            }

            $size = (int) $file->getSize();
            if ($size <= 0 || $size > self::MAX_SINGLE_FILE_BYTES) {
                $errors[] = "{$baseName}: tamaño fuera de rango permitido (máx. 20 MB).";
                continue;
            }
            if ($totalBytes + $size > self::MAX_TOTAL_BYTES) {
                $errors[] = "{$baseName}: se superó el límite total de extracción (80 MB).";
                break;
            }

            $content = @file_get_contents($tmpPath);
            if ($content === false) {
                $errors[] = "{$baseName}: no se pudo leer el archivo temporal.";
                continue;
            }

            $canonical = $allowedMap[$lowerBase];
            $target    = $dataDir . DIRECTORY_SEPARATOR . $canonical;
            if (! $this->atomicWriteFile($target, $content)) {
                $errors[] = "{$canonical}: no se pudo escribir en /extraido.";
                continue;
            }

            $totalBytes += strlen($content);
            $updatedDataFiles[$canonical] = strlen($content);
        }

        if ($updatedDataFiles === [] && $updatedIcons === []) {
            return $this->response->setStatusCode(400)->setJSON([
                'error'            => $errors !== []
                    ? implode(' | ', $errors)
                    : 'Ninguno de los archivos subidos coincide con los archivos permitidos de Dark Carnival / Dota 2.',
                'ignoredCount'     => count($ignored),
                'ignored'          => array_slice($ignored, 0, 50),
                'allowedDataFiles' => array_values($allowedMap),
            ]);
        }

        // Rebuild catalog cache immediately
        $this->gameData->clearCache();
        $catalog = $this->gameData->getCatalog(true);

        $updatedList = [];
        foreach ($updatedDataFiles as $name => $bytes) {
            $updatedList[] = ['file' => $name, 'size' => $bytes];
        }

        return $this->response->setJSON([
            'status'            => 'ok',
            'updatedDataCount'  => count($updatedList),
            'updatedDataFiles'  => $updatedList,
            'updatedIconsCount' => count($updatedIcons),
            'updatedIcons'      => array_slice(array_keys($updatedIcons), 0, 50),
            'ignoredCount'      => count($ignored),
            'ignored'           => array_slice($ignored, 0, 50),
            'warnings'          => $errors,
            'generatedAt'       => $catalog['generatedAt'] ?? date('c'),
            'summary'           => $catalog['summary'] ?? [],
            'files'             => $this->gameData->getSourceFilesStatus(),
        ]);
    }

    /**
     * Verify admin password injected via .env (`combinatron.adminPassword` or `COMBINATRON_ADMIN_PASSWORD`).
     */
    private function verifyPassword(): ?ResponseInterface
    {
        $expected = $this->cfg->resolveAdminPassword();
        if (trim($expected) === '') {
            return $this->response->setStatusCode(503)->setJSON([
                'error' => 'Endpoint deshabilitado: configura combinatron.adminPassword (o COMBINATRON_ADMIN_PASSWORD) en el archivo .env del servidor.',
            ]);
        }

        $supplied = (string) ($this->request->getHeaderLine('X-Admin-Password') ?: '');

        if ($supplied === '') {
            $authHeader = (string) $this->request->getHeaderLine('Authorization');
            if (preg_match('/^Bearer\s+(.+)$/i', trim($authHeader), $m) === 1) {
                $supplied = $m[1];
            }
        }

        if ($supplied === '') {
            $postPass = $this->request->getPost('password');
            if (is_string($postPass)) {
                $supplied = $postPass;
            }
        }

        if ($supplied === '' || ! hash_equals($expected, $supplied)) {
            // Mild delay to discourage brute-force attempts
            usleep(300000);
            return $this->response->setStatusCode(401)->setJSON([
                'error' => 'Contraseña inválida.',
            ]);
        }

        return null;
    }

    /**
     * Flatten uploaded files from both `files[]` and `file` inputs.
     *
     * @return list<UploadedFile>
     */
    private function collectUploadedFiles(): array
    {
        $raw = $this->request->getFiles();
        $out = [];

        $walk = static function (mixed $node) use (&$walk, &$out): void {
            if ($node instanceof UploadedFile) {
                // Ignore empty slots when user doesn't pick a file
                if ($node->getError() !== UPLOAD_ERR_NO_FILE) {
                    $out[] = $node;
                }
                return;
            }
            if (is_array($node)) {
                foreach ($node as $child) {
                    $walk($child);
                }
            }
        };

        $walk($raw);

        return $out;
    }

    /**
     * Safely inspect and extract whitelisted game data files and PNG/SVG icons from a ZIP archive.
     *
     * @param array<string, string> $allowedMap
     * @param array<string, int>    $updatedDataFiles
     * @param array<string, int>    $updatedIcons
     * @param list<string>          $ignored
     * @param list<string>          $errors
     */
    private function processZipArchive(
        string $zipPath,
        array $allowedMap,
        string $dataDir,
        string $imagesDir,
        array &$updatedDataFiles,
        array &$updatedIcons,
        array &$ignored,
        array &$errors,
        int &$totalBytes
    ): void {
        if (! class_exists(ZipArchive::class)) {
            $errors[] = 'La extensión PHP zip (ZipArchive) no está disponible en el servidor.';
            return;
        }

        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) {
            $errors[] = 'No se pudo abrir el archivo ZIP (archivo corrupto o formato inválido).';
            return;
        }

        $numEntries = min($zip->numFiles, self::MAX_ZIP_ENTRIES);
        $unwritableDirs = [];

        for ($i = 0; $i < $numEntries; $i++) {
            $rawName = $zip->getNameIndex($i);
            if (! is_string($rawName) || $rawName === '' || str_ends_with($rawName, '/')) {
                continue;
            }

            $normPath = str_replace('\\', '/', $rawName);
            if (
                str_contains($normPath, "\0")
                || str_contains($normPath, '..')
                || str_starts_with($normPath, '__MACOSX/')
                || str_contains($normPath, '/__MACOSX/')
                || str_ends_with($normPath, '/.DS_Store')
                || $normPath === '.DS_Store'
            ) {
                continue;
            }

            $stat = $zip->statIndex($i);
            $uncompressedSize = is_array($stat) ? (int) ($stat['size'] ?? 0) : 0;

            $baseName  = basename($normPath);
            $lowerBase = strtolower($baseName);

            // 1. Check if this entry matches one of the 16 whitelisted game data files
            if (isset($allowedMap[$lowerBase])) {
                if ($uncompressedSize <= 0 || $uncompressedSize > self::MAX_SINGLE_FILE_BYTES) {
                    $errors[] = "{$baseName}: tamaño dentro del ZIP fuera de rango.";
                    continue;
                }
                if ($totalBytes + $uncompressedSize > self::MAX_TOTAL_BYTES) {
                    $errors[] = 'Se alcanzó el límite máximo de extracción (80 MB) procesando el ZIP.';
                    break;
                }

                $content = $zip->getFromIndex($i);
                if (! is_string($content)) {
                    $errors[] = "{$baseName}: error leyendo entrada del ZIP.";
                    continue;
                }

                $canonical = $allowedMap[$lowerBase];
                if (! $this->atomicWriteFile($dataDir . DIRECTORY_SEPARATOR . $canonical, $content)) {
                    $errors[] = "{$canonical}: no se pudo escribir en /extraido.";
                    continue;
                }

                $totalBytes += strlen($content);
                $updatedDataFiles[$canonical] = strlen($content);
                continue;
            }

            // 2. Check if this entry is a valid game icon (.png / .svg) under items/, heroes/, or spellicons/
            $iconRel = $this->extractSafeIconRelativePath($normPath);
            if ($iconRel !== null) {
                if ($uncompressedSize <= 0 || $uncompressedSize > 5 * 1024 * 1024) {
                    $ignored[] = $normPath;
                    continue;
                }
                if ($totalBytes + $uncompressedSize > self::MAX_TOTAL_BYTES) {
                    $errors[] = 'Se alcanzó el límite máximo de extracción (80 MB) procesando el ZIP.';
                    break;
                }

                $content = $zip->getFromIndex($i);
                if (! is_string($content) || ! $this->isSafeIconContent($iconRel, $content)) {
                    $ignored[] = $normPath;
                    continue;
                }

                $targetPath = $imagesDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $iconRel);
                $targetDir  = dirname($targetPath);
                if (! is_dir($targetDir) && ! @mkdir($targetDir, 0775, true)) {
                    if (! isset($unwritableDirs[$targetDir])) {
                        $unwritableDirs[$targetDir] = true;
                        $errors[] = "Sin permisos para crear el directorio de íconos (" . dirname($iconRel) . "). Ejecuta chmod/chown sobre public/assets/game/panorama/images.";
                    }
                    continue;
                }
                if (! is_writable($targetDir)) {
                    if (! isset($unwritableDirs[$targetDir])) {
                        $unwritableDirs[$targetDir] = true;
                        $errors[] = "Sin permisos de escritura en public/assets/game/panorama/images/" . dirname($iconRel) . " para el usuario del servidor web (www-data).";
                    }
                    continue;
                }
                if (! $this->atomicWriteFile($targetPath, $content)) {
                    $errors[] = "No se pudo escribir ícono {$iconRel}.";
                    continue;
                }

                $totalBytes += strlen($content);
                $updatedIcons[$iconRel] = strlen($content);
                continue;
            }

            $ignored[] = $baseName;
        }

        $zip->close();
    }

    /**
     * Extract a normalized relative icon path under items/, heroes/, or spellicons/ if valid.
     */
    private function extractSafeIconRelativePath(string $normPath): ?string
    {
        if (preg_match('#(?:^|/)(items|heroes|spellicons)/([a-zA-Z0-9_\-/]+\.(?:png|svg))$#i', $normPath, $m) !== 1) {
            return null;
        }

        $rel = strtolower($m[1]) . '/' . ltrim($m[2], '/');
        if (str_contains($rel, '..') || str_contains($rel, '//')) {
            return null;
        }

        return $rel;
    }

    /**
     * Validate PNG magic bytes or basic safe SVG structure (disallowing scripts/event handlers).
     */
    private function isSafeIconContent(string $relPath, string $content): bool
    {
        $ext = strtolower(pathinfo($relPath, PATHINFO_EXTENSION));
        if ($ext === 'png') {
            return str_starts_with($content, "\x89PNG\r\n\x1a\n");
        }
        if ($ext === 'svg') {
            $lower = strtolower($content);
            if (! str_contains($lower, '<svg')) {
                return false;
            }
            if (preg_match('/<script\b|javascript:|on[a-z]+\s*=/i', $content) === 1) {
                return false;
            }
            return true;
        }
        return false;
    }

    /**
     * Write file atomically via a temporary file in the target directory.
     */
    private function atomicWriteFile(string $targetPath, string $content): bool
    {
        $dir = dirname($targetPath);
        if (! is_dir($dir) || ! is_writable($dir)) {
            return false;
        }

        $tmp = @tempnam($dir, '.upload_');
        if ($tmp === false) {
            return @file_put_contents($targetPath, $content, LOCK_EX) !== false;
        }

        $written = @file_put_contents($tmp, $content, LOCK_EX);
        if ($written === false) {
            @unlink($tmp);
            return false;
        }

        @chmod($tmp, 0664);
        if (! @rename($tmp, $targetPath)) {
            @unlink($tmp);
            return @file_put_contents($targetPath, $content, LOCK_EX) !== false;
        }

        return true;
    }
}
