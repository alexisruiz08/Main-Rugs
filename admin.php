<?php
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
session_start();
$isAdmin = !empty($_SESSION['is_admin']);
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Cache-Control" content="no-store, no-cache, must-revalidate, max-age=0">
    <meta http-equiv="Pragma" content="no-cache">
    <meta http-equiv="Expires" content="0">
    <title>CONTROL // TIENDA ONLINE</title>
    <link rel="icon" type="image/png" href="main1.png">
    <link rel="stylesheet" href="styles.css?v=<?php echo time(); ?>">
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&display=swap" rel="stylesheet">
</head>
<body>
<?php if (!$isAdmin): ?>
    <div class="admin-login-screen">
        <div class="admin-login-box">
            <h1>ACCESO RESTRINGIDO</h1>
            <p>Ingresá la contraseña de administrador para continuar.</p>
            <form id="admin-login-form" autocomplete="off">
                <input type="password" id="admin-login-password" placeholder="Contraseña" required autofocus>
                <button type="submit">INGRESAR</button>
            </form>
            <p id="admin-login-error" class="admin-login-error"></p>
        </div>
    </div>
    <script src="admin-login.js?v=<?php echo time(); ?>"></script>
<?php else: ?>
    <header class="header">
        <div class="container header-flex">
            <h1 class="logo" onclick="window.location.href='admin.php'">CONTROL PANEL</h1>
            <nav class="nav">
                <a href="index.php">VOLVER A TIENDA</a>
                <button type="button" id="admin-logout-btn" class="btn-secondary">CERRAR SESIÓN</button>
            </nav>
        </div>
    </header>

    <main class="container">
        <section id="admin-products" class="section-admin">
            <h2 style="text-transform: uppercase; margin-bottom: 20px; margin-top: 20px; font-size: 24px;">CATÁLOGO</h2>
            <input type="text" id="product-search" class="search-centered" placeholder="FILTRAR PRODUCTOS POR NOMBRE...">
            
            <form id="product-form" class="form-admin">
                <input type="hidden" id="product-id">
                
                <label for="product-name">Nombre del Producto
                    <input type="text" id="product-name" required>
                </label>
                <label for="product-brand">Marca
                    <input type="text" id="product-brand" required>
                </label>
                <label for="product-model">Modelo
                    <input type="text" id="product-model" required>
                </label>
                <label for="product-category">Categoría (opcional)
                    <input type="text" id="product-category" list="category-suggestions" placeholder="Ej: Remeras, Buzos, Championes...">
                    <datalist id="category-suggestions">
                        <option value="Gorros">
                        <option value="Remeras">
                        <option value="Championes">
                        <option value="Buzos">
                        <option value="Camperas">
                    </datalist>
                </label>
                <label for="product-description">Descripción
                    <textarea id="product-description" rows="3" required></textarea>
                </label>
                <label for="product-price">Precio ($)
                    <input type="number" id="product-price" step="0.01" min="0" required>
                </label>
                <label for="product-stock">Stock disponible
                    <input type="number" id="product-stock" step="1" min="0" value="0" required>
                </label>

                <label style="margin-top: 20px; display: flex; align-items: center; gap: 8px; font-weight: 700; color: var(--text-secondary); cursor: pointer;">
                    <input type="checkbox" id="product-usa-talles" style="width: auto; margin: 0;">
                    ¿Este producto usa talles? (remeras, buzos, camperas, championes, gorros, etc.)
                </label>
                <div id="talles-section" style="display: none; margin-top: 12px;">
                    <div id="talles-list" style="display: flex; flex-direction: column; gap: 8px;"></div>
                    <div style="display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap;">
                        <button type="button" id="add-talle-btn" class="btn-secondary">+ AGREGAR TALLE</button>
                        <button type="button" class="btn-secondary talle-preset" data-preset="S,M,L,XL">S / M / L / XL</button>
                        <button type="button" class="btn-secondary talle-preset" data-preset="36,37,38,39,40,41,42,43">CALZADO 36-43</button>
                    </div>
                </div>

                <label style="margin-top: 20px; font-weight: 700; color: var(--text-secondary);">Fotos del producto (máx. 5, podés combinar archivos subidos y links)</label>
                <input type="file" id="product-photo-files" accept="image/*" multiple style="margin-top: 10px;">
                <p id="photo-counter" style="font-size: 12px; color: var(--text-secondary); margin-top: 8px;">0/5 fotos seleccionadas</p>
                <label style="margin-top: 15px; font-size: 11px; color: var(--text-secondary); text-transform: uppercase;">O pegá links de fotos</label>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 10px;">
                    <input type="url" id="product-photo-1" placeholder="Link foto 1" class="photo-url-input">
                    <input type="url" id="product-photo-2" placeholder="Link foto 2" class="photo-url-input">
                    <input type="url" id="product-photo-3" placeholder="Link foto 3" class="photo-url-input">
                    <input type="url" id="product-photo-4" placeholder="Link foto 4" class="photo-url-input">
                    <input type="url" id="product-photo-5" placeholder="Link foto 5" class="photo-url-input">
                </div>

                <div style="display: flex; gap: 15px; margin-top: 30px;">
                    <button type="submit" id="save-product" style="flex: 2;">GUARDAR EN SERVIDOR</button>
                    <button type="button" id="delete-product" class="btn-danger" style="flex: 1;">ELIMINAR</button>
                </div>
            </form>

            <h3 style="margin-top: 40px; text-transform: uppercase;">PRODUCTOS ACTIVOS EN BD</h3>
            <div id="admin-product-list" class="grid-products"></div>
        </section>

        <section id="banner-edit" class="section-admin" style="border-top: 1px solid var(--border); margin-top: 50px; padding-top: 50px;">
            <h2 style="text-transform: uppercase; font-size: 24px; margin-bottom: 25px;">BANNER GLOBAL // LIVE</h2>
            <form id="banner-form" class="form-admin">
                <label for="banner-text">Texto Promocional
                    <input type="text" id="banner-text">
                </label>
                <label for="banner-color">Color de Fondo (Hex)
                    <input type="color" id="banner-color" value="#ffffff">
                </label>
                <button type="button" id="save-banner" style="width: 100%; margin-top: 10px;">SINCRONIZAR BANNER</button>
            </form>
        </section>

        <section id="payment-edit" class="section-admin" style="border-top: 1px solid var(--border); margin-top: 50px; padding-top: 50px;">
            <h2 style="text-transform: uppercase; font-size: 24px; margin-bottom: 25px;">PAGO / CUENTA BANCARIA</h2>
            <form id="payment-form" class="form-admin">
                <label for="bank-account">Número de Cuenta
                    <input type="text" id="bank-account">
                </label>
                <label for="payment-note">Instrucciones de Pago
                    <input type="text" id="payment-note" placeholder="Ej: Transferencia a nombre de...">
                </label>
                <button type="button" id="save-payment" style="width: 100%; margin-top: 10px;">GUARDAR DATOS DE PAGO</button>
            </form>
        </section>
        
         <section id="admin-password-section" class="section-admin" style="border-top: 1px solid var(--border); margin-top: 50px; padding-top: 50px;">
            <h2 style="text-transform: uppercase; font-size: 24px; margin-bottom: 20px;">CAMBIAR CONTRASEÑA DE ADMIN</h2>
            <form id="admin-password-form" class="form-admin">
                <label for="admin-current-password">Contraseña actual
                    <input type="password" id="admin-current-password" required>
                </label>
                <label for="admin-new-password">Nueva contraseña
                    <input type="password" id="admin-new-password" required>
                </label>
                <label for="admin-confirm-password">Confirmar nueva contraseña
                    <input type="password" id="admin-confirm-password" required>
                </label>
                <button type="button" id="save-admin-password" style="width: 100%; margin-top: 10px;">CAMBIAR CONTRASEÑA</button>
            </form>
        </section>

        <section id="sales-summary-section" class="section-admin" style="border-top: 1px solid var(--border); margin-top: 50px; padding-top: 50px;">
            <h2 style="text-transform: uppercase; font-size: 24px; margin-bottom: 20px;">RESUMEN DE VENTAS POR MES</h2>
            <div id="sales-summary-list" class="grid-orders"></div>
        </section>

        <section id="orders" class="section-orders" style="border-top: 1px solid var(--border); margin-top: 50px; padding-top: 50px;">
            <h2 style="text-transform: uppercase; font-size: 24px;">VENTAS PENDIENTES <span id="pending-count" style="color: var(--text-secondary);">(0)</span></h2>
            <div id="order-list" class="grid-orders"></div>
        </section>

        <section id="sales-history" class="section-orders" style="border-top: 1px solid var(--border); margin-top: 50px; padding-top: 50px;">
            <h2 style="text-transform: uppercase; font-size: 24px;">HISTORIAL ENTREGADOS</h2>
            <div id="history-list" class="grid-orders"></div>
        </section>
    </main>

    <footer class="footer">
        <div class="container">
            <p>&copy; 2026 MAIN RUGS. ALL RIGHTS RESERVED.</p>
        </div>
    </footer>

    <script src="admin.js?v=<?php echo time(); ?>"></script>
<?php endif; ?>
</body>
</html>