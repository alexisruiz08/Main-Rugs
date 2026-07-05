<?php
// api.php - API Privada e Interna de la Tienda
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

// === ANTI-CACHE HEADERS ===
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0, post-check=0, pre-check=0");
header("Pragma: no-cache");
header("Expires: " . gmdate("D, d M Y H:i:s", time() - 3600) . " GMT");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// --- CREDENCIALES ---
$dbConfig = require __DIR__ . '/db-config.php';
$host = $dbConfig['host'];
$db   = $dbConfig['db'];
$user = $dbConfig['user'];
$pass = $dbConfig['pass'];
$charset = $dbConfig['charset'];

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (\PDOException $e) {
    echo json_encode(["error" => "Error de conexión interna: " . $e->getMessage()]);
    exit;
}

function requireAdmin() {
    if (empty($_SESSION['is_admin'])) {
        http_response_code(401);
        echo json_encode(["error" => "No autenticado. Iniciá sesión como administrador."]);
        exit;
    }
}

function guardarTalles(PDO $pdo, $productoId, $usaTalles, $talles) {
    $stmtDelete = $pdo->prepare('DELETE FROM shop_producto_talles WHERE producto_id = ?');
    $stmtDelete->execute([$productoId]);

    if (!$usaTalles || !is_array($talles)) {
        return;
    }

    $stmtInsert = $pdo->prepare('INSERT INTO shop_producto_talles (producto_id, talle, stock) VALUES (?, ?, ?)');
    foreach ($talles as $t) {
        $talle = trim($t['talle'] ?? '');
        if ($talle === '') continue;
        $stock = max(0, (int)($t['stock'] ?? 0));
        $stmtInsert->execute([$productoId, $talle, $stock]);
    }
}

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true) ?? [];

$request_uri = $_SERVER['REQUEST_URI'];
$script_name = $_SERVER['SCRIPT_NAME'];
$path_info = str_replace($script_name, '', $request_uri);
$path_info = trim($path_info, '/');
$segments = explode('/', $path_info);
$endpoint = $segments[0] ?? '';
$param = $segments[1] ?? null;

// ==========================================
// AUTENTICACIÓN DE ADMIN (sesión PHP del lado del servidor)
// ==========================================
if ($endpoint === 'auth') {
    try {
        if ($method === 'POST' && $param === 'login') {
            $stmt = $pdo->query('SELECT valor FROM shop_configuracion WHERE clave = "admin_auth" LIMIT 1');
            $row = $stmt->fetch();
            $provided = (string)($input['password'] ?? '');
            $valid = false;

            if ($row && !empty($row['valor'])) {
                $authData = json_decode($row['valor'], true);
                $valid = isset($authData['password_hash']) && password_verify($provided, $authData['password_hash']);
            } else {
                // Sin contraseña configurada todavía: clave temporal de arranque
                $valid = $provided === 'admin1234';
            }

            if ($valid) {
                session_regenerate_id(true);
                $_SESSION['is_admin'] = true;
                echo json_encode(["success" => true]);
            } else {
                http_response_code(401);
                echo json_encode(["error" => "Contraseña incorrecta"]);
            }
        }
        elseif ($method === 'POST' && $param === 'logout') {
            $_SESSION = [];
            session_destroy();
            echo json_encode(["success" => true]);
        }
        elseif ($method === 'GET' && $param === 'check') {
            echo json_encode(["is_admin" => !empty($_SESSION['is_admin'])]);
        }
        elseif ($method === 'POST' && $param === 'change-password') {
            if (empty($_SESSION['is_admin'])) {
                http_response_code(403);
                echo json_encode(["error" => "No autenticado"]);
                exit;
            }
            $current = (string)($input['current_password'] ?? '');
            $newPassword = (string)($input['new_password'] ?? '');

            $stmt = $pdo->query('SELECT valor FROM shop_configuracion WHERE clave = "admin_auth" LIMIT 1');
            $row = $stmt->fetch();
            $validCurrent = false;
            if ($row && !empty($row['valor'])) {
                $authData = json_decode($row['valor'], true);
                $validCurrent = isset($authData['password_hash']) && password_verify($current, $authData['password_hash']);
            } else {
                $validCurrent = $current === 'admin1234';
            }

            if (!$validCurrent) {
                http_response_code(401);
                echo json_encode(["error" => "Contraseña actual incorrecta"]);
                exit;
            }
            if (strlen($newPassword) < 4) {
                http_response_code(400);
                echo json_encode(["error" => "La nueva contraseña debe tener al menos 4 caracteres"]);
                exit;
            }

            $hash = password_hash($newPassword, PASSWORD_DEFAULT);
            $jsonString = json_encode(["password_hash" => $hash]);
            $stmt = $pdo->prepare('INSERT INTO shop_configuracion (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)');
            $stmt->execute(["admin_auth", $jsonString]);
            echo json_encode(["message" => "Contraseña actualizada"]);
        }
        else {
            http_response_code(404);
            echo json_encode(["error" => "Endpoint de auth no mapeado"]);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(["error" => $e->getMessage()]);
    }
}

// ==========================================
// PRODUCTOS
// ==========================================
elseif ($endpoint === 'productos') {
    try {
        if ($method === 'GET') {
            $stmt = $pdo->query('SELECT id, nombre, marca, modelo, categoria, COALESCE(usa_talles, 0) as usa_talles, descripcion, precio, COALESCE(stock, 0) as stock, foto_url FROM shop_productos ORDER BY id DESC');
            $productos = $stmt->fetchAll();

            $stmtTalles = $pdo->prepare('SELECT talle, stock FROM shop_producto_talles WHERE producto_id = ? ORDER BY id ASC');
            foreach ($productos as &$producto) {
                if ((int)$producto['usa_talles'] === 1) {
                    $stmtTalles->execute([$producto['id']]);
                    $producto['talles'] = $stmtTalles->fetchAll();
                } else {
                    $producto['talles'] = [];
                }
            }
            echo json_encode($productos);
        }
        elseif ($method === 'POST') {
            requireAdmin();
            $pdo->beginTransaction();
            $stmt = $pdo->prepare('INSERT INTO shop_productos (nombre, marca, modelo, categoria, usa_talles, descripcion, precio, stock, foto_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $usaTalles = !empty($input['usa_talles']) ? 1 : 0;
            $stmt->execute([
                $input['nombre'], $input['marca'], $input['modelo'], $input['categoria'] ?? null, $usaTalles,
                $input['descripcion'], $input['precio'], $input['stock'] ?? 0, $input['foto_url']
            ]);
            $productoId = $pdo->lastInsertId();
            guardarTalles($pdo, $productoId, $usaTalles, $input['talles'] ?? []);
            $pdo->commit();
            echo json_encode(["id" => $productoId, "message" => "Producto guardado"]);
        }
        elseif ($method === 'PUT' && $param) {
            requireAdmin();
            $pdo->beginTransaction();
            $usaTalles = !empty($input['usa_talles']) ? 1 : 0;
            $stmt = $pdo->prepare('UPDATE shop_productos SET nombre=?, marca=?, modelo=?, categoria=?, usa_talles=?, descripcion=?, precio=?, stock=?, foto_url=? WHERE id=?');
            $stmt->execute([
                $input['nombre'], $input['marca'], $input['modelo'], $input['categoria'] ?? null, $usaTalles,
                $input['descripcion'], $input['precio'], $input['stock'] ?? 0, $input['foto_url'], $param
            ]);
            guardarTalles($pdo, $param, $usaTalles, $input['talles'] ?? []);
            $pdo->commit();
            echo json_encode(["message" => "Producto modificado"]);
        }
        elseif ($method === 'DELETE' && $param) {
            requireAdmin();
            $stmt = $pdo->prepare('DELETE FROM shop_productos WHERE id = ?');
            $stmt->execute([$param]);
            echo json_encode(["message" => "Producto eliminado"]);
        }
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        http_response_code(500);
        echo json_encode(["error" => $e->getMessage()]);
    }
}

// ==========================================
// VENTAS (CORREGIDO)
elseif ($endpoint === 'ventas') {
    try {
        if ($method === 'GET') {
            $stmt = $pdo->query('SELECT * FROM shop_ventas ORDER BY fecha_venta DESC');
            $ventas = $stmt->fetchAll();
            
            foreach ($ventas as &$venta) {
                $stmtItems = $pdo->prepare('SELECT vd.cantidad, vd.precio_unitario, vd.talle, p.nombre FROM shop_venta_detalles vd LEFT JOIN shop_productos p ON vd.producto_id = p.id WHERE vd.venta_id = ?');
                $stmtItems->execute([$venta['id']]);
                $venta['items'] = $stmtItems->fetchAll();
                $venta['buyer'] = [
                    "name" => $venta['comprador_nombre'],
                    "phone" => $venta['comprador_telefono'],
                    "address" => $venta['comprador_direccion']
                ];
            }
            echo json_encode($ventas);
        } 
        elseif ($method === 'POST') {
            $pdo->beginTransaction();
            
            $trackingCode = $input['trackingCode'] ?? 'TRK-' . strtoupper(substr(md5(time()), 0, 8));
            
            $stmt = $pdo->prepare('INSERT INTO shop_ventas (tracking_code, comprador_nombre, comprador_direccion, comprador_telefono, estado) VALUES (?, ?, ?, ?, "Confirmando pago")');
            $stmt->execute([
                $trackingCode,
                $input['buyer']['name'] ?? '',
                $input['buyer']['address'] ?? '',
                $input['buyer']['phone'] ?? ''
            ]);
            $ventaId = $pdo->lastInsertId();

            $stmtDetail = $pdo->prepare('INSERT INTO shop_venta_detalles (venta_id, producto_id, precio_unitario, cantidad, talle) VALUES (?, ?, ?, ?, ?)');
            $stmtStock = $pdo->prepare('SELECT stock FROM shop_productos WHERE id = ? FOR UPDATE');
            $stmtUpdateStock = $pdo->prepare('UPDATE shop_productos SET stock = ? WHERE id = ?');
            $stmtTalleStock = $pdo->prepare('SELECT stock FROM shop_producto_talles WHERE producto_id = ? AND talle = ? FOR UPDATE');
            $stmtUpdateTalleStock = $pdo->prepare('UPDATE shop_producto_talles SET stock = ? WHERE producto_id = ? AND talle = ?');

            foreach ($input['items'] as $item) {
                $productId = $item['id'] ?? $item['producto_id'] ?? null;
                $price = $item['precio'] ?? $item['price'] ?? $item['precio_unitario'] ?? 0;
                $quantity = $item['qty'] ?? $item['cantidad'] ?? $item['quantity'] ?? 1;
                $talle = trim($item['talle'] ?? '') ?: null;

                if ($productId === null) {
                    throw new Exception('ID de producto faltante en el carrito');
                }
                if ($quantity <= 0) {
                    throw new Exception('Cantidad inválida en el carrito');
                }

                if ($talle !== null) {
                    $stmtTalleStock->execute([$productId, $talle]);
                    $talleRow = $stmtTalleStock->fetch();
                    if (!$talleRow) {
                        throw new Exception('Talle no encontrado para el producto: ' . $productId . ' (' . $talle . ')');
                    }
                    if ($talleRow['stock'] < $quantity) {
                        throw new Exception('Stock insuficiente para el talle ' . $talle . ' del producto: ' . $productId);
                    }
                    $stmtUpdateTalleStock->execute([$talleRow['stock'] - $quantity, $productId, $talle]);
                } else {
                    $stmtStock->execute([$productId]);
                    $stockRow = $stmtStock->fetch();
                    if (!$stockRow) {
                        throw new Exception('Producto no encontrado: ' . $productId);
                    }
                    if ($stockRow['stock'] < $quantity) {
                        throw new Exception('Stock insuficiente para el producto: ' . $productId);
                    }
                    $stmtUpdateStock->execute([$stockRow['stock'] - $quantity, $productId]);
                }

                $stmtDetail->execute([
                    $ventaId,
                    $productId,
                    $price,
                    $quantity,
                    $talle
                ]);
            }

            $pdo->commit();
            echo json_encode(["success" => true, "trackingCode" => $trackingCode]);
        } 
        elseif ($method === 'PUT' && $param) {
            requireAdmin();
            $stmt = $pdo->prepare('UPDATE shop_ventas SET estado = ? WHERE tracking_code = ?');
            $stmt->execute([$input['status'], $param]);
            echo json_encode(["message" => "Tracking actualizado"]);
        }
        elseif ($method === 'DELETE' && $param) {
            requireAdmin();
            $stmtVenta = $pdo->prepare('SELECT id, estado FROM shop_ventas WHERE tracking_code = ? LIMIT 1');
            $stmtVenta->execute([$param]);
            $venta = $stmtVenta->fetch();
            if (!$venta) {
                http_response_code(404);
                echo json_encode(["error" => "Orden no encontrada"]);
                exit;
            }

            // Si el pedido ya fue entregado, el stock ya se descontó definitivamente: no se restaura.
            if ($venta['estado'] !== 'Recibido') {
                $stmtItems = $pdo->prepare('SELECT producto_id, cantidad, talle FROM shop_venta_detalles WHERE venta_id = ?');
                $stmtItems->execute([$venta['id']]);
                $items = $stmtItems->fetchAll();

                $stmtUpdateStock = $pdo->prepare('UPDATE shop_productos SET stock = stock + ? WHERE id = ?');
                $stmtUpdateTalleStock = $pdo->prepare('UPDATE shop_producto_talles SET stock = stock + ? WHERE producto_id = ? AND talle = ?');
                foreach ($items as $item) {
                    if (!empty($item['talle'])) {
                        $stmtUpdateTalleStock->execute([$item['cantidad'], $item['producto_id'], $item['talle']]);
                    } else {
                        $stmtUpdateStock->execute([$item['cantidad'], $item['producto_id']]);
                    }
                }
            }

            $pdo->prepare('DELETE FROM shop_venta_detalles WHERE venta_id = ?')->execute([$venta['id']]);
            $pdo->prepare('DELETE FROM shop_ventas WHERE id = ?')->execute([$venta['id']]);
            echo json_encode(["message" => "Orden eliminada"]);
        }
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        http_response_code(500);
        echo json_encode(["error" => $e->getMessage()]);
    }
}

// ==========================================
// BANNER
elseif ($endpoint === 'config' && $param === 'banner') {
    try {
        if ($method === 'GET') {
            $stmt = $pdo->query('SELECT valor FROM shop_configuracion WHERE clave = "banner" LIMIT 1');
            $row = $stmt->fetch();
            if ($row && !empty($row['valor'])) {
                $banner = json_decode($row['valor'], true);
                if (is_array($banner)) {
                    echo json_encode($banner);
                } else {
                    echo json_encode(["text" => "MDRN // MODO DIABLO ACTIVE", "color" => "#ffffff"]);
                }
            } else {
                echo json_encode(["text" => "MDRN // MODO DIABLO ACTIVE", "color" => "#ffffff"]);
            }
        } 
        elseif ($method === 'POST') {
            requireAdmin();
            $jsonString = json_encode(["text" => $input['text'] ?? '', "color" => $input['color'] ?? '#ffffff']);
            $stmt = $pdo->prepare('INSERT INTO shop_configuracion (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)');
            $stmt->execute(["banner", $jsonString]);
            echo json_encode(["message" => "Banner guardado"]);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(["error" => $e->getMessage()]);
    }
}

// ==========================================
// PAGO / CONFIGURACIÓN DE CUENTA BANCARIA
elseif ($endpoint === 'config' && $param === 'payment') {
    try {
        if ($method === 'GET') {
            $stmt = $pdo->query('SELECT valor FROM shop_configuracion WHERE clave = "payment" LIMIT 1');
            $row = $stmt->fetch();
            if ($row && !empty($row['valor'])) {
                $payment = json_decode($row['valor'], true);
                if (is_array($payment)) {
                    echo json_encode($payment);
                } else {
                    echo json_encode(["bank_account" => "", "note" => ""]);
                }
            } else {
                echo json_encode(["bank_account" => "", "note" => ""]);
            }
        } 
        elseif ($method === 'POST') {
            requireAdmin();
            $jsonString = json_encode(["bank_account" => $input['bank_account'] ?? '', "note" => $input['note'] ?? '']);
            $stmt = $pdo->prepare('INSERT INTO shop_configuracion (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)');
            $stmt->execute(["payment", $jsonString]);
            echo json_encode(["message" => "Datos de pago guardados"]);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(["error" => $e->getMessage()]);
    }
} else {
    http_response_code(404);
    echo json_encode(["error" => "Endpoint no mapeado"]);
}
?>