<?php

declare(strict_types=1);

namespace App\Libraries;

use RuntimeException;

/**
 * Pure-PHP parser for Valve KeyValues (VDF) files used by Dota 2 custom games.
 *
 * Supports:
 * - Quoted and unquoted keys/values
 * - Single-line (//) comments and #base directives
 * - Capturing descriptive comments directly preceding depth-1 entries into "__comment"
 * - Nested blocks and duplicate keys (promoted to indexed arrays)
 */
class VdfParser
{
    private string $text = '';
    private int $length = 0;
    private int $pos = 0;

    /** @var list<string> */
    private array $pendingComments = [];

    /**
     * Parse a VDF file from disk.
     *
     * @return array<string, mixed>
     */
    public function parseFile(string $filePath): array
    {
        if (! is_file($filePath) || ! is_readable($filePath)) {
            throw new RuntimeException("VDF file not found or not readable: {$filePath}");
        }

        $content = file_get_contents($filePath);
        if ($content === false) {
            throw new RuntimeException("Failed to read VDF file: {$filePath}");
        }

        // Strip UTF-8 BOM if present
        if (str_starts_with($content, "\xEF\xBB\xBF")) {
            $content = substr($content, 3);
        }

        return $this->parse($content);
    }

    /**
     * Parse raw VDF text into an associative array.
     *
     * @return array<string, mixed>
     */
    public function parse(string $content): array
    {
        $this->text = $content;
        $this->length = strlen($content);
        $this->pos = 0;
        $this->pendingComments = [];

        $root = [];

        while ($this->pos < $this->length) {
            $this->skipWhitespaceAndComments(false);
            if ($this->pos >= $this->length) {
                break;
            }

            $key = $this->readToken();
            if ($key === null) {
                break;
            }

            $this->skipWhitespaceAndComments(false);
            if ($this->pos < $this->length && $this->text[$this->pos] === '{') {
                $val = $this->readBlock(1);
            } else {
                $val = $this->readToken() ?? '';
            }

            $this->assignKeyValue($root, $key, $val);
        }

        return $root;
    }

    /**
     * Read a {...} block.
     *
     * @return array<string, mixed>
     */
    private function readBlock(int $depth): array
    {
        $obj = [];

        $this->skipWhitespaceAndComments(false);
        if ($this->pos < $this->length && $this->text[$this->pos] === '{') {
            $this->pos++;
        }

        while ($this->pos < $this->length) {
            $this->pendingComments = [];
            $this->skipWhitespaceAndComments($depth === 1);

            if ($this->pos >= $this->length) {
                break;
            }

            if ($this->text[$this->pos] === '}') {
                $this->pos++;
                break;
            }

            $entryComments = $this->pendingComments;
            $key = $this->readToken();
            if ($key === null) {
                break;
            }

            $this->skipWhitespaceAndComments(false);
            if ($this->pos < $this->length && $this->text[$this->pos] === '{') {
                $val = $this->readBlock($depth + 1);
                if ($depth === 1 && $entryComments !== []) {
                    $val['__comment'] = implode(' | ', $entryComments);
                }
            } else {
                $val = $this->readToken() ?? '';
            }

            $this->assignKeyValue($obj, $key, $val);
        }

        return $obj;
    }

    /**
     * Skip whitespace, // comments, and #directives (#base, etc.).
     */
    private function skipWhitespaceAndComments(bool $collectComments): void
    {
        while ($this->pos < $this->length) {
            $ch = $this->text[$this->pos];

            if ($ch === ' ' || $ch === "\t" || $ch === "\r" || $ch === "\n") {
                $this->pos++;
                continue;
            }

            // Single-line comment: //
            if ($ch === '/' && ($this->pos + 1) < $this->length && $this->text[$this->pos + 1] === '/') {
                $start = $this->pos + 2;
                $newlinePos = strpos($this->text, "\n", $start);
                if ($newlinePos === false) {
                    $line = substr($this->text, $start);
                    $this->pos = $this->length;
                } else {
                    $line = substr($this->text, $start, $newlinePos - $start);
                    $this->pos = $newlinePos + 1;
                }

                if ($collectComments) {
                    $trimmed = trim($line);
                    if ($trimmed !== '' && ! preg_match('/^[=\-\s*]+$/', $trimmed)) {
                        $this->pendingComments[] = $trimmed;
                    }
                }
                continue;
            }

            // Preprocessor directive (#base "...", etc.)
            if ($ch === '#') {
                $newlinePos = strpos($this->text, "\n", $this->pos);
                $this->pos = $newlinePos === false ? $this->length : ($newlinePos + 1);
                continue;
            }

            break;
        }
    }

    /**
     * Read a quoted string or unquoted token.
     */
    private function readToken(): ?string
    {
        $this->skipWhitespaceAndComments(false);
        if ($this->pos >= $this->length) {
            return null;
        }

        $ch = $this->text[$this->pos];

        if ($ch === '"') {
            $this->pos++;
            $result = '';
            while ($this->pos < $this->length) {
                $c = $this->text[$this->pos];
                if ($c === '\\' && ($this->pos + 1) < $this->length) {
                    $next = $this->text[$this->pos + 1];
                    $result .= match ($next) {
                        'n'  => "\n",
                        't'  => "\t",
                        'r'  => "\r",
                        '"'  => '"',
                        '\\' => '\\',
                        default => $next,
                    };
                    $this->pos += 2;
                    continue;
                }
                if ($c === '"') {
                    $this->pos++;
                    break;
                }
                $result .= $c;
                $this->pos++;
            }

            return $result;
        }

        if ($ch === '{' || $ch === '}') {
            return null;
        }

        $start = $this->pos;
        while ($this->pos < $this->length) {
            $c = $this->text[$this->pos];
            if ($c === ' ' || $c === "\t" || $c === "\r" || $c === "\n" || $c === '{' || $c === '}' || $c === '"') {
                break;
            }
            $this->pos++;
        }

        return substr($this->text, $start, $this->pos - $start);
    }

    /**
     * Assign a key-value pair to an associative array, turning duplicate keys into lists.
     *
     * @param array<string, mixed> $target
     */
    private function assignKeyValue(array &$target, string $key, mixed $value): void
    {
        if (array_key_exists($key, $target)) {
            if (! is_array($target[$key]) || ! array_is_list($target[$key])) {
                $target[$key] = [$target[$key]];
            }
            $target[$key][] = $value;
        } else {
            $target[$key] = $value;
        }
    }
}
