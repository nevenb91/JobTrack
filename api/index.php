<?php
declare(strict_types=1);

const DEMO_EMAIL = 'demo@nevenbubnjar.dev';
const DEMO_PASSWORD = 'JobTrackDemo2026!';

$configFile = __DIR__ . '/config.php';
if (!is_file($configFile)) {
    http_response_code(503); header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Missing api/config.php. Follow the IONOS setup guide.']); exit;
}
$config = require $configFile;
$basePath = rtrim((string)($config['base_path'] ?? '/jobtrack'), '/');
$secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('jobtrack_session');
session_set_cookie_params(['lifetime' => 0, 'path' => $basePath !== '' ? $basePath : '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function sendJson(mixed $data, int $status = 200): never {
    http_response_code($status);
    if ($status !== 204) echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $message, int $status = 400): never { sendJson(['error' => $message], $status); }
function inputJson(): array {
    $value = json_decode(file_get_contents('php://input') ?: '', true);
    return is_array($value) ? $value : [];
}
function makeId(): string {
    $hex = bin2hex(random_bytes(16));
    return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-4' . substr($hex, 13, 3) . '-a' . substr($hex, 17, 3) . '-' . substr($hex, 20, 12);
}
function db(): PDO {
    global $config;
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $host = (string)($config['db_host'] ?? ''); $name = (string)($config['db_name'] ?? '');
    $user = (string)($config['db_user'] ?? ''); $password = (string)($config['db_password'] ?? '');
    if ($host === '' || $name === '' || $user === '' || $password === '' || str_starts_with($host, 'YOUR_')) fail('Complete api/config.php with your IONOS database details.', 503);
    $pdo = new PDO("mysql:host={$host};dbname={$name};charset=utf8mb4", $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    $pdo->exec("SET time_zone = '+00:00'");
    return $pdo;
}
function currentUser(PDO $pdo): ?array {
    if (empty($_SESSION['user_id'])) return null;
    $stmt = $pdo->prepare('SELECT id, name, email, skills_text AS skills FROM users WHERE id = ?');
    $stmt->execute([$_SESSION['user_id']]);
    return $stmt->fetch() ?: null;
}
function needUser(PDO $pdo): array {
    $user = currentUser($pdo);
    if (!$user) fail('Please sign in first.', 401);
    return $user;
}
function applicationRows(PDO $pdo, string $userId): array {
    $stmt = $pdo->prepare("SELECT id, company, position, job_url AS jobUrl, DATE_FORMAT(applied_on, '%Y-%m-%d') AS appliedOn, status, salary, DATE_FORMAT(follow_up_on, '%Y-%m-%d') AS followUpOn, interview_notes AS interviewNotes, notes, DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.000Z') AS createdAt, DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%s.000Z') AS updatedAt FROM applications WHERE user_id = ? ORDER BY COALESCE(follow_up_on, applied_on) DESC, updated_at DESC");
    $stmt->execute([$userId]);
    return $stmt->fetchAll();
}
function sampleApplications(): array {
    return [
        ['Linear', 'Frontend Engineer', 'https://linear.app/careers', -18, 'INTERVIEW', '€65k–€82k', 2, 'Technical interview with the product engineering team. Prepare examples of accessible component systems.', 'Strong product focus and a stack that matches my recent work.'],
        ['Vercel', 'Full-Stack Developer', 'https://vercel.com/careers', -14, 'SCREENING', '€70k–€90k', 1, 'Recruiter call scheduled. Ask about the team structure and on-call expectations.', 'Applied through the company careers page.'],
        ['Stripe', 'Software Engineer, Product', 'https://stripe.com/jobs', -11, 'APPLIED', '€68k–€88k', 4, '', 'Tailor follow-up around customer-facing product work.'],
        ['Figma', 'Web Engineer', 'https://www.figma.com/careers/', -8, 'SAVED', '€72k–€95k', 6, '', 'Review the role requirements and decide whether to apply.'],
        ['Northstar Labs', 'Junior Full-Stack Developer', 'https://example.com/jobs/northstar', -21, 'OFFER', '€52k–€62k', null, 'Offer received. Compare growth opportunities and benefits before responding.', 'Final round completed with the platform team.'],
        ['Notion', 'Product Engineer', 'https://www.notion.so/careers', -25, 'REJECTED', '', null, 'Completed a first-round technical screen.', 'Keep the notes for future interview practice.'],
        ['Brightside Studio', 'Web Developer', 'https://example.com/jobs/brightside', -4, 'WITHDRAWN', '€48k–€58k', null, '', 'Withdrew after learning the role was fully on-site.'],
    ];
}
function insertSampleApplications(PDO $pdo, string $userId): void {
    $insert = $pdo->prepare('INSERT INTO applications (id, user_id, company, position, job_url, applied_on, status, salary, follow_up_on, interview_notes, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    foreach (sampleApplications() as $row) {
        $applied = gmdate('Y-m-d', time() + ($row[3] * 86400));
        $follow = $row[6] === null ? null : gmdate('Y-m-d', time() + ($row[6] * 86400));
        $insert->execute([makeId(), $userId, $row[0], $row[1], $row[2], $applied, $row[4], $row[5], $follow, $row[7], $row[8]]);
    }
}
function ensureDemoAccount(PDO $pdo): void {
    $owner = $pdo->prepare('SELECT id FROM users WHERE email <> ? ORDER BY created_at, id LIMIT 1');
    $owner->execute([DEMO_EMAIL]); $ownerId = $owner->fetchColumn();
    if (!$ownerId) return;
    $pdo->beginTransaction();
    try {
        $lock = $pdo->prepare('SELECT id FROM users WHERE id = ? FOR UPDATE'); $lock->execute([$ownerId]);
        $find = $pdo->prepare('SELECT id FROM users WHERE email = ?'); $find->execute([DEMO_EMAIL]); $demoId = $find->fetchColumn();
        if (!$demoId) {
            $demoId = makeId();
            $pdo->prepare('INSERT INTO users (id, name, email, password_hash, skills_text) VALUES (?, ?, ?, ?, ?)')->execute([$demoId, 'JobTrack Demo', DEMO_EMAIL, password_hash(DEMO_PASSWORD, PASSWORD_DEFAULT), 'JavaScript, TypeScript, React, HTML, CSS, Node.js, Express, PHP, SQL, PostgreSQL, MariaDB, REST APIs, Git, Accessibility']);
        }
        $count = $pdo->prepare('SELECT COUNT(*) FROM applications WHERE user_id = ?'); $count->execute([$demoId]);
        if ((int)$count->fetchColumn() === 0) insertSampleApplications($pdo, (string)$demoId);
        $pdo->commit();
    } catch (Throwable $error) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $error; }
}
function cleanDate(mixed $value, string $label): ?string {
    if ($value === null || $value === '') return null;
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', (string)$value);
    if (!$date || $date->format('Y-m-d') !== (string)$value) fail("{$label} must be a valid date.");
    return $date->format('Y-m-d');
}
function applicationInput(array $data, bool $partial = false): array {
    $out = [];
    foreach (['company' => 120, 'position' => 160] as $key => $limit) {
        if (!$partial || array_key_exists($key, $data)) {
            $value = trim((string)($data[$key] ?? ''));
            if ($value === '' || mb_strlen($value) > $limit) fail("{$key} is required and must be shorter than {$limit} characters.");
            $out[$key] = $value;
        }
    }
    foreach (['jobUrl' => 'job_url', 'salary' => 'salary', 'interviewNotes' => 'interview_notes', 'notes' => 'notes'] as $key => $column) {
        if (!$partial || array_key_exists($key, $data)) {
            $value = trim((string)($data[$key] ?? ''));
            $limit = $key === 'jobUrl' ? 1000 : 5000;
            if (mb_strlen($value) > $limit) fail("{$key} is too long.");
            if ($key === 'jobUrl' && $value !== '' && !filter_var($value, FILTER_VALIDATE_URL)) fail('Enter a valid job listing URL.');
            $out[$column] = $value;
        }
    }
    if (!$partial || array_key_exists('status', $data)) {
        $status = (string)($data['status'] ?? 'APPLIED');
        if (!in_array($status, ['SAVED','APPLIED','SCREENING','INTERVIEW','OFFER','REJECTED','WITHDRAWN'], true)) fail('Invalid application status.');
        $out['status'] = $status;
    }
    if (!$partial || array_key_exists('appliedOn', $data)) $out['applied_on'] = cleanDate($data['appliedOn'] ?? null, 'Application date');
    if (!$partial || array_key_exists('followUpOn', $data)) $out['follow_up_on'] = cleanDate($data['followUpOn'] ?? null, 'Follow-up date');
    return $out;
}
function bindUpdate(PDO $pdo, string $table, array $values, string $id, string $userId): void {
    $set = [];
    foreach (array_keys($values) as $column) $set[] = "`{$column}` = ?";
    $params = array_values($values); $params[] = $id; $params[] = $userId;
    $pdo->prepare('UPDATE ' . $table . ' SET ' . implode(', ', $set) . ', updated_at = UTC_TIMESTAMP() WHERE id = ? AND user_id = ?')->execute($params);
}

try {
    $pdo = db(); $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $apiRoot = ($basePath !== '' ? $basePath : '') . '/api';
    $path = '/' . ltrim(substr($requestPath, strlen($apiRoot)), '/'); $body = inputJson();
    if (in_array($method, ['POST','PATCH','DELETE'], true) && !in_array($path, ['/auth/login','/auth/register','/auth/logout'], true)) {
        $sessionUser = currentUser($pdo);
        if ($sessionUser && $sessionUser['email'] === DEMO_EMAIL) fail('The public demo account is read-only.', 403);
    }

    if ($method === 'GET' && $path === '/health') sendJson(['status' => 'ok', 'name' => 'JobTrack API']);
    if ($method === 'GET' && $path === '/setup/status') {
        $count = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        if ($count > 0) ensureDemoAccount($pdo);
        sendJson(['setupRequired' => $count === 0]);
    }
    if ($method === 'POST' && $path === '/auth/register') {
        $name = trim((string)($body['name'] ?? '')); $email = strtolower(trim((string)($body['email'] ?? ''))); $password = (string)($body['password'] ?? '');
        if (mb_strlen($name) < 2 || mb_strlen($name) > 80 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 10 || strlen($password) > 100) fail('Enter a valid name and email. Passwords must be at least 10 characters.');
        if ($email === DEMO_EMAIL) fail('This email address is reserved for the public demo account.', 409);
        $userCount = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        if ($userCount === 0) {
            $key = (string)($config['setup_key'] ?? '');
            if ($email !== 'admin@nevenbubnjar.dev' || $key === '' || str_starts_with($key, 'REPLACE_') || !hash_equals($key, (string)($body['setupKey'] ?? ''))) fail('The first account must use admin@nevenbubnjar.dev and the private setup key from api/config.php.', 403);
        }
        try { $pdo->prepare('INSERT INTO users (id,name,email,password_hash,skills_text) VALUES (?,?,?,?,?)')->execute([makeId(),$name,$email,password_hash($password,PASSWORD_DEFAULT),'JavaScript, TypeScript, React, HTML, CSS, Node.js, Express, PHP, SQL, MariaDB, REST APIs, Git']); }
        catch (PDOException $error) { if ($error->getCode() === '23000') fail('An account with this email already exists.', 409); throw $error; }
        ensureDemoAccount($pdo);
        $stmt = $pdo->prepare('SELECT id,name,email,skills_text AS skills FROM users WHERE email = ?'); $stmt->execute([$email]); $user = $stmt->fetch();
        session_regenerate_id(true); $_SESSION['user_id'] = $user['id']; sendJson(['user' => $user], 201);
    }
    if ($method === 'POST' && $path === '/auth/login') {
        $email = strtolower(trim((string)($body['email'] ?? ''))); $password = (string)($body['password'] ?? '');
        $stmt = $pdo->prepare('SELECT id,name,email,password_hash,skills_text AS skills FROM users WHERE email = ?'); $stmt->execute([$email]); $row = $stmt->fetch();
        if (!$row || !password_verify($password, $row['password_hash'])) fail('Email or password is incorrect.', 401);
        session_regenerate_id(true); $_SESSION['user_id'] = $row['id']; unset($row['password_hash']); sendJson(['user' => $row]);
    }
    if ($method === 'POST' && $path === '/auth/logout') { $_SESSION = []; session_destroy(); sendJson(null, 204); }
    if ($method === 'GET' && $path === '/auth/me') sendJson(['user' => needUser($pdo)]);

    if ($method === 'GET' && $path === '/profile') sendJson(['user' => needUser($pdo)]);
    if ($method === 'PATCH' && $path === '/profile/skills') {
        $user = needUser($pdo); $skills = trim((string)($body['skills'] ?? ''));
        if (mb_strlen($skills) > 2000) fail('Your skill list is too long.');
        $pdo->prepare('UPDATE users SET skills_text = ? WHERE id = ?')->execute([$skills, $user['id']]);
        sendJson(['skills' => $skills]);
    }
    if ($method === 'GET' && $path === '/applications') sendJson(['applications' => applicationRows($pdo, needUser($pdo)['id'])]);
    if ($method === 'POST' && $path === '/applications') {
        $user = needUser($pdo); $values = applicationInput($body);
        $columns = array_keys($values); $sqlColumns = implode(',', array_map(static fn($v) => "`{$v}`", $columns));
        $marks = implode(',', array_fill(0, count($columns), '?'));
        $params = array_values($values); array_unshift($params, makeId(), $user['id']);
        $pdo->prepare("INSERT INTO applications (id,user_id,{$sqlColumns}) VALUES (?, ?, {$marks})")->execute($params);
        sendJson(['applications' => applicationRows($pdo, $user['id'])], 201);
    }
    if (preg_match('#^/applications/([a-f0-9-]+)$#i', $path, $match)) {
        $user = needUser($pdo); $id = $match[1];
        if ($method === 'PATCH') {
            $values = applicationInput($body, true);
            if ($values) bindUpdate($pdo, 'applications', $values, $id, $user['id']);
            $exists = $pdo->prepare('SELECT id FROM applications WHERE id = ? AND user_id = ?'); $exists->execute([$id, $user['id']]);
            if (!$exists->fetchColumn()) fail('Application not found.', 404);
            sendJson(['applications' => applicationRows($pdo, $user['id'])]);
        }
        if ($method === 'DELETE') {
            $stmt = $pdo->prepare('DELETE FROM applications WHERE id = ? AND user_id = ?'); $stmt->execute([$id, $user['id']]);
            if (!$stmt->rowCount()) fail('Application not found.', 404);
            sendJson(null, 204);
        }
    }
    fail('API route not found.', 404);
} catch (Throwable $error) {
    error_log((string)$error);
    fail('A server error occurred. Check the PHP error log for details.', 500);
}
