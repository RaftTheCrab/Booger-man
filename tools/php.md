# PHP

**Pick when:** php, `.php`, composer, `composer.json`, laravel, artisan, symfony, wordpress, phpunit, pest, "php api", blade.

## Check tools
`php -v` (8.1+ for enums / readonly / first-class callables) · `composer --version` · `php -m` (loaded extensions: pdo_pgsql, pdo_mysql, mbstring, intl...)

## Shape
- Existing project: follow `composer.json` (`autoload` PSR-4), framework conventions (Laravel / Symfony / WordPress). Never add a second autoloader or framework.
- Plain PHP script: `declare(strict_types=1);` at the top of every file, `require __DIR__ . '/vendor/autoload.php';` when using packages.
- Laravel: keep logic in controllers/form requests/services, not in Blade templates; validation through FormRequest / `$request->validate()`; queries through Eloquent or the query builder.
- Add a dependency: `composer require vendor/pkg` (ask first), then `composer update --lock` only if needed. Commit `composer.lock` for apps.

## Commands
Run: `php script.php` · `php -S 127.0.0.1:8000 -t public` (dev server) · `php artisan serve` · `php artisan route:list`
Syntax: `php -l file.php`
Deps: `composer install` · `composer validate --strict` · `composer dump-autoload`
Lint/format: `vendor/bin/pint --test` (Laravel) · `vendor/bin/php-cs-fixer fix --dry-run` · static analysis: `vendor/bin/phpstan analyse`
Tests: `vendor/bin/phpunit` · `vendor/bin/pest` · `php artisan test` · one test: `php artisan test --filter=UserTest`
Debug: `xdebug_info()` / step debug with Xdebug, or `var_dump` + `error_log()` while iterating.

## Rules that prevent bugs
- `===` / `!==` everywhere; `==` does loose numeric juggling (`"1e3" == "1000"`, `0 == "foo"` used to be true pre-8).
- Database: PDO with prepared statements (`$stmt->prepare('select ... where id = ?'); $stmt->execute([$id]);`). Never interpolate user input into SQL. For MySQL set `PDO::ATTR_EMULATE_PREPARES => false`.
- Output escaping (XSS): `htmlspecialchars($s, ENT_QUOTES, 'UTF-8')` or the framework's `{{ $x }}` / Blade. WordPress: `esc_html()`, `esc_attr()`, `esc_url()`, `wp_nonce_field()` and `$wpdb->prepare()`.
- Passwords: `password_hash($pw, PASSWORD_DEFAULT)` + `password_verify()`; never md5/sha1 for passwords.
- `declare(strict_types=1);` + typed properties, parameter types and return types. PHP 8.1+: enums, `readonly`, constructor promotion; PHP 8.0+: `match`, nullsafe `?->`, named args, `str_contains` / `str_starts_with` / `str_ends_with`.
- Money: never `float`. Use integer cents or a decimal library (`brick/money`); `number_format` only for display.
- Arrays: use `array_key_exists` when `null` values are valid; `isset` returns false for null. `in_array($x, $arr, true)` strict.
- Dates: `DateTimeImmutable` + explicit timezone (`new DateTimeZone('UTC')`), never `date()` string math.
- Exceptions: catch specific classes; never `@` error suppression in new code; never empty `catch`.
- Sessions/auth: regenerate session id on login (`session_regenerate_id(true)`); cookies `httponly`, `secure`, `samesite=Lax/Strict`.
- File uploads: validate `is_uploaded_file`, never use the client filename as path; store outside the web root with a generated name.
- Config/secrets from env (`getenv()` / framework config), never committed `.env`.

## Patterns
```php
<?php
declare(strict_types=1);

function readJson(string $path): array
{
    $raw = file_get_contents($path);
    if ($raw === false) {
        throw new RuntimeException("cannot read $path");
    }
    try {
        $data = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        throw new RuntimeException("bad json in $path", 0, $e);
    }
    if (!is_array($data)) {
        throw new RuntimeException("$path must contain an object");
    }
    return $data;
}
```
```php
$stmt = $pdo->prepare('select id, email from users where email = ? limit 1');
$stmt->execute([$email]);
$user = $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
```
```php
enum Status: string {
    case Ok = 'ok';
    case Failed = 'failed';
}

$label = match ($status) {
    Status::Ok => 'ok',
    Status::Failed => 'failed',
};
```

## Gotchas
- `"0"` is falsy in PHP; `empty("0") === true`. Use `=== ''` / `=== null` / `=== '0'` checks.
- String indices and `substr` count bytes unless `mb_*` is used; use `mb_strlen`, `mb_substr`, `mb_strtolower` for UTF-8 text.
- `header()` after any output fails ("headers already sent"); output buffering or no stray whitespace / BOM before `<?php`.
- `include` of a relative path depends on cwd; use `__DIR__`.
- `array_map` preserves string keys, `array_filter` preserves keys (use `array_values` before JSON encode if a list is expected).
- `float` precision: `json_encode(0.1 + 0.2)` surprises; cast with care.
- Laravel: N+1 queries -> `with()` eager loading; check with `DB::listen` or Laravel Debugbar; `->get()` vs `->first()`.
- WordPress: never edit core; use hooks/filters and a child theme; sanitize on input, escape on output.
- `composer install` vs `update`: `install` respects the lockfile, `update` changes it.

## Tests
- PHPUnit / Pest (whatever is in `composer.json`) -> use it. Laravel: feature tests hitting the routes with `$this->getJson(...)`.
- Plain PHP with no framework: a small test script with `assert()` or `vendor/bin/phpunit` after asking to add it.

## Done means
- `php -l` clean on changed files (and `composer validate --strict`)
- test command passes; PHPStan clean if configured
- endpoint or script hit for real (curl / CLI) and output matches; report commands + results
