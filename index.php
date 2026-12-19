<?php

declare(strict_types=1);

// -------------------- router.php ---------------
if (PHP_SAPI === 'cli-server') {
    $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    if (preg_match('#^/(data|uploads)(/|$)#', $path)) {
        http_response_code(403);
        echo 'Forbidden';
        return true;
    }

    $file = __DIR__ . $path;
    if ($path !== '/' && is_file($file) && realpath($file) !== realpath(__FILE__)) {
        return false;
    }
}

// -------------------- bootstrap.php ---------------
define('ROOT', str_replace('\\', '/', __DIR__));
define('DATA_DIR', ROOT . '/data');
define('UPLOAD_DIR', ROOT . '/uploads');

if (!is_dir(DATA_DIR)) {
    mkdir(DATA_DIR, 0755, true);
}
if (!is_dir(UPLOAD_DIR)) {
    mkdir(UPLOAD_DIR, 0755, true);
}

session_name('PIZARRA_SID');
session_start();
header('Referrer-Policy: strict-origin-when-cross-origin');

db_init();
auth_ensure_csrf();

// -------------------- http.php ---------------
function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function url(string $route, array $params = []): string
{
    $query = array_merge(['r' => $route], $params);
    return 'index.php?' . http_build_query($query);
}

function redirect(string $route, array $params = []): void
{
    header('Location: ' . url($route, $params));
    exit;
}

function json_input(): array
{
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') {
        return $_POST;
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : $_POST;
}

function json_ok(array $data = []): void
{
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => true] + $data, JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $message, int $status = 400): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

function csrf_valid(): bool
{
    $token = $_SERVER['HTTP_X_CSRF'] ?? ($_POST['csrf'] ?? '');
    return hash_equals($_SESSION['csrf'] ?? '', (string) $token);
}

function require_csrf(): void
{
    if (!csrf_valid()) {
        json_error('Token CSRF no válido', 403);
    }
}

// -------------------- Html.php ---------------
class Html
{
    private const VOID_TAGS = [
        'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
        'link', 'meta', 'source', 'track', 'wbr',
    ];

    private const BOOL_ATTRS = [
        'required', 'hidden', 'autofocus', 'multiple', 'checked',
        'disabled', 'readonly', 'selected', 'async', 'defer',
    ];

    public static function attrs(array $attrs): string
    {
        $parts = [];
        foreach ($attrs as $key => $value) {
            if ($value === false || $value === null) {
                continue;
            }
            $name = strtolower((string) $key);
            if (!preg_match('/^[a-z_:][a-z0-9_:.\\-]*$/', $name)) {
                continue;
            }
            if ($value === true || (in_array($name, self::BOOL_ATTRS, true) && $value === '')) {
                $parts[] = $name;
                continue;
            }
            $parts[] = $name . '="' . e((string) $value) . '"';
        }
        return $parts === [] ? '' : ' ' . implode(' ', $parts);
    }

    public static function tag(string $name, string $content = '', array $attrs = []): string
    {
        $name = strtolower($name);
        if (!preg_match('/^[a-z][a-z0-9-]*$/', $name)) {
            return '';
        }
        $open = '<' . $name . self::attrs($attrs) . '>';
        if (in_array($name, self::VOID_TAGS, true)) {
            return $open;
        }
        return $open . $content . '</' . $name . '>';
    }

    public static function text(string $name, string $text, array $attrs = []): string
    {
        return self::tag($name, e($text), $attrs);
    }

    public static function docType(): string
    {
        return '<!DOCTYPE html>';
    }

    public static function endDocType(): string
    {
        return '</html>';
    }

    public static function html(string $content, array $attrs = ['lang' => 'es', 'data-theme' => 'light']): string
    {
        return self::tag('html', $content, $attrs);
    }

    public static function head(string $title, array $css = []): string
    {
        $inner = self::tag('meta', '', ['charset' => 'UTF-8']);
        $inner .= self::tag('meta', '', ['name' => 'viewport', 'content' => 'width=device-width, initial-scale=1.0']);
        $inner .= self::tag('meta', '', ['name' => 'referrer', 'content' => 'strict-origin-when-cross-origin']);
        $inner .= self::text('title', $title);
        foreach ($css as $src) {
            $inner .= self::assets('css', (string) $src);
        }
        return self::tag('head', $inner);
    }

    public static function body(string $content, array $attrs = []): string
    {
        return self::tag('body', $content, $attrs);
    }

    public static function assets(string $type, string $src): string
    {
        if ($type === 'js') {
            $href = self::assetPath('js', $src);
            return self::tag('script', '', ['src' => $href]);
        }
        if ($type === 'module') {
            $href = self::assetPath('js', $src);
            return self::tag('script', '', ['type' => 'module', 'src' => $href]);
        }
        return self::tag('link', '', ['rel' => 'stylesheet', 'href' => self::assetPath('css', $type === 'css' ? $src : $type)]);
    }

    public static function document(string $title, array $css, string $body, array $bodyAttrs = []): string
    {
        return self::docType() . self::html(self::head($title, $css) . self::body($body, $bodyAttrs));
    }

    public static function label(string $text, string $inner = '', array $attrs = []): string
    {
        return self::tag('label', e($text) . $inner, $attrs);
    }

    public static function input(array $attrs): string
    {
        return self::tag('input', '', $attrs);
    }

    public static function __callStatic(string $name, array $args): string
    {
        $tag = strtolower($name);
        if (isset($args[0]) && is_array($args[0]) && !array_key_exists(1, $args)) {
            return self::tag($tag, '', $args[0]);
        }
        $content = (string) ($args[0] ?? '');
        $attrs = is_array($args[1] ?? null) ? $args[1] : [];
        return self::tag($tag, $content, $attrs);
    }

    private static function assetPath(string $kind, string $src): string
    {
        if (str_starts_with($src, 'assets/')) {
            return $src;
        }
        $ext = $kind === 'css' ? '.css' : '.js';
        if (!str_ends_with($src, $ext)) {
            $src .= $ext;
        }
        return 'assets/' . $kind . '/' . $src;
    }
}

// -------------------- db.php ---------------
function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $path = DATA_DIR . '/app.sqlite';
    $pdo = new PDO('sqlite:' . $path, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec('PRAGMA journal_mode = WAL');
    return $pdo;
}

function db_init(): void
{
    $pdo = db();
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT \'user\',
            active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        )'
    );
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS boards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            share_token TEXT UNIQUE,
            shared_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )'
    );

    db_add_column_if_missing('boards', 'settings', 'TEXT');

    $count = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($count === 0) {
        $now = gmdate('c');
        $stmt = $pdo->prepare(
            'INSERT INTO users (username, password, role, active, created_at)
             VALUES (:username, :password, :role, 1, :created_at)'
        );
        $stmt->execute([
            ':username' => 'admin',
            ':password' => password_hash('admin123', PASSWORD_DEFAULT),
            ':role' => 'admin',
            ':created_at' => $now,
        ]);
        $adminId = (int) $pdo->lastInsertId();
        user_ensure_upload_dir($adminId);
        board_create_for_user($adminId, 'Mi pizarra');
    }
}

function db_add_column_if_missing(string $table, string $column, string $definition): void
{
    $pdo = db();
    $safeTable = preg_replace('/[^a-z0-9_]/i', '', $table) ?: '';
    $safeColumn = preg_replace('/[^a-z0-9_]/i', '', $column) ?: '';
    if ($safeTable === '' || $safeColumn === '') {
        return;
    }
    foreach ($pdo->query("PRAGMA table_info({$safeTable})") as $col) {
        if (($col['name'] ?? '') === $safeColumn) {
            return;
        }
    }
    $pdo->exec("ALTER TABLE {$safeTable} ADD COLUMN {$safeColumn} {$definition}");
}

function default_board_settings(): array
{
    return [
        'background' => [
            'type' => 'dots',
            'color' => '',
            'image' => '',
            'opacity' => 1.0,
        ],
        'customCss' => '',
    ];
}

function sanitize_css_color(string $color): string
{
    $color = trim($color);
    if ($color === '') {
        return '';
    }
    if (preg_match('/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i', $color)) {
        return $color;
    }
    if (preg_match('/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i', $color)) {
        return $color;
    }
    return '';
}

function sanitize_bg_image(string $image): string
{
    $image = trim($image);
    if ($image === '') {
        return '';
    }
    if (preg_match('#^https?://#i', $image)) {
        if (preg_match('/javascript:/i', $image)) {
            return '';
        }
        return substr($image, 0, 2000);
    }
    return sanitize_rel_path($image);
}

function sanitize_custom_css(string $css): string
{
    $css = substr($css, 0, 20000);
    $css = preg_replace('/<\/style/i', '', $css) ?? '';
    $css = str_replace(['<', '>'], '', $css);
    $css = preg_replace('/@import\b[^;]*;?/i', '', $css) ?? '';
    $css = preg_replace('/expression\s*\(/i', '', $css) ?? '';
    $css = preg_replace('/javascript\s*:/i', '', $css) ?? '';
    $css = preg_replace('/-moz-binding/i', '', $css) ?? '';
    $css = preg_replace('/behavior\s*:/i', '', $css) ?? '';
    return trim($css);
}

function sanitize_board_settings(mixed $raw): array
{
    $base = default_board_settings();
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        $raw = is_array($decoded) ? $decoded : [];
    }
    if (!is_array($raw)) {
        return $base;
    }

    $bg = is_array($raw['background'] ?? null) ? $raw['background'] : [];
    $type = (string) ($bg['type'] ?? 'dots');
    $allowed = ['dots', 'grid', 'lines', 'color', 'image'];
    if (!in_array($type, $allowed, true)) {
        $type = 'dots';
    }
    $opacity = (float) ($bg['opacity'] ?? 1);
    $base['background']['type'] = $type;
    $base['background']['color'] = sanitize_css_color((string) ($bg['color'] ?? ''));
    $base['background']['image'] = sanitize_bg_image((string) ($bg['image'] ?? ''));
    $base['background']['opacity'] = max(0.0, min(1.0, $opacity));
    $base['customCss'] = sanitize_custom_css((string) ($raw['customCss'] ?? ''));
    return $base;
}

function empty_board_content(): string
{
    return json_encode(['cards' => [], 'arrows' => []], JSON_UNESCAPED_UNICODE);
}

function board_create_for_user(int $userId, string $title): array
{
    $now = gmdate('c');
    $stmt = db()->prepare(
        'INSERT INTO boards (user_id, title, content, created_at, updated_at)
         VALUES (:user_id, :title, :content, :created_at, :updated_at)'
    );
    $stmt->execute([
        ':user_id' => $userId,
        ':title' => $title,
        ':content' => empty_board_content(),
        ':created_at' => $now,
        ':updated_at' => $now,
    ]);
    return board_by_id((int) db()->lastInsertId());
}

function board_by_id(int $id): array
{
    $stmt = db()->prepare('SELECT * FROM boards WHERE id = :id');
    $stmt->execute([':id' => $id]);
    $row = $stmt->fetch();
    if (!$row) {
        throw new RuntimeException('Tablero no encontrado');
    }
    return board_normalize($row);
}

function board_normalize(array $row): array
{
    $content = json_decode((string) ($row['content'] ?? ''), true);
    if (!is_array($content)) {
        $content = ['cards' => [], 'arrows' => []];
    }
    $row['content'] = $content;
    $row['id'] = (int) ($row['id'] ?? 0);
    $row['user_id'] = (int) ($row['user_id'] ?? 0);
    $row['title'] = (string) ($row['title'] ?? 'Pizarra');
    $row['share_token'] = $row['share_token'] ?? null;
    $row['shared_at'] = $row['shared_at'] ?? null;
    $row['created_at'] = (string) ($row['created_at'] ?? '');
    $row['updated_at'] = (string) ($row['updated_at'] ?? '');
    $row['settings'] = sanitize_board_settings($row['settings'] ?? null);
    return $row;
}

function user_ensure_upload_dir(int $userId): void
{
    $dir = UPLOAD_DIR . '/' . $userId;
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
}

// -------------------- auth.php ---------------
function auth_ensure_csrf(): void
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
    }
}

function current_user(): ?array
{
    $id = $_SESSION['user_id'] ?? null;
    if (!$id) {
        return null;
    }
    $stmt = db()->prepare('SELECT id, username, role, active FROM users WHERE id = :id');
    $stmt->execute([':id' => $id]);
    $user = $stmt->fetch();
    if (!$user || !(int) $user['active']) {
        auth_logout();
        return null;
    }
    $user['id'] = (int) $user['id'];
    return $user;
}

function require_user(): array
{
    $user = current_user();
    if (!$user) {
        if (is_api_request()) {
            json_error('No autenticado', 401);
        }
        redirect('login');
    }
    return $user;
}

function require_admin(): array
{
    $user = require_user();
    if ($user['role'] !== 'admin') {
        if (is_api_request()) {
            json_error('Solo administradores', 403);
        }
        redirect('app');
    }
    return $user;
}

function is_api_request(): bool
{
    return (($_GET['r'] ?? '') === 'api') || (strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false);
}

function auth_login(string $username, string $password): bool
{
    $stmt = db()->prepare('SELECT * FROM users WHERE username = :username');
    $stmt->execute([':username' => $username]);
    $user = $stmt->fetch();
    if (!$user || !(int) $user['active'] || !password_verify($password, $user['password'])) {
        return false;
    }
    session_regenerate_id(true);
    auth_ensure_csrf();
    $_SESSION['user_id'] = (int) $user['id'];
    user_ensure_upload_dir((int) $user['id']);
    return true;
}

function auth_logout(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
}

// -------------------- files.php ---------------
function user_root(int $userId): string
{
    user_ensure_upload_dir($userId);
    return UPLOAD_DIR . '/' . $userId;
}

function sanitize_rel_path(string $path): string
{
    $parts = [];
    foreach (explode('/', str_replace('\\', '/', $path)) as $segment) {
        $segment = trim($segment);
        if ($segment === '' || $segment === '.' || $segment === '..') {
            continue;
        }
        $segment = preg_replace('/[^A-Za-z0-9._\-\x{00C0}-\x{024F} ]/u', '_', $segment) ?: '';
        if ($segment === '' || $segment === '.keep') {
            continue;
        }
        $parts[] = $segment;
    }
    return implode('/', $parts);
}

function resolve_user_path(int $userId, string $relative): string
{
    $root = realpath(user_root($userId));
    if ($root === false) {
        throw new RuntimeException('Carpeta de usuario no disponible');
    }
    $rel = sanitize_rel_path($relative);
    $full = $rel === '' ? $root : $root . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
    if (!file_exists($full)) {
        return $full;
    }
    $real = realpath($full);
    if ($real === false || strpos($real, $root) !== 0) {
        throw new RuntimeException('Ruta no permitida');
    }
    return $real;
}

function list_user_folder(int $userId, string $relative): array
{
    $dir = resolve_user_path($userId, $relative);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    $items = [];
    foreach (scandir($dir) ?: [] as $name) {
        if ($name === '.' || $name === '..' || $name === '.keep') {
            continue;
        }
        $full = $dir . DIRECTORY_SEPARATOR . $name;
        $rel = ltrim(sanitize_rel_path($relative) . '/' . $name, '/');
        $isDir = is_dir($full);
        $items[] = [
            'name' => $name,
            'type' => $isDir ? 'folder' : (mime_content_type($full) ?: 'application/octet-stream'),
            'size' => $isDir ? 0 : (int) filesize($full),
            'path' => $rel,
            'updatedAt' => date('c', (int) filemtime($full)),
        ];
    }
    usort($items, static function (array $a, array $b): int {
        if ($a['type'] === 'folder' && $b['type'] !== 'folder') {
            return -1;
        }
        if ($a['type'] !== 'folder' && $b['type'] === 'folder') {
            return 1;
        }
        return strcasecmp($a['name'], $b['name']);
    });
    return [
        'files' => $items,
        'currentPath' => sanitize_rel_path($relative),
    ];
}

function guess_mime(string $name): string
{
    $lower = strtolower($name);
    if (preg_match('/\.(png|jpe?g|gif|webp|bmp|svg)$/', $lower)) {
        return 'image/' . (($lower === 'jpg' || str_ends_with($lower, '.jpg') || str_ends_with($lower, '.jpeg')) ? 'jpeg' : ltrim(strrchr($lower, '.') ?: '', '.'));
    }
    if (substr($lower, -4) === '.pdf') {
        return 'application/pdf';
    }
    if (substr($lower, -5) === '.json') {
        return 'application/json';
    }
    if (preg_match('/\.html?$/', $lower)) {
        return 'text/html; charset=utf-8';
    }
    if (preg_match('/\.(txt|md|css|js|csv|log)$/', $lower)) {
        return 'text/plain; charset=utf-8';
    }
    return 'application/octet-stream';
}

// -------------------- api.php ---------------
function handle_api(): void
{
    $action = (string) ($_GET['action'] ?? json_input()['action'] ?? '');
    $public = ['login', 'boards.shared'];
    if (!in_array($action, $public, true)) {
        require_csrf();
        $user = require_user();
    } else {
        $user = current_user();
        if ($action === 'login') {
            require_csrf();
        }
    }

    switch ($action) {
        case 'login':
            api_login();
            break;
        case 'logout':
            auth_logout();
            json_ok();
            break;
        case 'me':
            json_ok(['user' => $user]);
            break;
        case 'boards.list':
            api_boards_list((int) $user['id']);
            break;
        case 'boards.create':
            api_boards_create((int) $user['id']);
            break;
        case 'boards.save':
            api_boards_save((int) $user['id']);
            break;
        case 'boards.rename':
            api_boards_rename((int) $user['id']);
            break;
        case 'boards.delete':
            api_boards_delete((int) $user['id']);
            break;
        case 'boards.share':
            api_boards_share((int) $user['id'], true);
            break;
        case 'boards.unshare':
            api_boards_share((int) $user['id'], false);
            break;
        case 'boards.shared':
            api_boards_shared();
            break;
        case 'boards.settings':
            api_boards_settings((int) $user['id']);
            break;
        case 'files.list':
            api_files_list((int) $user['id']);
            break;
        case 'files.upload':
            api_files_upload((int) $user['id']);
            break;
        case 'files.mkdir':
            api_files_mkdir((int) $user['id']);
            break;
        case 'files.create':
            api_files_create((int) $user['id']);
            break;
        case 'files.rename':
            api_files_rename((int) $user['id']);
            break;
        case 'files.delete':
            api_files_delete((int) $user['id']);
            break;
        case 'users.list':
            api_users_list();
            break;
        case 'users.create':
            api_users_create();
            break;
        case 'users.update':
            api_users_update();
            break;
        case 'users.delete':
            api_users_delete();
            break;
        default:
            json_error('Acción no válida', 404);
    }
}

function api_login(): void
{
    $data = json_input();
    $username = trim((string) ($data['username'] ?? $data['user'] ?? ''));
    $password = (string) ($data['password'] ?? $data['pass'] ?? '');
    if ($username === '' || $password === '') {
        json_error('Usuario y contraseña obligatorios');
    }
    if (!auth_login($username, $password)) {
        json_error('Credenciales no válidas', 401);
    }
    json_ok(['user' => current_user()]);
}

function owned_board(int $userId, int $boardId): array
{
    $stmt = db()->prepare('SELECT * FROM boards WHERE id = :id AND user_id = :user_id');
    $stmt->execute([':id' => $boardId, ':user_id' => $userId]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error('Tablero no encontrado', 404);
    }
    return board_normalize($row);
}

function api_boards_list(int $userId): void
{
    $stmt = db()->prepare('SELECT * FROM boards WHERE user_id = :user_id ORDER BY updated_at DESC');
    $stmt->execute([':user_id' => $userId]);
    $boards = array_map('board_normalize', $stmt->fetchAll());
    if (!$boards) {
        $boards = [board_create_for_user($userId, 'Mi pizarra')];
    }
    json_ok(['boards' => $boards]);
}

function api_boards_create(int $userId): void
{
    $title = trim((string) (json_input()['title'] ?? 'Nueva pizarra')) ?: 'Nueva pizarra';
    json_ok(['board' => board_create_for_user($userId, $title)]);
}

function api_boards_save(int $userId): void
{
    $data = json_input();
    $board = owned_board($userId, (int) ($data['id'] ?? 0));
    $content = $data['content'] ?? null;
    if (!is_array($content)) {
        json_error('Contenido no válido');
    }
    $stmt = db()->prepare('UPDATE boards SET content = :content, updated_at = :updated_at WHERE id = :id');
    $stmt->execute([
        ':content' => json_encode($content, JSON_UNESCAPED_UNICODE),
        ':updated_at' => gmdate('c'),
        ':id' => $board['id'],
    ]);
    json_ok(['board' => board_by_id($board['id'])]);
}

function api_boards_rename(int $userId): void
{
    $data = json_input();
    $board = owned_board($userId, (int) ($data['id'] ?? 0));
    $title = trim((string) ($data['title'] ?? ''));
    if ($title === '') {
        json_error('El título no puede estar vacío');
    }
    $stmt = db()->prepare('UPDATE boards SET title = :title, updated_at = :updated_at WHERE id = :id');
    $stmt->execute([
        ':title' => $title,
        ':updated_at' => gmdate('c'),
        ':id' => $board['id'],
    ]);
    json_ok(['board' => board_by_id($board['id'])]);
}

function api_boards_settings(int $userId): void
{
    $data = json_input();
    $board = owned_board($userId, (int) ($data['id'] ?? 0));
    $settings = sanitize_board_settings($data['settings'] ?? []);
    $stmt = db()->prepare('UPDATE boards SET settings = :settings, updated_at = :updated_at WHERE id = :id');
    $stmt->execute([
        ':settings' => json_encode($settings, JSON_UNESCAPED_UNICODE),
        ':updated_at' => gmdate('c'),
        ':id' => $board['id'],
    ]);
    json_ok(['board' => board_by_id($board['id'])]);
}

function api_boards_delete(int $userId): void
{
    $board = owned_board($userId, (int) (json_input()['id'] ?? 0));
    $countStmt = db()->prepare('SELECT COUNT(*) FROM boards WHERE user_id = :user_id');
    $countStmt->execute([':user_id' => $userId]);
    $count = (int) $countStmt->fetchColumn();
    if ($count <= 1) {
        json_error('Debes conservar al menos un tablero');
    }
    $stmt = db()->prepare('DELETE FROM boards WHERE id = :id');
    $stmt->execute([':id' => $board['id']]);
    json_ok();
}

function api_boards_share(int $userId, bool $enable): void
{
    $board = owned_board($userId, (int) (json_input()['id'] ?? 0));
    $token = $enable ? bin2hex(random_bytes(16)) : null;
    $sharedAt = $enable ? gmdate('c') : null;
    $stmt = db()->prepare(
        'UPDATE boards SET share_token = :token, shared_at = :shared_at, updated_at = :updated_at WHERE id = :id'
    );
    $stmt->execute([
        ':token' => $token,
        ':shared_at' => $sharedAt,
        ':updated_at' => gmdate('c'),
        ':id' => $board['id'],
    ]);
    $updated = board_by_id($board['id']);
    $shareUrl = $token ? url('share', ['token' => $token]) : null;
    json_ok(['board' => $updated, 'shareUrl' => $shareUrl]);
}

function api_boards_shared(): void
{
    $token = trim((string) ($_GET['token'] ?? json_input()['token'] ?? ''));
    if ($token === '') {
        json_error('Token no válido');
    }
    $stmt = db()->prepare(
        'SELECT id, user_id, title, content, settings, share_token, updated_at FROM boards WHERE share_token = :token'
    );
    $stmt->execute([':token' => $token]);
    $row = $stmt->fetch();
    if (!$row) {
        json_error('Pizarra no encontrada', 404);
    }
    json_ok(['board' => board_normalize($row)]);
}

function api_files_list(int $userId): void
{
    $path = (string) ($_GET['path'] ?? json_input()['path'] ?? '');
    json_ok(list_user_folder($userId, $path));
}

function api_files_upload(int $userId): void
{
    $path = sanitize_rel_path((string) ($_POST['path'] ?? ''));
    if (empty($_FILES['file'])) {
        json_error('No se recibió ningún archivo');
    }
    $file = $_FILES['file'];
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        json_error('Error al subir el archivo');
    }
    $name = sanitize_rel_path((string) $file['name']);
    if ($name === '') {
        json_error('Nombre de archivo no válido');
    }
    $dir = resolve_user_path($userId, $path);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    $dest = $dir . DIRECTORY_SEPARATOR . basename($name);
    if (!move_uploaded_file((string) $file['tmp_name'], $dest)) {
        json_error('No se pudo guardar el archivo');
    }
    json_ok(['path' => ltrim($path . '/' . basename($name), '/')]);
}

function api_files_mkdir(int $userId): void
{
    $data = json_input();
    $path = sanitize_rel_path((string) ($data['path'] ?? ''));
    $name = sanitize_rel_path((string) ($data['name'] ?? ''));
    if ($name === '') {
        json_error('Nombre de carpeta no válido');
    }
    $dir = resolve_user_path($userId, $path . '/' . $name);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
        file_put_contents($dir . DIRECTORY_SEPARATOR . '.keep', '');
    }
    json_ok();
}

function api_files_create(int $userId): void
{
    $data = json_input();
    $path = sanitize_rel_path((string) ($data['path'] ?? ''));
    $name = sanitize_rel_path((string) ($data['name'] ?? ''));
    $content = (string) ($data['content'] ?? '');
    if ($name === '') {
        json_error('Nombre de archivo no válido');
    }
    $dir = resolve_user_path($userId, $path);
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    file_put_contents($dir . DIRECTORY_SEPARATOR . basename($name), $content);
    json_ok();
}

function api_files_rename(int $userId): void
{
    $data = json_input();
    $from = sanitize_rel_path((string) ($data['from'] ?? ''));
    $to = sanitize_rel_path((string) ($data['to'] ?? ''));
    if ($from === '' || $to === '') {
        json_error('Rutas no válidas');
    }
    $src = resolve_user_path($userId, $from);
    $dest = resolve_user_path($userId, $to);
    if (!file_exists($src)) {
        json_error('No existe el origen', 404);
    }
    $destDir = dirname($dest);
    if (!is_dir($destDir)) {
        mkdir($destDir, 0755, true);
    }
    if (!rename($src, $dest)) {
        json_error('No se pudo renombrar');
    }
    json_ok();
}

function api_files_delete(int $userId): void
{
    $path = sanitize_rel_path((string) (json_input()['path'] ?? ''));
    if ($path === '') {
        json_error('Ruta no válida');
    }
    $full = resolve_user_path($userId, $path);
    if (!file_exists($full)) {
        json_error('No existe', 404);
    }
    if (is_dir($full)) {
        delete_dir($full);
    } else {
        unlink($full);
    }
    json_ok();
}

function delete_dir(string $dir): void
{
    $items = scandir($dir) ?: [];
    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }
        $path = $dir . DIRECTORY_SEPARATOR . $item;
        if (is_dir($path)) {
            delete_dir($path);
        } else {
            unlink($path);
        }
    }
    rmdir($dir);
}

function api_users_list(): void
{
    require_admin();
    $rows = db()->query('SELECT id, username, role, active, created_at FROM users ORDER BY id ASC')->fetchAll();
    foreach ($rows as &$row) {
        $row['id'] = (int) $row['id'];
        $row['active'] = (int) $row['active'];
    }
    json_ok(['users' => $rows]);
}

function api_users_create(): void
{
    require_admin();
    $data = json_input();
    $username = trim((string) ($data['username'] ?? ''));
    $password = (string) ($data['password'] ?? '');
    $role = ($data['role'] ?? 'user') === 'admin' ? 'admin' : 'user';
    if ($username === '' || strlen($password) < 6) {
        json_error('Usuario y contraseña (mín. 6) obligatorios');
    }
    try {
        $stmt = db()->prepare(
            'INSERT INTO users (username, password, role, active, created_at)
             VALUES (:username, :password, :role, 1, :created_at)'
        );
        $stmt->execute([
            ':username' => $username,
            ':password' => password_hash($password, PASSWORD_DEFAULT),
            ':role' => $role,
            ':created_at' => gmdate('c'),
        ]);
    } catch (PDOException $e) {
        json_error('Ese usuario ya existe');
    }
    $id = (int) db()->lastInsertId();
    user_ensure_upload_dir($id);
    board_create_for_user($id, 'Mi pizarra');
    json_ok(['id' => $id]);
}

function api_users_update(): void
{
    $admin = require_admin();
    $data = json_input();
    $id = (int) ($data['id'] ?? 0);
    $stmt = db()->prepare('SELECT * FROM users WHERE id = :id');
    $stmt->execute([':id' => $id]);
    $user = $stmt->fetch();
    if (!$user) {
        json_error('Usuario no encontrado', 404);
    }

    $username = trim((string) ($data['username'] ?? $user['username']));
    $role = ($data['role'] ?? $user['role']) === 'admin' ? 'admin' : 'user';
    $active = isset($data['active']) ? ((int) $data['active'] ? 1 : 0) : (int) $user['active'];
    if ($id === (int) $admin['id'] && ($role !== 'admin' || $active !== 1)) {
        json_error('No puedes desactivarte ni quitarte el rol de admin');
    }

    $sql = 'UPDATE users SET username = :username, role = :role, active = :active';
    $params = [
        ':username' => $username,
        ':role' => $role,
        ':active' => $active,
        ':id' => $id,
    ];
    $password = (string) ($data['password'] ?? '');
    if ($password !== '') {
        if (strlen($password) < 6) {
            json_error('La contraseña debe tener al menos 6 caracteres');
        }
        $sql .= ', password = :password';
        $params[':password'] = password_hash($password, PASSWORD_DEFAULT);
    }
    $sql .= ' WHERE id = :id';
    try {
        db()->prepare($sql)->execute($params);
    } catch (PDOException $e) {
        json_error('Ese usuario ya existe');
    }
    json_ok();
}

function api_users_delete(): void
{
    $admin = require_admin();
    $id = (int) (json_input()['id'] ?? 0);
    if ($id === (int) $admin['id']) {
        json_error('No puedes borrarte a ti mismo');
    }
    $stmt = db()->prepare('DELETE FROM users WHERE id = :id');
    $stmt->execute([':id' => $id]);
    $dir = UPLOAD_DIR . '/' . $id;
    if (is_dir($dir)) {
        delete_dir($dir);
    }
    json_ok();
}

function handle_share_file(): void
{
    $token = trim((string) ($_GET['token'] ?? ''));
    $path = sanitize_rel_path((string) ($_GET['path'] ?? ''));
    if ($token === '' || $path === '') {
        http_response_code(400);
        echo 'Petición no válida';
        exit;
    }

    $stmt = db()->prepare('SELECT user_id, settings FROM boards WHERE share_token = :token');
    $stmt->execute([':token' => $token]);
    $row = $stmt->fetch();
    if (!$row) {
        http_response_code(404);
        echo 'Pizarra no encontrada';
        exit;
    }

    $settings = sanitize_board_settings($row['settings'] ?? null);
    if (($settings['background']['image'] ?? '') !== $path) {
        http_response_code(403);
        echo 'No permitido';
        exit;
    }

    $full = resolve_user_path((int) $row['user_id'], $path);
    if (!is_file($full)) {
        http_response_code(404);
        echo 'Archivo no encontrado';
        exit;
    }

    $mime = mime_content_type($full) ?: guess_mime(basename($full));
    if (!str_starts_with((string) $mime, 'image/')) {
        http_response_code(403);
        echo 'No permitido';
        exit;
    }

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string) filesize($full));
    header('Content-Disposition: inline; filename="' . basename($full) . '"');
    readfile($full);
    exit;
}

function handle_file_download(): void
{
    $user = require_user();
    $path = sanitize_rel_path((string) ($_GET['path'] ?? ''));
    $full = resolve_user_path((int) $user['id'], $path);
    if (!is_file($full)) {
        http_response_code(404);
        echo 'Archivo no encontrado';
        exit;
    }
    if (html_is_document($path)) {
        header('Location: ' . url('html', ['path' => $path]));
        exit;
    }
    $mime = mime_content_type($full) ?: guess_mime(basename($full));
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string) filesize($full));
    header('Content-Disposition: inline; filename="' . basename($full) . '"');
    readfile($full);
    exit;
}

function html_is_document(string $path): bool
{
    return (bool) preg_match('/\.html?$/i', $path);
}

function html_storage_shim(): string
{
    return <<<'HTML'
<script>
(function () {
  var seed = window.__WB_HTML_STORE__ || { local: {}, session: {} };
  function makeStore(bucket) {
    var data = seed[bucket] && typeof seed[bucket] === 'object' ? seed[bucket] : {};
    function persist() {
      try {
        parent.postMessage({ source: 'wb-html-storage', type: 'persist', area: bucket, data: data }, '*');
      } catch (e) {}
    }
    var api = {
      getItem: function (key) {
        key = String(key);
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem: function (key, value) {
        data[String(key)] = String(value);
        persist();
      },
      removeItem: function (key) {
        delete data[String(key)];
        persist();
      },
      clear: function () {
        data = {};
        persist();
      },
      key: function (index) {
        return Object.keys(data)[index] || null;
      }
    };
    Object.defineProperty(api, 'length', { get: function () { return Object.keys(data).length; } });
    return api;
  }
  try { Object.defineProperty(window, 'localStorage', { configurable: true, value: makeStore('local') }); } catch (e) {}
  try { Object.defineProperty(window, 'sessionStorage', { configurable: true, value: makeStore('session') }); } catch (e) {}
})();
</script>
HTML;
}

function html_inject_runtime(string $html, array $store): string
{
    $payload = json_encode($store, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    $inject = '<script>window.__WB_HTML_STORE__ = ' . $payload . ';</script>' . html_storage_shim();
    if (preg_match('/<head[^>]*>/i', $html, $match, PREG_OFFSET_CAPTURE)) {
        $pos = (int) $match[0][1] + strlen($match[0][0]);
        return substr($html, 0, $pos) . $inject . substr($html, $pos);
    }
    return $inject . $html;
}

function html_send_headers(): void
{
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals');
    header('Referrer-Policy: no-referrer');
}

function html_owned_file(string $path): string
{
    $user = require_user();
    $path = sanitize_rel_path($path);
    if ($path === '' || !html_is_document($path)) {
        http_response_code(400);
        echo 'HTML no válido';
        exit;
    }
    $full = resolve_user_path((int) $user['id'], $path);
    if (!is_file($full)) {
        http_response_code(404);
        echo 'Archivo no encontrado';
        exit;
    }
    return $full;
}

function board_mentions_path(array $board, string $path): bool
{
    $haystack = json_encode($board['content'] ?? [], JSON_UNESCAPED_UNICODE);
    return is_string($haystack) && str_contains($haystack, $path);
}

function html_shared_file(string $token, string $path): string
{
    if ($token === '' || $path === '' || !html_is_document($path)) {
        http_response_code(400);
        echo 'Petición no válida';
        exit;
    }
    $stmt = db()->prepare(
        'SELECT id, user_id, title, content, settings, share_token, updated_at FROM boards WHERE share_token = :token'
    );
    $stmt->execute([':token' => $token]);
    $row = $stmt->fetch();
    if (!$row) {
        http_response_code(404);
        echo 'Pizarra no encontrada';
        exit;
    }
    $board = board_normalize($row);
    if (!board_mentions_path($board, $path)) {
        http_response_code(403);
        echo 'No permitido';
        exit;
    }
    $full = resolve_user_path((int) $board['user_id'], $path);
    if (!is_file($full)) {
        http_response_code(404);
        echo 'Archivo no encontrado';
        exit;
    }
    return $full;
}

function handle_html_raw(bool $share): void
{
    $path = sanitize_rel_path((string) ($_GET['path'] ?? ''));
    $full = $share
        ? html_shared_file(trim((string) ($_GET['token'] ?? '')), $path)
        : html_owned_file($path);
    $html = (string) file_get_contents($full);
    html_send_headers();
    if (isset($_GET['embed'])) {
        echo $html;
        exit;
    }
    echo html_inject_runtime($html, ['local' => [], 'session' => []]);
    exit;
}

function handle_html_view(bool $share): void
{
    $path = sanitize_rel_path((string) ($_GET['path'] ?? ''));
    $token = trim((string) ($_GET['token'] ?? ''));
    if ($share) {
        html_shared_file($token, $path);
    } else {
        html_owned_file($path);
    }
    $title = basename($path);
    echo Html::document(
        $title,
        [],
        Html::tag('style', 'html,body.wb-html-viewer{margin:0;height:100%;background:#fff}#wb-html-frame{border:0;width:100%;height:100vh;display:block;background:#fff}') .
        Html::tag('iframe', '', [
            'id' => 'wb-html-frame',
            'title' => $title,
            'sandbox' => 'allow-scripts allow-forms allow-modals',
        ]) .
        Html::tag('script', '', [
            'src' => 'assets/js/html-viewer.js',
            'data-path' => $path,
            'data-token' => $share ? $token : '',
        ]),
        ['class' => 'wb-html-viewer']
    );
    exit;
}

// -------------------- index.php ---------------
$route = (string) ($_GET['r'] ?? 'home');

switch ($route) {
    case 'home':
        redirect(current_user() ? 'app' : 'login');
        break;
    case 'login':
        if (current_user()) {
            redirect('app');
        }
        $error = '';
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            if (!csrf_valid()) {
                $error = 'Token CSRF no válido. Recarga la página.';
            } else {
                $userName = trim((string) ($_POST['username'] ?? ''));
                $pass = (string) ($_POST['password'] ?? '');
                if (auth_login($userName, $pass)) {
                    redirect('app');
                }
                $error = 'Usuario o contraseña incorrectos';
            }
        }
        // -------------------- login.php ---------------
        echo Html::document(
            'Pizarra · Entrar',
            ['app'],
            Html::main(
                Html::form(
                    Html::text('h1', 'Pizarra') .
                    Html::text('p', 'Entra con tu usuario. El administrador puede crear cuentas nuevas.') .
                    Html::input(['type' => 'hidden', 'name' => 'csrf', 'value' => (string) $_SESSION['csrf']]) .
                    Html::label('Usuario', Html::input([
                        'type' => 'text',
                        'name' => 'username',
                        'autocomplete' => 'username',
                        'required' => true,
                        'autofocus' => true,
                    ])) .
                    Html::label('Contraseña', Html::input([
                        'type' => 'password',
                        'name' => 'password',
                        'autocomplete' => 'current-password',
                        'required' => true,
                    ])) .
                    ($error !== '' ? Html::text('p', $error, ['class' => 'auth-error']) : '') .
                    Html::text('button', 'Entrar', ['type' => 'submit']) .
                    Html::tag(
                        'p',
                        'Primera vez: usuario ' . Html::text('strong', 'admin') . ' / contraseña ' . Html::text('strong', 'admin123'),
                        ['class' => 'auth-footer']
                    ),
                    ['class' => 'auth-card', 'method' => 'post', 'action' => url('login')]
                ),
                ['class' => 'auth-shell']
            ) .
            Html::tag('script', "if (localStorage.getItem('theme')) {\n        document.documentElement.setAttribute('data-theme', localStorage.getItem('theme'));\n    }")
        );
        break;
    case 'logout':
        auth_logout();
        redirect('login');
        break;
    case 'app':
        $user = require_user();
        // -------------------- app.php ---------------
        $adminLink = $user['role'] === 'admin'
            ? Html::tag('a', 'Usuarios', ['class' => 'wb-admin-link', 'href' => url('admin')])
            : '';
        echo Html::document(
            'Pizarra',
            ['whiteboard', 'filemanager', 'app'],
            Html::div(
                Html::div('', ['id' => 'whiteboard', 'class' => 'wb-root']) .
                Html::text('button', '📁', ['id' => 'filemanager-open', 'class' => 'filemanager-toggle fm-open-btn', 'title' => 'Gestor de archivos', 'type' => 'button']) .
                Html::text('button', '✨', ['id' => 'shortcodes-open', 'class' => 'shortcodes-toggle', 'title' => 'Insertar shortcodes', 'type' => 'button']) .
                Html::text('button', '🤖', ['id' => 'ai-generate-open', 'class' => 'filemanager-toggle whiteboard-ai-toggle', 'title' => 'Asistente IA (Puter)', 'type' => 'button', 'aria-busy' => 'true']) .
                Html::text('button', '📋', ['id' => 'boards-open', 'class' => 'filemanager-toggle boards-toggle', 'title' => 'Gestionar pizarras', 'type' => 'button']) .
                Html::text('button', '🌞', ['id' => 'theme-toggle', 'type' => 'button']) .
                Html::div(
                    Html::text('button', 'Pizarra', ['type' => 'button', 'id' => 'status-title', 'class' => 'wb-status-title', 'title' => 'Clic para renombrar']) .
                    Html::input(['id' => 'status-title-edit', 'class' => 'wb-status-rename', 'maxlength' => '80', 'hidden' => true]) .
                    Html::text('span', 'Sincronizado', ['id' => 'status-save']) .
                    Html::text('button', 'Apariencia', ['type' => 'button', 'id' => 'status-appearance', 'title' => 'Fondo y CSS de esta pizarra']) .
                    Html::text('span', (string) $user['username']) .
                    $adminLink .
                    Html::tag('a', 'Salir', ['href' => url('logout')]),
                    ['class' => 'wb-status']
                ) .
                Html::div('', ['id' => 'toast-error', 'class' => 'wb-toast-error', 'hidden' => true]) .
                Html::div(
                    Html::div('', ['class' => 'fm-overlay', 'data-fm-close' => 'true']) .
                    Html::div(
                        Html::div(
                            Html::text('h2', '📁 Gestor de Archivos') .
                            Html::text('button', '×', ['id' => 'filemanager-close', 'class' => 'fm-close', 'type' => 'button']),
                            ['class' => 'fm-header']
                        ) .
                        Html::div(
                            Html::text('button', '📁 Carpeta', ['id' => 'fm-btn-folder', 'type' => 'button']) .
                            Html::text('button', '🗒️ Crear', ['id' => 'fm-btn-create', 'type' => 'button']) .
                            Html::text('button', '📤 Subir', ['id' => 'fm-btn-upload', 'type' => 'button']) .
                            Html::input(['type' => 'file', 'id' => 'fm-file-input', 'multiple' => true, 'hidden' => true]),
                            ['class' => 'fm-toolbar']
                        ) .
                        Html::div(
                            Html::text('button', '🏠 Inicio', ['type' => 'button', 'data-path' => '']) .
                            Html::tag('span', '', ['id' => 'fm-breadcrumb-path']),
                            ['id' => 'fm-breadcrumbs', 'class' => 'fm-breadcrumbs']
                        ) .
                        Html::div(
                            Html::div(
                                Html::text('span', 'Subiendo...', ['id' => 'fm-upload-text']) .
                                Html::text('span', '0%', ['id' => 'fm-upload-percent']),
                                ['class' => 'fm-progress-head']
                            ) .
                            Html::div(
                                Html::div('', ['id' => 'fm-upload-bar', 'class' => 'fm-progress-bar', 'style' => 'width:0%']),
                                ['class' => 'fm-progress-track']
                            ),
                            ['id' => 'fm-upload-progress', 'class' => 'fm-upload-progress hidden']
                        ) .
                        Html::div(
                            Html::text('p', '🗂️', ['class' => 'fm-drop-icon']) .
                            Html::tag('p', Html::text('strong', 'Arrastra archivos aquí')),
                            ['id' => 'fm-drop-zone', 'class' => 'fm-drop-zone']
                        ) .
                        Html::div('', ['id' => 'fm-files', 'class' => 'fm-grid']) .
                        Html::text('div', '📂 No hay archivos', ['id' => 'fm-empty', 'class' => 'fm-empty hidden']) .
                        Html::div('', ['id' => 'fm-context-menu', 'class' => 'fm-context-menu hidden']),
                        ['class' => 'fm-panel', 'role' => 'dialog', 'aria-modal' => 'true', 'aria-label' => 'Gestor de archivos']
                    ),
                    ['id' => 'filemanager-modal', 'class' => 'fm-modal hidden', 'aria-hidden' => 'true']
                ),
                [
                    'class' => 'wb-app-shell',
                    'id' => 'app',
                    'data-user-id' => (string) (int) $user['id'],
                    'data-username' => (string) $user['username'],
                    'data-role' => (string) $user['role'],
                    'data-csrf' => (string) $_SESSION['csrf'],
                    'data-api' => url('api'),
                    'data-file' => url('file'),
                    'data-admin' => url('admin'),
                ]
            ) .
            Html::assets('module', 'app')
        );
        break;
    case 'admin':
        $user = require_admin();
        // -------------------- admin.php ---------------
        echo Html::document(
            'Usuarios · Pizarra',
            ['whiteboard', 'app'],
            Html::header(
                Html::text('h1', 'Usuarios') .
                Html::nav(
                    Html::text('button', '🌞', ['type' => 'button', 'id' => 'theme-toggle', 'title' => 'Cambiar tema']) .
                    Html::tag('a', 'Pizarra', ['href' => url('app')]) .
                    Html::tag('a', 'Salir', ['href' => url('logout')])
                ),
                ['class' => 'admin-bar']
            ) .
            Html::main(
                Html::section(
                    Html::header(Html::text('h2', 'Nuevo usuario')) .
                    Html::form(
                        Html::label('Usuario ', Html::input(['name' => 'username', 'autocomplete' => 'off', 'required' => true])) .
                        Html::label('Contraseña ', Html::input(['name' => 'password', 'type' => 'password', 'minlength' => '6', 'required' => true])) .
                        Html::label(
                            'Rol',
                            Html::select(
                                Html::text('option', 'Usuario', ['value' => 'user']) .
                                Html::text('option', 'Administrador', ['value' => 'admin']),
                                ['name' => 'role']
                            )
                        ) .
                        Html::text('button', 'Crear', ['type' => 'submit', 'class' => 'wb-primary']),
                        ['id' => 'user-create', 'class' => 'admin-form']
                    ) .
                    Html::text('p', '', ['id' => 'admin-msg', 'class' => 'admin-feedback is-ok', 'hidden' => true]) .
                    Html::text('p', '', ['id' => 'admin-err', 'class' => 'admin-feedback is-error', 'hidden' => true]),
                    ['class' => 'admin-card']
                ) .
                Html::section(
                    Html::header(Html::text('h2', 'Cuentas')) .
                    Html::tag('ul', '', ['id' => 'users-body', 'class' => 'admin-user-list']),
                    ['class' => 'admin-card']
                ),
                [
                    'class' => 'admin-main',
                    'data-csrf' => (string) $_SESSION['csrf'],
                    'data-api' => url('api'),
                    'data-me' => (string) (int) $user['id'],
                ]
            ) .
            Html::assets('js', 'admin'),
            ['class' => 'admin-page']
        );
        break;
    case 'share':
        $token = trim((string) ($_GET['token'] ?? ''));
        $shared = null;
        if ($token !== '') {
            $stmt = db()->prepare(
                'SELECT id, user_id, title, content, settings, share_token, updated_at FROM boards WHERE share_token = :token'
            );
            $stmt->execute([':token' => $token]);
            $row = $stmt->fetch();
            $shared = $row ? board_normalize($row) : null;
        }
        // -------------------- share.php ---------------
        if (!$shared) {
            $shareBody = Html::div(
                Html::text('h1', 'Enlace no válido') .
                Html::text('p', 'Esta pizarra no existe o ya no se comparte.') .
                Html::tag('p', Html::tag('a', 'Ir al login', ['href' => url('login')])),
                ['class' => 'wb-share-error']
            );
            $shareTitle = 'Pizarra compartida';
        } else {
            $shareTitle = (string) $shared['title'];
            $payload = json_encode([
                'content' => $shared['content'],
                'settings' => $shared['settings'] ?? null,
                'share_token' => $shared['share_token'] ?? null,
            ], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
            $shareBody = Html::div(
                Html::div('', ['id' => 'whiteboard', 'class' => 'wb-root wb-readonly']) .
                Html::div(
                    Html::text('span', $shareTitle) .
                    Html::text('span', 'Solo lectura', ['class' => 'wb-readonly-pill']),
                    ['class' => 'wb-status']
                ),
                ['class' => 'wb-app-shell']
            ) .
            Html::tag('script', (string) $payload, ['type' => 'application/json', 'id' => 'shared-board']) .
            Html::tag('script', <<<'JS'
        import { registerWhiteboardComponents } from './assets/js/whiteboard/componentes/index.js';
        import { initWhiteboard } from './assets/js/whiteboard/engine.js';
        import { createMarkdownToHtml } from './assets/js/whiteboard/markdown.js';
        import { applyBoardAppearance } from './assets/js/lib/board-appearance.js';
        await registerWhiteboardComponents();
        const payload = JSON.parse(document.getElementById('shared-board').textContent);
        applyBoardAppearance(payload.settings, { shareToken: payload.share_token || '' });
        initWhiteboard({
            container: document.getElementById('whiteboard'),
            initialContent: payload.content,
            onSave: () => {},
            markdownToHtml: createMarkdownToHtml(),
            readOnly: true,
        });
        if (localStorage.getItem('theme')) {
            document.documentElement.setAttribute('data-theme', localStorage.getItem('theme'));
        }
JS, ['type' => 'module']);
            $shareBody = Html::tag('script', 'window.__WB_SHARE_TOKEN = ' . json_encode((string) ($shared['share_token'] ?? ''), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ';') . $shareBody;
        }
        echo Html::document($shareTitle, ['whiteboard', 'app'], $shareBody);
        break;
    case 'api':
        handle_api();
        break;
    case 'file':
        handle_file_download();
        break;
    case 'html':
        handle_html_view(false);
        break;
    case 'htmlraw':
        handle_html_raw(false);
        break;
    case 'sharehtml':
        handle_html_view(true);
        break;
    case 'sharehtmlraw':
        handle_html_raw(true);
        break;
    case 'sharefile':
        handle_share_file();
        break;
    default:
        http_response_code(404);
        echo 'Página no encontrada';
}
