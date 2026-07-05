<?php
$siteUrl = 'https://mainrugs.site';

function mr_abs_url($path, $siteUrl) {
    $path = trim(explode(',', (string) $path)[0] ?? '');
    if ($path === '') return $siteUrl . '/main2.png';
    if (preg_match('#^https?://#i', $path)) return $path;
    return rtrim($siteUrl, '/') . '/' . ltrim($path, '/');
}

// Fetch de productos del lado del servidor: permite que Google indexe el
// catálogo real en el HTML (sin esto, los productos solo existen tras un
// fetch() por JS y el crawler puede no verlos) y alimenta los datos
// estructurados (JSON-LD) para rich snippets de precio/stock.
$productosSEO = [];
try {
    $dbConfig = require __DIR__ . '/db-config.php';
    $pdo = new PDO("mysql:host={$dbConfig['host']};dbname={$dbConfig['db']};charset={$dbConfig['charset']}", $dbConfig['user'], $dbConfig['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $stmt = $pdo->query('SELECT id, nombre, marca, modelo, categoria, descripcion, precio, COALESCE(stock, 0) as stock, foto_url FROM shop_productos ORDER BY id DESC');
    $productosSEO = $stmt->fetchAll();
} catch (\Throwable $e) {
    $productosSEO = [];
}

$metaTitle = 'Main Rugs | Alfombras y Championes Online en Uruguay';
$metaDescription = 'Comprá alfombras y championes online en Main Rugs: variedad de diseños, talles y estilos, con envíos a todo Uruguay. Hacé tu pedido y seguilo con nuestro tracking.';
$ogImage = $siteUrl . '/main2.png';

$assetVersion = @filemtime(__DIR__ . '/styles.css') ?: time();
$scriptVersion = @filemtime(__DIR__ . '/script.js') ?: time();
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars($metaTitle); ?></title>
    <meta name="description" content="<?php echo htmlspecialchars($metaDescription); ?>">
    <meta name="keywords" content="alfombras uruguay, alfombras online, comprar alfombras, championes uruguay, championes online, comprar championes, zapatillas uruguay, tienda de alfombras y championes, main rugs">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="<?php echo htmlspecialchars($siteUrl); ?>/">

    <!-- Open Graph / Facebook / WhatsApp -->
    <meta property="og:type" content="website">
    <meta property="og:locale" content="es_UY">
    <meta property="og:url" content="<?php echo htmlspecialchars($siteUrl); ?>/">
    <meta property="og:site_name" content="Main Rugs">
    <meta property="og:title" content="<?php echo htmlspecialchars($metaTitle); ?>">
    <meta property="og:description" content="<?php echo htmlspecialchars($metaDescription); ?>">
    <meta property="og:image" content="<?php echo htmlspecialchars($ogImage); ?>">

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="<?php echo htmlspecialchars($metaTitle); ?>">
    <meta name="twitter:description" content="<?php echo htmlspecialchars($metaDescription); ?>">
    <meta name="twitter:image" content="<?php echo htmlspecialchars($ogImage); ?>">

    <link rel="icon" type="image/png" href="main1.png">
    <link rel="stylesheet" href="styles.css?v=<?php echo $assetVersion; ?>">
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap" rel="stylesheet">

    <!-- JSON-LD: Organization -->
    <script type="application/ld+json">
    {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "Main Rugs",
        "description": "Tienda online de alfombras y championes con envíos a todo Uruguay.",
        "url": "<?php echo $siteUrl; ?>/",
        "logo": "<?php echo $ogImage; ?>",
        "areaServed": "UY"
    }
    </script>

    <!-- JSON-LD: WebSite -->
    <script type="application/ld+json">
    {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "name": "Main Rugs",
        "url": "<?php echo $siteUrl; ?>/"
    }
    </script>

    <?php if (!empty($productosSEO)): ?>
    <!-- JSON-LD: Catálogo de productos -->
    <script type="application/ld+json">
    {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "itemListElement": [
            <?php foreach ($productosSEO as $i => $p): ?>
            {
                "@type": "ListItem",
                "position": <?php echo $i + 1; ?>,
                "item": {
                    "@type": "Product",
                    "name": <?php echo json_encode((string) $p['nombre'], JSON_UNESCAPED_UNICODE); ?>,
                    "description": <?php echo json_encode((string) $p['descripcion'], JSON_UNESCAPED_UNICODE); ?>,
                    "image": <?php echo json_encode(mr_abs_url($p['foto_url'], $siteUrl), JSON_UNESCAPED_UNICODE); ?>,
                    "brand": <?php echo json_encode((string) ($p['marca'] ?: 'Main Rugs'), JSON_UNESCAPED_UNICODE); ?>,
                    "url": <?php echo json_encode($siteUrl . '/#producto-' . $p['id'], JSON_UNESCAPED_UNICODE); ?>,
                    "offers": {
                        "@type": "Offer",
                        "url": <?php echo json_encode($siteUrl . '/#producto-' . $p['id'], JSON_UNESCAPED_UNICODE); ?>,
                        "priceCurrency": "UYU",
                        "price": <?php echo json_encode((string) $p['precio'], JSON_UNESCAPED_UNICODE); ?>,
                        "availability": "https://schema.org/<?php echo ((int) $p['stock'] > 0) ? 'InStock' : 'OutOfStock'; ?>"
                    }
                }
            }<?php echo ($i < count($productosSEO) - 1) ? ',' : ''; ?>
            <?php endforeach; ?>
        ]
    }
    </script>
    <?php endif; ?>
</head>
<body>
    <div id="banner-promo" class="banner-promo">CARGANDO PLAYLIST DE OFERTAS...</div>

    <header class="header">
        <div class="container header-flex">
            <h1 class="logo" onclick="location.reload();">MAIN RUGS</h1>
            <img src="main2.png" alt="Main Rugs - Alfombras online en Uruguay" class="header-logo">
            <nav class="nav">
                <button id="cart-button" class="btn-cart">CARRO (0)</button>
            </nav>
        </div>
    </header>

    <main class="container" style="margin-top: 40px;">
        <section id="tracking" class="section-tracking" style="border-bottom: 1px solid var(--border); margin-bottom: 30px; padding-bottom: 20px;">
            <h2 style="text-transform: uppercase; font-size: 16px; margin-bottom: 12px;">TRACKING DE PEDIDO</h2>
            <div class="tracking-form">
                <input type="text" id="tracking-code" placeholder="CÓDIGO DE SEGUIMIENTO">
                <button id="check-status">BUSCAR</button>
            </div>
            <div id="status-result" class="status-result"></div>
        </section>

        <section id="products" class="section-products" style="margin-top: 30px;">
            <h2 style="text-transform: uppercase; font-size: 16px; margin: 20px 0 12px;">Catálogo de Alfombras y Championes</h2>
            <input type="text" class="search-centered" placeholder="BUSCAR PRODUCTOS...">
            <div id="product-list" class="grid-products">
                <?php foreach ($productosSEO as $p): ?>
                <div class="product" id="producto-<?php echo (int) $p['id']; ?>">
                    <img src="<?php echo htmlspecialchars(mr_abs_url($p['foto_url'], $siteUrl)); ?>" alt="<?php echo htmlspecialchars($p['nombre']); ?>">
                    <h3><?php echo htmlspecialchars($p['nombre']); ?></h3>
                    <div class="meta"><?php echo htmlspecialchars($p['marca']); ?> // <?php echo htmlspecialchars($p['modelo']); ?> · STOCK: <?php echo (int) $p['stock']; ?></div>
                    <p style="font-size: 13px; color: var(--text-secondary);"><?php echo htmlspecialchars($p['descripcion']); ?></p>
                    <div class="price">$<?php echo htmlspecialchars($p['precio']); ?></div>
                </div>
                <?php endforeach; ?>
            </div>
        </section>

        <section id="cart" class="section-cart" style="display: none;">
            <h2 style="text-transform: uppercase; margin-bottom: 20px;margin-top: 20px;">TU CARRITO</h2>
            <div id="cart-items" class="grid-cart"></div>
            <div class="total">TOTAL: $<span id="total">0.00</span></div>
            <div style="display: flex; gap: 15px; margin-top: 20px;">
                <button id="back-to-products" class="btn-secondary" style="flex: 1;">VOLVER</button>
                <button id="checkout" class="btn-primary" style="flex: 1;">IR AL PAGO</button>
            </div>

            <section id="payment-info" class="section-payment-info" style="margin-top: 40px;">
                <h2 style="text-transform: uppercase; margin-bottom: 20px; font-size: 18px;">INSTRUCCIONES DE PAGO</h2>
                <div class="payment-card">
                    <p id="payment-account" style="font-weight: 700; margin-bottom: 10px;">CARGANDO DATOS DE PAGO...</p>
                    <p id="payment-note" style="color: var(--text-secondary);">Aquí aparecerá la cuenta bancaria y las instrucciones para transferir.</p>
                </div>
            </section>
        </section>

        <section id="checkout-form" class="section-checkout" style="display: none;">
            <h2 style="text-transform: uppercase; margin-bottom: 20px;; margin-top: 20px">DATOS DE DESPACHO</h2>
            <div class="payment-checkout" id="checkout-payment-info">
                <p id="checkout-payment-account" style="font-weight: 700; margin-bottom: 10px;">CARGANDO DATOS DE PAGO...</p>
                <p id="checkout-payment-note" style="color: var(--text-secondary);">Aquí aparecerá la cuenta bancaria para pagar antes de confirmar.</p>
            </div>
            <form class="form-checkout">
                <label>Nombre Completo <input type="text" id="name" required></label>
                <label>Dirección de Entrega <input type="text" id="address" required></label>
                <label>Teléfono <input type="tel" id="phone" required></label>
                <div style="display: flex; gap: 15px; margin-top: 20px;">
                    <button id="back-to-cart" class="btn-secondary" style="flex: 1;">VOLVER</button>
                    <button id="confirm-purchase" class="btn-primary" style="flex: 1;">CONFIRMAR ORDEN</button>
                </div>
            </form>
        </section>

    </main>

    <!-- MODAL DE CONFIRMACIÓN DE COMPRA -->
    <div id="order-modal" class="modal-overlay" style="display: none;">
        <div class="modal-content" style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: var(--bg-card); color: var(--text); border: 1px solid var(--border); border-radius: 14px; padding: clamp(18px, 3vw, 32px); max-width: 560px; width: min(92vw, 560px); max-height: 90vh; overflow-y: auto; box-sizing: border-box; box-shadow: 0 16px 50px rgba(0,0,0,0.35); z-index: 9999;">
            <h2 style="text-align: center; text-transform: uppercase; margin-bottom: 18px; color: var(--success); font-size: clamp(20px, 3vw, 26px);">✓ COMPRA CONFIRMADA</h2>
            
            <div style="background: var(--bg-primary); padding: 16px; border-radius: 10px; margin-bottom: 16px; border: 1px solid var(--border);">
                <p style="text-align: center; font-size: 13px; color: var(--text-secondary); margin-bottom: 10px;">CÓDIGO DE SEGUIMIENTO:</p>
                <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: center;">
                    <input type="text" id="modal-tracking-code" readonly style="flex: 1 1 220px; min-width: 0; width: 100%; padding: 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-secondary); color: var(--text); font-weight: 700; font-size: 16px; letter-spacing: 1px; text-align: center;">
                    <button onclick="copyTrackingCode()" style="flex: 0 0 auto; width: 100%; max-width: 140px; padding: 12px 16px; background: var(--bg-card); color: white; border: none; border-radius: 8px; font-weight: 700; cursor: pointer;">COPIAR</button>
                </div>
            </div>
            
            <p id="modal-payment-info" style="background: rgba(255, 215, 0, 0.12); padding: 14px; border-left: 4px solid #ffd700; margin-bottom: 16px; font-size: 13px; color: var(--text); line-height: 1.5;">CARGANDO DATOS DE PAGO...</p>
            
            <div style="text-align: center; display: flex; gap: 12px; flex-direction: column;">
                <button id="modal-whatsapp-btn" onclick="abrirWhatsAppVendedor()" style="padding: 14px; background: #25d366; color: white; border: none; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 15px;">CONTACTAR POR WHATSAPP</button>
                
                <button onclick="cerrarModalOrden()" style="padding: 12px; background: var(--bg-secondary); color: var(--text); border: 1px solid var(--border); border-radius: 8px; font-weight: 700; cursor: pointer;">CERRAR</button>
            </div>
        </div>
    </div>
    
    <!-- FONDO OSCURO DEL MODAL -->
    <div id="modal-overlay" class="modal-overlay" style="display: none; position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(10,10,10,0.95); z-index: 9998;"></div>

    <footer class="footer">
        <div class="container">
            <p>&copy; 2026 MAIN RUGS. ALL RIGHTS RESERVED. <span id="admin-access" class="admin-access-dot">•</span></p>
        </div>
    </footer>

    <script src="script.js?v=<?php echo $scriptVersion; ?>"></script>
</body>
</html>