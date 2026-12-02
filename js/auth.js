
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('login-form');

    // Check if staff is logged in
    if (
        location.pathname.endsWith('staff-dashboard.html') &&
        sessionStorage.getItem('courttrack_staff_logged_in') !== 'yes'
    ) {
        location.replace('staff-login.html');
        return;
    }

    // Staff login
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const username = document.getElementById('username').value.trim();
            const password = document.getElementById('password').value;
            const msg = document.getElementById('login-message');

            if (username === 'admin' && password === 'admin123') {
                sessionStorage.setItem('courttrack_staff_logged_in', 'yes');
                window.location.href = 'staff-dashboard.html';
            } else {
                msg.textContent = 'Invalid username or password.';
                msg.className = 'form-message error';
            }
        });
    }

    // Staff logout
    document.getElementById('logout-button')?.addEventListener('click', () => {
        sessionStorage.removeItem('courttrack_staff_logged_in');
        window.location.href = 'staff-login.html';
    });
});
