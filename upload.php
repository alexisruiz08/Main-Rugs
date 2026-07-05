<?php
// upload.php - Sube una foto de producto a /uploads/productos y devuelve su URL pública
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Método no permitido"]);
    exit;
}

if (empty($_SESSION['is_admin'])) {
    http_response_code(401);
    echo json_encode(["error" => "No autenticado. Iniciá sesión como administrador."]);
    exit;
}

if (!isset($_FILES['foto']) || $_FILES['foto']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(["error" => "No se recibió ningún archivo válido"]);
    exit;
}

$file = $_FILES['foto'];

// --- VALIDACIONES ---
$maxBytes = 20 * 1024 * 1024; // 20MB
if ($file['size'] > $maxBytes) {
    http_response_code(400);
    echo json_encode(["error" => "La imagen supera el tamaño máximo de 20MB"]);
    exit;
}

$allowedMimes = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
];

$finfo = finfo_open(FILEINFO_MIME_TYPE);
$mime = finfo_file($finfo, $file['tmp_name']);
finfo_close($finfo);

if (!isset($allowedMimes[$mime])) {
    http_response_code(400);
    echo json_encode(["error" => "Formato de imagen no permitido. Usá JPG, PNG, WEBP o GIF"]);
    exit;
}

$extension = $allowedMimes[$mime];
$uploadDir = __DIR__ . '/uploads/productos/';

if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

$filename = bin2hex(random_bytes(16)) . '.' . $extension;
$destination = $uploadDir . $filename;

if (!move_uploaded_file($file['tmp_name'], $destination)) {
    http_response_code(500);
    echo json_encode(["error" => "No se pudo guardar la imagen en el servidor"]);
    exit;
}

echo json_encode([
    "url" => 'uploads/productos/' . $filename,
    "message" => "Imagen subida correctamente"
]);
