// admin.js
document.addEventListener('DOMContentLoaded', () => {
    // Conexión interna y relativa al motor PHP propio
    const CONFIG_API_URL = './api.php';

    let products = [];
    const darkMode = localStorage.getItem('darkMode') === 'true';

    function renderTalles(talles = []) {
        const list = document.getElementById('talles-list');
        if (!list) return;
        list.innerHTML = '';
        if (talles.length === 0) {
            addTalleRow();
        } else {
            talles.forEach(t => addTalleRow(t.talle, t.stock));
        }
    }

    function addTalleRow(talle = '', stock = '') {
        const list = document.getElementById('talles-list');
        if (!list) return;
        const row = document.createElement('div');
        row.className = 'talle-row';
        row.innerHTML = `
            <input type="text" class="talle-nombre" placeholder="Talle (ej: M)" value="${talle}">
            <input type="number" class="talle-stock" placeholder="Stock" min="0" step="1" value="${stock}">
            <button type="button" class="btn-danger remove-talle-btn">X</button>
        `;
        row.querySelector('.remove-talle-btn').addEventListener('click', () => row.remove());
        list.appendChild(row);
    }

    function getTallesFromForm() {
        return Array.from(document.querySelectorAll('#talles-list .talle-row')).map(row => ({
            talle: row.querySelector('.talle-nombre').value.trim(),
            stock: parseInt(row.querySelector('.talle-stock').value, 10) || 0
        })).filter(t => t.talle !== '');
    }

    function updatePhotoCounter() {
        const fileInput = document.getElementById('product-photo-files');
        const fileCount = fileInput?.files.length || 0;
        let linkCount = 0;
        for (let i = 1; i <= 5; i++) {
            if (document.getElementById(`product-photo-${i}`)?.value.trim()) linkCount++;
        }
        const total = fileCount + linkCount;
        const counterEl = document.getElementById('photo-counter');
        if (counterEl) counterEl.textContent = `${total}/5 fotos seleccionadas`;
        return { fileCount, linkCount, total };
    }

    async function subirFotos(files) {
        const urls = [];
        for (const file of files) {
            const formData = new FormData();
            formData.append('foto', file);
            const res = await fetch('./upload.php', { method: 'POST', body: formData });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.error || 'Error al subir una foto');
            }
            urls.push(data.url);
        }
        return urls;
    }

    document.getElementById('product-usa-talles')?.addEventListener('change', (e) => {
        const section = document.getElementById('talles-section');
        if (!section) return;
        section.style.display = e.target.checked ? 'block' : 'none';
        if (e.target.checked && document.querySelectorAll('#talles-list .talle-row').length === 0) {
            addTalleRow();
        }
    });

    document.getElementById('add-talle-btn')?.addEventListener('click', () => addTalleRow());

    document.querySelectorAll('.talle-preset').forEach(btn => {
        btn.addEventListener('click', () => {
            const preset = btn.dataset.preset.split(',');
            const list = document.getElementById('talles-list');
            if (list) list.innerHTML = '';
            preset.forEach(t => addTalleRow(t, 0));
        });
    });

    document.getElementById('product-photo-files')?.addEventListener('change', () => {
        const { linkCount, total } = updatePhotoCounter();
        if (total > 5) {
            alert(`Como máximo podés tener 5 fotos combinando archivos y links. Ya tenés ${linkCount} link(s) cargado(s): elegí como máximo ${Math.max(0, 5 - linkCount)} archivo(s).`);
            const input = document.getElementById('product-photo-files');
            input.value = '';
            updatePhotoCounter();
        }
    });

    for (let i = 1; i <= 5; i++) {
        document.getElementById(`product-photo-${i}`)?.addEventListener('input', () => {
            const { total } = updatePhotoCounter();
            if (total > 5) alert('Llegaste al máximo de 5 fotos combinando archivos y links.');
        });
    }

    if (darkMode) document.body.classList.add('dark-mode');

    async function init() {
        await cargarBannerAdmin();
        await cargarPaymentInfo();
        await cargarProductosAdmin();
        await cargarVentasAdmin();
    }

    async function cargarBannerAdmin() {
        try {
            const res = await fetch(`${CONFIG_API_URL}/config/banner`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const banner = await res.json();
            document.getElementById('banner-text').value = banner.text || '';
            document.getElementById('banner-color').value = banner.color || '#ffffff';
        } catch (e) { console.error("Error al pedir banner", e); }
    }

    async function cargarProductosAdmin(filter = '') {
        const productList = document.getElementById('admin-product-list');
        if (!productList) return;
        productList.innerHTML = '';
        try {
            const res = await fetch(`${CONFIG_API_URL}/productos`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            products = await res.json();
            const filtered = products.filter(p => p.nombre.toLowerCase().includes(filter.toLowerCase()));
            
            filtered.forEach((product) => {
                const div = document.createElement('div');
                div.className = 'product';
                const placeholderSvg = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22180%22%3E%3Crect width=%22200%22 height=%22180%22 fill=%22%23222%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-family=%22Arial%22 font-size=%2214%22 fill=%22%23888%22 text-anchor=%22middle%22 dominant-baseline=%22middle%22%3ENo Image%3C/text%3E%3C/svg%3E';
                const tallesInfo = Number(product.usa_talles) ? ` · TALLES: ${(product.talles || []).map(t => `${t.talle}(${t.stock})`).join(', ') || 'sin cargar'}` : '';
                div.innerHTML = `
                    <img src="${product.foto_url}" alt="${product.nombre}" style="height: 180px; object-fit: cover;" data-fallback="${placeholderSvg}">
                    <h3>${product.nombre}</h3>
                    <div class="meta">$${product.precio} · STOCK: ${product.stock ?? 0}${product.categoria ? ` · ${product.categoria}` : ''}${tallesInfo}</div>
                `;
                const button = document.createElement('button');
                button.type = 'button';
                button.style.width = '100%';
                button.style.marginTop = 'auto';
                button.textContent = 'SELECCIONAR';
                button.addEventListener('click', () => {
                    console.log('Editando producto ID:', product.id);
                    editProduct(product.id);
                });
                div.appendChild(button);
                div.querySelectorAll('img').forEach(img => {
                    img.onerror = function() {
                        this.src = this.dataset.fallback || placeholderSvg;
                    };
                });
                productList.appendChild(div);
            });
        } catch (e) { console.error("Error al cargar productos en panel", e); }
    }

    window.editProduct = (id) => {
        console.log('editProduct llamado con ID:', id);
        const prod = products.find(p => Number(p.id) === Number(id));
        if (!prod) {
            console.error('Producto no encontrado con ID:', id, 'Productos disponibles:', products);
            return alert('No se encontró el producto para editar.');
        }
        console.log('Producto encontrado:', prod);
        document.getElementById('product-id').value = prod.id;
        
        // Dividir URLs en campos individuales
        const photoUrls = String(prod.foto_url ?? '').split(/\s*[;,|]\s*/).filter(Boolean);
        for (let i = 1; i <= 5; i++) {
            document.getElementById(`product-photo-${i}`).value = photoUrls[i - 1] || '';
        }
        
        document.getElementById('product-name').value = prod.nombre;
        document.getElementById('product-brand').value = prod.marca;
        document.getElementById('product-model').value = prod.modelo;
        document.getElementById('product-category').value = prod.categoria ?? '';
        document.getElementById('product-description').value = prod.descripcion;
        document.getElementById('product-price').value = prod.precio;
        document.getElementById('product-stock').value = prod.stock ?? 0;

        const usaTalles = !!Number(prod.usa_talles);
        document.getElementById('product-usa-talles').checked = usaTalles;
        document.getElementById('talles-section').style.display = usaTalles ? 'block' : 'none';
        renderTalles(usaTalles ? (prod.talles || []) : []);

        const fileInput = document.getElementById('product-photo-files');
        if (fileInput) fileInput.value = '';
        updatePhotoCounter();
        console.log('Formulario rellenado exitosamente');
    };

    document.getElementById('save-product')?.addEventListener('click', async (e) => {
        e.preventDefault();
        const id = document.getElementById('product-id').value;

        // Links de fotos cargados manualmente
        const linkUrls = [];
        for (let i = 1; i <= 5; i++) {
            const url = document.getElementById(`product-photo-${i}`).value.trim();
            if (url) linkUrls.push(url);
        }
        const fileInput = document.getElementById('product-photo-files');
        const files = Array.from(fileInput?.files || []);

        if (files.length + linkUrls.length > 5) {
            return alert('No podés superar las 5 fotos combinando archivos subidos y links.');
        }
        if (files.length + linkUrls.length === 0) {
            return alert('AGREGA AL MENOS UNA FOTO (archivo o link)');
        }

        const usaTalles = document.getElementById('product-usa-talles').checked;
        const talles = usaTalles ? getTallesFromForm() : [];
        if (usaTalles && talles.length === 0) {
            return alert('Agregá al menos un talle con su stock, o desmarcá "¿Este producto usa talles?".');
        }

        const payload = {
            nombre: document.getElementById('product-name').value.trim(),
            marca: document.getElementById('product-brand').value.trim(),
            modelo: document.getElementById('product-model').value.trim(),
            categoria: document.getElementById('product-category').value.trim(),
            descripcion: document.getElementById('product-description').value.trim(),
            precio: parseFloat(document.getElementById('product-price').value),
            stock: parseInt(document.getElementById('product-stock').value, 10) || 0,
            usa_talles: usaTalles,
            talles: talles
        };

        if (!payload.nombre || isNaN(payload.precio) || payload.precio <= 0 || payload.stock < 0) {
            return alert('DATOS INVÁLIDOS');
        }

        const saveBtn = document.getElementById('save-product');
        const originalText = saveBtn.textContent;
        saveBtn.disabled = true;

        try {
            let uploadedUrls = [];
            if (files.length) {
                saveBtn.textContent = 'SUBIENDO FOTOS...';
                uploadedUrls = await subirFotos(files);
            }
            payload.foto_url = [...uploadedUrls, ...linkUrls].slice(0, 5).join(', ');

            saveBtn.textContent = 'GUARDANDO...';
            const url = id === '' ? `${CONFIG_API_URL}/productos` : `${CONFIG_API_URL}/productos/${id}`;
            const method = id === '' ? 'POST' : 'PUT';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                alert('PRODUCTO GUARDADO EXITOSAMENTE.');
                clearForm();
                await cargarProductosAdmin();
            } else {
                const errorData = await res.json().catch(() => ({}));
                alert(`Error al guardar: ${errorData.error || res.statusText}`);
            }
        } catch (err) {
            console.error("Error guardando producto", err);
            alert(`Error: ${err.message}`);
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = originalText;
        }
    });

    document.getElementById('delete-product')?.addEventListener('click', async (e) => {
        e.preventDefault();
        const id = document.getElementById('product-id').value;
        if (id !== '' && confirm('¿ELIMINAR PRODUCTO DE LA BD CENTRAL?')) {
            await fetch(`${CONFIG_API_URL}/productos/${id}`, { method: 'DELETE' });
            clearForm();
            await cargarProductosAdmin();
        }
    });

    function clearForm() {
        document.getElementById('product-form').reset();
        document.getElementById('product-id').value = '';
        document.getElementById('product-stock').value = '0';
        for (let i = 1; i <= 5; i++) {
            document.getElementById(`product-photo-${i}`).value = '';
        }
        document.getElementById('product-usa-talles').checked = false;
        document.getElementById('talles-section').style.display = 'none';
        document.getElementById('talles-list').innerHTML = '';
        updatePhotoCounter();
    }

    function renderMonthlySalesSummary(orders) {
        const summaryEl = document.getElementById('sales-summary-list');
        if (!summaryEl) return;

        const monthlyTotals = orders.reduce((acc, order) => {
            const date = new Date(order.fecha_venta);
            if (Number.isNaN(date.getTime())) return acc;
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const total = (order.items || []).reduce((sum, item) => sum + (Number(item.precio_unitario || 0) * Number(item.cantidad || 0)), 0);
            acc[key] = (acc[key] || 0) + total;
            return acc;
        }, {});

        const entries = Object.entries(monthlyTotals).sort((a, b) => b[0].localeCompare(a[0]));
        if (!entries.length) {
            summaryEl.innerHTML = '<p style="color: var(--text-secondary);">Aún no hay ventas registradas.</p>';
            return;
        }

        summaryEl.innerHTML = entries.map(([month, total]) => `
            <div style="background: var(--bg-primary); border: 1px solid var(--border); border-radius: 8px; padding: 14px;">
                <strong>${month}</strong>
                <div style="font-size: 18px; margin-top: 6px; color: var(--success);">$${Number(total).toFixed(2)}</div>
            </div>
        `).join('');
    }

    async function cargarVentasAdmin() {
        try {
            const res = await fetch(`${CONFIG_API_URL}/ventas`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const orders = await res.json();

            const orderList = document.getElementById('order-list');
            const historyList = document.getElementById('history-list');
            if (orderList) orderList.innerHTML = '';
            if (historyList) historyList.innerHTML = '';

            const pending = orders.filter(o => o.estado !== 'Recibido');
            const completed = orders.filter(o => o.estado === 'Recibido');
            renderMonthlySalesSummary(orders);

            document.getElementById('pending-count').textContent = `(${pending.length})`;

            pending.forEach((order) => {
                const div = document.createElement('div');
                div.className = 'order';
                div.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                        <h3>ORDEN: ${order.tracking_code}</h3>
                        <button type="button" onclick="deleteOrder('${order.tracking_code}')" title="Eliminar orden" style="background:#ff4d4f; color:white; border:none; border-radius:6px; padding:8px 10px; cursor:pointer;">🗑️</button>
                    </div>
                    <p style="font-size: 12px; margin: 5px 0; color: var(--text-secondary);">CLIENTE: ${order.buyer.name}</p>
                    <p style="font-size: 13px; font-weight:700;">ITEMS: ${order.items.map(i => `${i.nombre}${i.talle ? ` [Talle ${i.talle}]` : ''} (x${i.cantidad})`).join(', ')}</p>
                    <select class="select-status" style="margin-top: 15px;" onchange="updateStatus('${order.tracking_code}', this.value)">
                        <option value="">ESTADO: ${order.estado} (CAMBIAR)</option>
                        <option value="Confirmando pago">Confirmando pago</option>
                        <option value="En preparación">En preparación</option>
                        <option value="Enviado">Enviado</option>
                        <option value="Recibido">Recibido</option>
                    </select>
                `;
                orderList.appendChild(div);
            });

            completed.forEach((order) => {
                const div = document.createElement('div');
                div.className = 'order';
                div.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                        <h3>ORDEN: ${order.tracking_code}</h3>
                        <button type="button" onclick="deleteOrder('${order.tracking_code}')" title="Eliminar orden" style="background:#ff4d4f; color:white; border:none; border-radius:6px; padding:8px 10px; cursor:pointer;">🗑️</button>
                    </div>
                    <p style="font-size: 12px; margin: 5px 0; color: var(--text-secondary);">CLIENTE: ${order.buyer.name}</p>
                    <p style="color: var(--success); font-weight: 700; margin-top: 10px;">ENTREGADO ✓</p>
                    <select class="select-status" style="margin-top: 15px;" onchange="updateStatus('${order.tracking_code}', this.value)">
                        <option value="">DEVOLVER A... (ELEGIR)</option>
                        <option value="Confirmando pago">Confirmando pago</option>
                        <option value="En preparación">En preparación</option>
                        <option value="Enviado">Enviado</option>
                    </select>
                `;
                historyList.appendChild(div);
            });
        } catch (err) { console.error("Error al cargar ventas", err); }
    }

    window.updateStatus = async (trackingCode, status) => {
        if (!status) return;
        try {
            const res = await fetch(`${CONFIG_API_URL}/ventas/${trackingCode}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });
            if (res.ok) {
                await cargarVentasAdmin();
            } else {
                const errorData = await res.json().catch(() => null);
                console.error('Error al actualizar estado', errorData?.error || res.statusText);
            }
        } catch (e) { console.error("Error actualizando tracking status", e); }
    };

    window.deleteOrder = async (trackingCode) => {
        if (!trackingCode || !confirm('¿Eliminar esta orden y restaurar stock?')) return;
        try {
            const res = await fetch(`${CONFIG_API_URL}/ventas/${trackingCode}`, { method: 'DELETE' });
            if (res.ok) {
                await cargarVentasAdmin();
                alert('ORDEN ELIMINADA');
            } else {
                const errorData = await res.json().catch(() => null);
                alert(errorData?.error || 'No se pudo eliminar la orden');
            }
        } catch (e) {
            console.error('Error al eliminar orden', e);
            alert('Error al eliminar orden');
        }
    };

    async function cargarPaymentInfo() {
        try {
            const res = await fetch(`${CONFIG_API_URL}/config/payment`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const payment = await res.json();
            document.getElementById('bank-account').value = payment.bank_account ?? '';
            document.getElementById('payment-note').value = payment.note ?? '';
        } catch (e) {
            console.error("Error al cargar datos de pago", e);
        }
    }

    document.getElementById('save-admin-password')?.addEventListener('click', async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('admin-current-password').value;
        const newPassword = document.getElementById('admin-new-password').value;
        const confirmPassword = document.getElementById('admin-confirm-password').value;

        if (!newPassword || newPassword.length < 4) return alert('LA NUEVA CONTRASEÑA DEBE TENER AL MENOS 4 CARACTERES');
        if (newPassword !== confirmPassword) return alert('LAS CONTRASEÑAS NO COINCIDEN');

        try {
            const res = await fetch(`${CONFIG_API_URL}/auth/change-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                document.getElementById('admin-password-form').reset();
                alert('CONTRASEÑA DE ADMIN CAMBIADA CORRECTAMENTE');
            } else {
                alert(data.error || 'No se pudo cambiar la contraseña');
            }
        } catch (err) {
            console.error('Error al cambiar contraseña', err);
            alert('Error de conexión al cambiar la contraseña');
        }
    });

    document.getElementById('admin-logout-btn')?.addEventListener('click', async () => {
        try {
            await fetch(`${CONFIG_API_URL}/auth/logout`, { method: 'POST' });
        } catch (err) {
            console.error('Error al cerrar sesión', err);
        }
        window.location.href = 'index.php';
    });

    document.getElementById('save-banner')?.addEventListener('click', async (e) => {
        e.preventDefault();
        const text = document.getElementById('banner-text').value.trim();
        const color = document.getElementById('banner-color').value;
        
        try {
            const res = await fetch(`${CONFIG_API_URL}/config/banner`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, color })
            });
            if (res.ok) {
                alert('BANNER CONFIGURADO EN LA BASE DE DATOS.');
            } else {
                const errorData = await res.json().catch(() => null);
                alert(errorData?.error || 'Error al guardar banner');
            }
        } catch (err) { console.error("Error al guardar banner", err); }
    });

    const savePaymentBtn = document.getElementById('save-payment');
    if (savePaymentBtn) {
        savePaymentBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            console.log('Save payment clicked');
            const bankAccount = document.getElementById('bank-account')?.value.trim() || '';
            const note = document.getElementById('payment-note')?.value.trim() || '';
            console.log('Datos a guardar:', { bank_account: bankAccount, note });
            try {
                const res = await fetch(`${CONFIG_API_URL}/config/payment`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ bank_account: bankAccount, note })
                });
                const data = await res.json();
                console.log('Respuesta del servidor:', res.status, data);
                if (res.ok) {
                    alert('✓ DATOS DE PAGO ACTUALIZADOS CORRECTAMENTE EN LA BD.');
                    await cargarPaymentInfo();
                } else {
                    alert(`✗ Error: ${data.error || res.statusText}`);
                }
            } catch (err) { 
                console.error("Error al guardar datos de pago", err);
                alert(`✗ Error de conexión: ${err.message}`);
            }
        });
    } else {
        console.error('No se encontró elemento #save-payment');
    }

    document.getElementById('product-search')?.addEventListener('input', (e) => cargarProductosAdmin(e.target.value));

    init();
});