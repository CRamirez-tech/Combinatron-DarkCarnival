<?php

declare(strict_types=1);

namespace App\Libraries;

use RuntimeException;

/**
 * Pure-PHP parser for Source 2 KeyValues3 (KV3) text files (.vdata).
 */
class Kv3Parser
{
    private string $text = '';
    private int $length = 0;
    private int $pos = 0;

    /**
     * @return array<string, mixed>
     */
    public function parseFile(string $filePath): array
    {
        if (! is_file($filePath) || ! is_readable($filePath)) {
            throw new RuntimeException("KV3 file not found or not readable: {$filePath}");
        }

        $content = file_get_contents($filePath);
        if ($content === false) {
            throw new RuntimeException("Failed to read KV3 file: {$filePath}");
        }

        if (str_starts_with($content, "\xEF\xBB\xBF")) {
            $content = substr($content, 3);
        }

        $parsed = $this->parse($content);

        return is_array($parsed) ? $parsed : [];
    }

    public function parse(string $content): mixed
    {
        $this->text   = $content;
        $this->length = strlen($content);
        $this->pos    = 0;

        $this->skipWhitespace();

        return $this->readValue();
    }

    private function skipWhitespace(): void
    {
        while ($this->pos < $this->length) {
            $ch = $this->text[$this->pos];

            if ($ch === ' ' || $ch === "\t" || $ch === "\r" || $ch === "\n" || $ch === ',') {
                $this->pos++;
                continue;
            }

            // KV3 header: <!-- ... -->
            if ($ch === '<' && substr($this->text, $this->pos, 4) === '<!--') {
                $end = strpos($this->text, '-->', $this->pos + 4);
                $this->pos = $end === false ? $this->length : ($end + 3);
                continue;
            }

            // Single-line comment: //
            if ($ch === '/' && ($this->pos + 1) < $this->length && $this->text[$this->pos + 1] === '/') {
                $nl = strpos($this->text, "\n", $this->pos + 2);
                $this->pos = $nl === false ? $this->length : ($nl + 1);
                continue;
            }

            // Block comment: /* ... */
            if ($ch === '/' && ($this->pos + 1) < $this->length && $this->text[$this->pos + 1] === '*') {
                $end = strpos($this->text, '*/', $this->pos + 2);
                $this->pos = $end === false ? $this->length : ($end + 2);
                continue;
            }

            break;
        }
    }

    private function readValue(): mixed
    {
        $this->skipWhitespace();
        if ($this->pos >= $this->length) {
            return null;
        }

        $ch = $this->text[$this->pos];
        if ($ch === '{') {
            return $this->readObject();
        }
        if ($ch === '[') {
            return $this->readArray();
        }

        return $this->readScalar();
    }

    /**
     * @return array<string, mixed>
     */
    private function readObject(): array
    {
        $obj = [];
        $this->pos++; // skip '{'

        while ($this->pos < $this->length) {
            $this->skipWhitespace();
            if ($this->pos >= $this->length) {
                break;
            }
            if ($this->text[$this->pos] === '}') {
                $this->pos++;
                break;
            }

            $key = $this->readKey();
            if ($key === '') {
                $this->pos++;
                continue;
            }

            $this->skipWhitespace();
            if ($this->pos < $this->length && $this->text[$this->pos] === '=') {
                $this->pos++;
            }

            $obj[$key] = $this->readValue();
        }

        return $obj;
    }

    /**
     * @return list<mixed>
     */
    private function readArray(): array
    {
        $arr = [];
        $this->pos++; // skip '['

        while ($this->pos < $this->length) {
            $this->skipWhitespace();
            if ($this->pos >= $this->length) {
                break;
            }
            if ($this->text[$this->pos] === ']') {
                $this->pos++;
                break;
            }

            $arr[] = $this->readValue();
        }

        return $arr;
    }

    private function readKey(): string
    {
        $this->skipWhitespace();
        if ($this->pos >= $this->length) {
            return '';
        }
        if ($this->text[$this->pos] === '"') {
            return $this->readQuotedString();
        }

        $start = $this->pos;
        while ($this->pos < $this->length) {
            $c = $this->text[$this->pos];
            if ($c === ' ' || $c === "\t" || $c === "\r" || $c === "\n" || $c === '=' || $c === '{' || $c === '}' || $c === '[' || $c === ']') {
                break;
            }
            $this->pos++;
        }

        return substr($this->text, $start, $this->pos - $start);
    }

    private function readScalar(): mixed
    {
        $this->skipWhitespace();
        if ($this->pos >= $this->length) {
            return null;
        }

        // Handle KV3 typed prefixes like resource:"..." or subclass:"..."
        if ($this->text[$this->pos] === '"') {
            return $this->readQuotedString();
        }

        $start = $this->pos;
        while ($this->pos < $this->length) {
            $c = $this->text[$this->pos];
            if ($c === ' ' || $c === "\t" || $c === "\r" || $c === "\n" || $c === ',' || $c === '}' || $c === ']') {
                break;
            }
            if ($c === '"') {
                // Prefix like resource:"..."
                $prefix = substr($this->text, $start, $this->pos - $start);
                return $prefix . $this->readQuotedString();
            }
            $this->pos++;
        }

        $token = substr($this->text, $start, $this->pos - $start);
        if ($token === 'true') {
            return true;
        }
        if ($token === 'false') {
            return false;
        }
        if ($token === 'null') {
            return null;
        }
        if (is_numeric($token)) {
            return str_contains($token, '.') ? (float) $token : (int) $token;
        }

        return $token;
    }

    private function readQuotedString(): string
    {
        $this->pos++; // skip opening '"'
        $out = '';

        while ($this->pos < $this->length) {
            $c = $this->text[$this->pos];
            if ($c === '\\' && ($this->pos + 1) < $this->length) {
                $next = $this->text[$this->pos + 1];
                $out .= match ($next) {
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
            $out .= $c;
            $this->pos++;
        }

        return $out;
    }
}
