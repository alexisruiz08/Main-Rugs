// admin-login.js - Pantalla de acceso propia del panel admin (sin prompt/alert nativos)
document.addEventListener('DOMContentLoaded', () => {
    const CONFIG_API_URL = './api.php';
    const form = document.getElementById('admin-login-form');
    const passwordInput = document.getElementById('admin-login-password');
    const errorEl = document.getElementById('admin-login-error');

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorEl.textContent = '';
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'VERIFICANDO...';

        try {
            const res = await fetch(`${CONFIG_API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: passwordInput.value })
            });
            const data = await res.json().catch(() => ({}));

            if (res.ok && data.success) {
                window.location.reload();
            } else {
                errorEl.textContent = data.error || 'Contraseña incorrecta';
                passwordInput.value = '';
                passwordInput.focus();
            }
        } catch (err) {
            errorEl.textContent = 'Error de conexión con el servidor';
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    });
});
