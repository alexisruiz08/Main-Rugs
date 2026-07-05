document.addEventListener('DOMContentLoaded', () => {
    const CONFIG_API_URL = './api.php'; 
    
    const placeholderSvg = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22500%22%3E%3Crect width=%22400%22 height=%22500%22 fill=%22%23222%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-family=%22Arial%22 font-size=%2224%22 fill=%22%23888%22 text-anchor=%22middle%22 dominant-baseline=%22middle%22%3ENo Image%3C/text%3E%3C/svg%3E';
    let products = [];
    let cart = normalizeCartItems(JSON.parse(localStorage.getItem('cart')) || []);
    let paymentInfo = {};
    let searchTimeout;
    let lastOrderItems = [];
    let lastOrderTotal = 0;

    function normalizeProduct(product) {
        const rawFotos = product.foto_url ?? product.fotos ?? product.foto ?? product.image ?? '';
        const fotos = Array.isArray(rawFotos)
            ? rawFotos.filter(Boolean)
            : String(rawFotos).split(/\s*[;,|]\s*/).filter(Boolean);
        const validFotos = fotos.length ? fotos : [placeholderSvg];
        const talles = Array.isArray(product.talles)
            ? product.talles.map(t => ({ talle: String(t.talle), stock: Number(t.stock) || 0 }))
            : [];

        return {
            id: Number(product.id ?? product.producto_id ?? product.productoId ?? null),
            nombre: product.nombre ?? product.name ?? '',
            marca: product.marca ?? product.brand ?? '',
            modelo: product.modelo ?? product.model ?? '',
            categoria: product.categoria ?? '',
            usaTalles: !!Number(product.usa_talles ?? product.usaTalles ?? 0),
            talles,
            descripcion: product.descripcion ?? product.description ?? '',
            precio: Number(product.precio ?? product.price ?? product.precio_unitario ?? 0) || 0,
            stock: Number(product.stock ?? product.cantidad ?? 0) || 0,
            fotos: validFotos,
            foto_url: validFotos[0]
        };
    }

    function normalizeCartItems(items) {
        return items.map(item => ({
            ...normalizeProduct(item),
            talle: item.talle ?? null,
            qty: Number(item.qty ?? item.cantidad ?? item.quantity ?? 1) || 1
        }));
    }

    async function init() {
        await cargarBanner();
        await cargarPaymentInfo();
        await cargarProductos();
        updateCartButton();
    }

    async function cargarPaymentInfo() {
        try {
            const res = await fetch(`${CONFIG_API_URL}/config/payment`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            paymentInfo = await res.json();
        } catch (e) {
            console.error("Error cargando datos de pago", e);
            paymentInfo = { bank_account: '', note: '' };
        }
        displayPaymentInfo();
    }

    function displayPaymentInfo() {
        const accountEl = document.getElementById('payment-account');
        const noteEl = document.getElementById('payment-note');
        const checkoutAccountEl = document.getElementById('checkout-payment-account');
        const checkoutNoteEl = document.getElementById('checkout-payment-note');
        if (accountEl) {
            accountEl.textContent = paymentInfo.bank_account
                ? `Cuenta bancaria: ${paymentInfo.bank_account}`
                : 'La cuenta bancaria aún no está disponible.';
        }
        if (noteEl) {
            noteEl.textContent = paymentInfo.note
                ? paymentInfo.note
                : 'El administrador publicará aquí las instrucciones de pago.';
        }
        if (checkoutAccountEl) {
            checkoutAccountEl.textContent = paymentInfo.bank_account
                ? `Cuenta bancaria: ${paymentInfo.bank_account}`
                : 'La cuenta bancaria aún no está disponible.';
        }
        if (checkoutNoteEl) {
            checkoutNoteEl.textContent = paymentInfo.note
                ? paymentInfo.note
                : 'El administrador publicará aquí las instrucciones de pago.';
        }
    }

    async function cargarBanner() {
        try {
            const res = await fetch(`${CONFIG_API_URL}/config/banner`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const banner = await res.json();
            const el = document.getElementById('banner-promo');
            if (el) {
                el.textContent = banner.text || 'MDRN // SHOP';
                el.style.backgroundColor = banner.color || '#000000';
                el.style.color = (banner.color === '#ffffff' || banner.color === '#ffd700') ? '#000000' : '#ffffff';
            }
        } catch (e) {
            console.error("Error cargando banner", e);
        }
    }

    async function cargarProductos(filter = '') {
        const productList = document.getElementById('product-list');
        productList.innerHTML = '';

        try {
            const res = await fetch(`${CONFIG_API_URL}/productos`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            products = (await res.json()).map(normalizeProduct);
            
            const filtered = products.filter(p => p.nombre.toLowerCase().includes(filter.toLowerCase()));
            filtered.forEach((product) => {
                const photos = (product.fotos || []).filter(Boolean);
                const mainImageUrl = photos[0] || product.foto_url || placeholderSvg;
                const div = document.createElement('div');
                div.className = 'product';
                const talleOptions = product.usaTalles
                    ? `<option value="" selected disabled>Seleccioná un talle</option>` +
                      product.talles.map(t => `<option value="${t.talle}" ${t.stock <= 0 ? 'disabled' : ''}>${t.talle}${t.stock <= 0 ? ' (agotado)' : ''}</option>`).join('')
                    : '';
                div.innerHTML = `
                    <img src="${mainImageUrl}" alt="${product.nombre}" data-main-image="true" data-current-index="0" data-fallback="${placeholderSvg}" style="cursor: pointer;">
                    <h3>${product.nombre}</h3>
                    <div class="meta">${product.marca} // ${product.modelo} · STOCK: ${product.stock}</div>
                    <p style="font-size: 13px; color: var(--text-secondary);">${product.descripcion}</p>
                    ${photos.length > 1 ? `<div class="photo-thumbs">${photos.slice(0,5).map((f, index) => `<img src="${f}" alt="${product.nombre} ${index + 1}" class="thumb-img" data-index="${index}" data-fallback="${placeholderSvg}">`).join('')}</div>` : ''}
                    ${product.usaTalles ? `<select class="talle-select select-status" style="margin-top: 10px;">${talleOptions}</select>` : ''}
                    <div class="price">$${product.precio}</div>
                    <button class="add-to-cart-btn" style="margin-top: 15px; width: 100%;">AGREGAR</button>
                `;
                productList.appendChild(div);

                const talleSelect = div.querySelector('.talle-select');
                div.querySelector('.add-to-cart-btn').addEventListener('click', () => {
                    addToCart(product.id, talleSelect ? talleSelect.value : null);
                });

                const mainImage = div.querySelector('img[data-main-image="true"]');
                const thumbs = div.querySelectorAll('.thumb-img');
                
                const setMainImage = (index) => {
                    if (!mainImage || !photos[index]) return;
                    mainImage.src = photos[index];
                    mainImage.dataset.currentIndex = index;
                };
                
                if (mainImage && thumbs.length) {
                    mainImage.addEventListener('click', () => {
                        const currentIndex = Number(mainImage.dataset.currentIndex || 0);
                        const nextIndex = (currentIndex + 1) % photos.length;
                        setMainImage(nextIndex);
                    });
                    thumbs.forEach((thumb) => {
                        thumb.addEventListener('click', () => {
                            setMainImage(Number(thumb.dataset.index || 0));
                        });
                    });
                }
                
                div.querySelectorAll('img').forEach(img => {
                    img.onerror = function() {
                        this.src = this.dataset.fallback || placeholderSvg;
                    };
                });
            });
        } catch (e) {
            productList.innerHTML = '<p>ERROR DE CONEXIÓN CON EL SERVIDOR INTERNO.</p>';
        }
    }

    window.addToCart = (id, talle = null) => {
        const prod = products.find(p => Number(p.id) === Number(id));
        if (!prod) {
            console.error('Producto NO encontrado para ID:', id);
            return alert('PRODUCTO NO ENCONTRADO');
        }

        if (prod.usaTalles) {
            if (!talle) return alert('Seleccioná un talle antes de agregar al carrito.');
            const talleInfo = prod.talles.find(t => t.talle === talle);
            if (!talleInfo || talleInfo.stock <= 0) return alert('Ese talle no tiene stock disponible.');
        }

        const availableStock = prod.usaTalles
            ? (prod.talles.find(t => t.talle === talle)?.stock ?? 0)
            : prod.stock;

        const existing = cart.find(item => Number(item.id) === Number(id) && (item.talle || null) === (talle || null));
        const currentQty = existing ? existing.qty : 0;

        if (currentQty + 1 > availableStock) {
            return alert('No puedes agregar más unidades que las disponibles en stock.');
        }

        if (existing) {
            existing.qty += 1;
        } else {
            cart.push({ ...prod, talle: talle || null, qty: 1 });
        }
        cart = normalizeCartItems(cart);
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartButton();
        alert(`✓ "${prod.nombre}"${talle ? ` (Talle ${talle})` : ''} agregado al carrito`);
    };

    function updateCartButton() {
        const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
        document.getElementById('cart-button').textContent = `CARRO (${totalItems})`;
    }

    document.getElementById('cart-button').addEventListener('click', () => {
        document.getElementById('products').style.display = 'none';
        document.getElementById('tracking').style.display = 'none';
        document.getElementById('cart').style.display = 'block';
        renderCart();
    });

    function renderCart() {
        const cartItems = document.getElementById('cart-items');
        cartItems.innerHTML = '';
        let total = 0;
        
        if (cart.length === 0) {
            cartItems.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--text-secondary);">EL CARRITO ESTÁ VACÍO</p>';
            document.getElementById('total').textContent = '0.00';
            return;
        }

        cart.forEach((item, index) => {
            const imageUrl = item.foto_url || placeholderSvg;
            const itemPrice = Number(item.precio ?? item.price ?? 0) || 0;
            const itemQty = Number(item.qty ?? item.cantidad ?? 1) || 1;
            const availableStock = item.usaTalles
                ? (item.talles?.find(t => t.talle === item.talle)?.stock ?? 0)
                : item.stock;
            const div = document.createElement('div');
            div.className = 'cart-item';
            div.innerHTML = `
                <img src="${imageUrl}" alt="${item.nombre}" style="height: 150px; object-fit: cover;">
                <h3>${item.nombre}</h3>
                <div class="meta">${item.talle ? `Talle: ${item.talle} · ` : ''}Stock disponible: ${availableStock}</div>
                <div class="cart-quantity" style="display:flex; gap:10px; align-items:center; margin: 10px 0;">
                    <button class="btn-secondary" style="padding: 8px 12px;" onclick="changeCartQty(${index}, -1)">-</button>
                    <span style="font-weight:700;">${itemQty}</span>
                    <button class="btn-secondary" style="padding: 8px 12px;" onclick="changeCartQty(${index}, 1)">+</button>
                </div>
                <div class="price">$${(itemPrice * itemQty).toFixed(2)}</div>
                <button class="btn-danger" style="margin-top: 10px; width: 100%;" onclick="removeFromCart(${index})">ELIMINAR</button>
            `;
            cartItems.appendChild(div);
            total += itemPrice * itemQty;
        });
        document.getElementById('total').textContent = total.toFixed(2);
    }

    window.changeCartQty = (index, delta) => {
        const item = cart[index];
        if (!item) return;
        const availableStock = item.usaTalles
            ? (item.talles?.find(t => t.talle === item.talle)?.stock ?? 0)
            : item.stock;
        const newQty = Number(item.qty) + delta;
        if (newQty < 1) {
            cart.splice(index, 1);
        } else if (newQty > availableStock) {
            return alert('No puedes agregar más unidades que las disponibles en stock.');
        } else {
            item.qty = newQty;
        }
        cart = normalizeCartItems(cart);
        localStorage.setItem('cart', JSON.stringify(cart));
        renderCart();
        updateCartButton();
    };

    window.removeFromCart = (index) => {
        cart.splice(index, 1);
        localStorage.setItem('cart', JSON.stringify(cart));
        renderCart();
        updateCartButton();
    };

    document.getElementById('checkout').addEventListener('click', () => {
        if (cart.length === 0) return alert('EL CARRITO ESTÁ VACÍO');
        document.getElementById('cart').style.display = 'none';
        document.getElementById('checkout-form').style.display = 'block';
    });

    document.getElementById('back-to-products').addEventListener('click', () => {
        document.getElementById('cart').style.display = 'none';
        document.getElementById('products').style.display = 'block';
        document.getElementById('tracking').style.display = 'block';
    });

    document.getElementById('back-to-cart').addEventListener('click', () => {
        document.getElementById('checkout-form').style.display = 'none';
        document.getElementById('cart').style.display = 'block';
    });

    // Acceso discreto al panel admin (la clave real la pide admin.php del lado del servidor)
    document.getElementById('admin-access')?.addEventListener('click', () => {
        window.location.href = 'admin.php';
    });

    document.getElementById('confirm-purchase').addEventListener('click', async (e) => {
        e.preventDefault();
        const name = document.getElementById('name').value.trim();
        const address = document.getElementById('address').value.trim();
        const phone = document.getElementById('phone').value.trim();
        if (!name || !address || !phone) return alert('COMPLETA LOS CAMPOS');

        const trackingCode = Math.random().toString(36).substring(2, 10).toUpperCase();
        const payload = { items: cart, buyer: { name, address, phone }, trackingCode };

        try {
            const res = await fetch(`${CONFIG_API_URL}/ventas`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            
            if (res.ok) {
                lastOrderItems = cart.map(item => ({
                    nombre: item.nombre,
                    talle: item.talle || null,
                    qty: Number(item.qty ?? item.cantidad ?? 1) || 1,
                    precio: Number(item.precio ?? item.price ?? 0) || 0
                }));
                lastOrderTotal = lastOrderItems.reduce((sum, i) => sum + i.precio * i.qty, 0);

                cart = [];
                localStorage.removeItem('cart');
                mostrarModalOrden(trackingCode);
            } else {
                const errorData = await res.json().catch(() => null);
                alert(errorData?.error || 'Error al procesar la orden');
            }
        } catch (err) {
            alert('ERROR DE CONEXIÓN AL PROCESAR LA COMPRA.');
        }
    });

    // Resto del código (tracking, búsqueda, etc.)
    document.getElementById('check-status').addEventListener('click', async () => {
        const code = document.getElementById('tracking-code').value.trim();
        const resultDiv = document.getElementById('status-result');
        resultDiv.innerHTML = '';
        if (!code) {
            resultDiv.textContent = 'INGRESA EL CÓDIGO DE SEGUIMIENTO';
            return;
        }

        try {
            const res = await fetch(`${CONFIG_API_URL}/ventas`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const serverOrders = await res.json();
            const order = serverOrders.find(o => o.tracking_code === code);

            if (!order) {
                resultDiv.textContent = 'CÓDIGO NO ENCONTRADO';
                return;
            }

            const states = ['Confirmando pago', 'En preparación', 'Enviado', 'Recibido'];
            const currentIndex = states.indexOf(order.estado || 'Confirmando pago');

            const hideBtn = document.createElement('button');
            hideBtn.type = 'button';
            hideBtn.className = 'btn-secondary status-hide-btn';
            hideBtn.textContent = '▲ OCULTAR';
            hideBtn.addEventListener('click', () => { resultDiv.innerHTML = ''; });
            resultDiv.appendChild(hideBtn);

            const ul = document.createElement('ul');
            ul.className = 'status-list';
            states.forEach((state, index) => {
                const li = document.createElement('li');
                
                // Agregar indicador visual de color
                const indicator = document.createElement('span');
                indicator.style.display = 'inline-block';
                indicator.style.width = '14px';
                indicator.style.height = '14px';
                indicator.style.borderRadius = '50%';
                indicator.style.marginRight = '10px';
                indicator.style.verticalAlign = 'middle';
                indicator.style.border = '1px solid rgba(255,255,255,0.9)';
                indicator.style.boxShadow = '0 0 10px rgba(255,255,255,0.6)';
                
                const isFinalState = currentIndex === states.length - 1;
                if (index < currentIndex || (index === currentIndex && isFinalState)) {
                    indicator.style.backgroundColor = '#39ff14';
                    indicator.style.boxShadow = '0 0 12px #39ff14, 0 0 24px #39ff14';
                } else if (index === currentIndex) {
                    indicator.style.backgroundColor = '#ffe600';
                    indicator.style.boxShadow = '0 0 12px #ffe600, 0 0 24px #ffe600';
                } else {
                    indicator.style.display = 'none';
                }
                
                li.appendChild(indicator);
                li.appendChild(document.createTextNode(state));
                
                if (index <= currentIndex) li.classList.add('completed');
                ul.appendChild(li);
            });
            resultDiv.appendChild(ul);
        } catch (e) {
            resultDiv.textContent = 'ERROR EN LA BÚSQUEDA.';
        }
    });

    // === FUNCIONES PARA MODAL DE ORDEN ===
    window.mostrarModalOrden = (trackingCode) => {
        document.getElementById('modal-tracking-code').value = trackingCode;
        
        const bankText = paymentInfo.bank_account ? `PAGA A LA CUENTA: <strong>${paymentInfo.bank_account}</strong>` : '';
        const noteText = paymentInfo.note ? `<br>${paymentInfo.note}` : '';
        document.getElementById('modal-payment-info').innerHTML = bankText + noteText;
        
        document.getElementById('order-modal').style.display = 'block';
        document.getElementById('modal-overlay').style.display = 'block';
    };
    
    window.cerrarModalOrden = () => {
        document.getElementById('order-modal').style.display = 'none';
        document.getElementById('modal-overlay').style.display = 'none';
        window.location.href = 'index.php';
    };
    
    window.copyTrackingCode = () => {
        const code = document.getElementById('modal-tracking-code').value;
        navigator.clipboard.writeText(code).then(() => {
            alert('✓ CÓDIGO COPIADO AL PORTAPAPELES');
        }).catch(() => {
            alert('Error al copiar');
        });
    };
    
    window.abrirWhatsAppVendedor = () => {
        const trackingCode = document.getElementById('modal-tracking-code').value;
        const itemsList = lastOrderItems
            .map(i => `- ${i.nombre}${i.talle ? ` (Talle ${i.talle})` : ''} x${i.qty}`)
            .join('\n');
        const cuenta = paymentInfo.note || 'No disponible';
        const numero = paymentInfo.bank_account || 'No disponible';
        const mensaje = `Hola, vengo a pagar la compra con número de envío ${trackingCode} por:\n${itemsList}\nTotal a pagar: $${lastOrderTotal.toFixed(2)}\n\nCuenta: ${cuenta}\nNumero: ${numero}\nAdjunto comprobante de pago.`;
        const whatsappUrl = `https://wa.me/59895314831?text=${encodeURIComponent(mensaje)}`;
        window.open(whatsappUrl, '_blank');
    };
    const searchInput = document.querySelector('.search-centered');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                console.log('Buscando:', e.target.value);
                cargarProductos(e.target.value);
            }, 300);
        });
    }

    init();
});