
document.addEventListener('DOMContentLoaded', () => {

    const $ = id => document.getElementById(id);

    const STORAGE_KEY = 'courttrack_demo_v1';

    const defaults = {
        users: [],
        staff: [
            {
                id: 'staff1',
                name: 'Court Administrator',
                contact: '',
                position: 'Administrator',
                username: 'admin'
            }
        ],
        courts: [
            {
                id: 'court1',
                name: 'Basketball Court',
                location: 'Main Facility',
                capacity: 30
            },
            {
                id: 'court2',
                name: 'Covered Court',
                location: 'Main Facility',
                capacity: 50
            }
        ],
        appointments: [],
        payments: [],
        slots: [],
        notifications: []
    };

    function loadData() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

            if (!saved) return JSON.parse(JSON.stringify(defaults));

            return {
                ...JSON.parse(JSON.stringify(defaults)),
                ...saved
            };
        } catch {
            return JSON.parse(JSON.stringify(defaults));
        }
    }

    let db = loadData();

    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    }

    function uid() {
        return Date.now().toString(36) +
            Math.random().toString(36).slice(2, 7);
    }

    function esc(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    function minutes(time) {
        const [h, m] = time.split(':').map(Number);
        return h * 60 + m;
    }

    function formatTime(value) {
        const h = Math.floor(value / 60);
        const m = value % 60;
        const suffix = h >= 12 ? 'PM' : 'AM';
        const hour = h % 12 || 12;

        return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
    }

    function today() {
        const d = new Date();

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function tomorrow() {
        const d = new Date();
        d.setDate(d.getDate() + 1);

        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getCourt(id) {
        return db.courts.find(c => c.id === id);
    }

    function getUser(contact) {
        return db.users.find(u => u.contact === contact);
    }

    function getAppointment(id) {
        return db.appointments.find(a => a.id === id);
    }

    function addNotification(contact, message) {
        db.notifications.push({
            id: uid(),
            contact,
            message,
            date: new Date().toLocaleString(),
            read: false
        });
    }

    // Check overlapping schedules
    function isOccupied(courtId, date, start, end) {

        const appointmentConflict = db.appointments.some(a => {

            if (
                a.courtId !== courtId ||
                a.date !== date ||
                a.status === 'Rejected' ||
                a.status === 'Cancelled'
            ) return false;

            const aStart = minutes(a.start);
            const aEnd = aStart + Number(a.duration);

            return start < aEnd && end > aStart;
        });

        const blockConflict = db.slots.some(s => {

            if (
                s.courtId !== courtId ||
                s.date !== date
            ) return false;

            const sStart = minutes(s.start);
            const sEnd = sStart + Number(s.duration);

            return start < sEnd && end > sStart;
        });

        return appointmentConflict || blockConflict;
    }

    // Populate court dropdowns
    function populateCourts() {

        const selects = [
            $('court-id'),
            $('schedule-court-select'),
            $('block-court')
        ];

        selects.forEach(select => {

            if (!select) return;

            const previous = select.value;

            select.innerHTML =
                '<option value="">Select a court</option>' +
                db.courts.map(c =>
                    `<option value="${esc(c.id)}">${esc(c.name)}</option>`
                ).join('');

            if (db.courts.some(c => c.id === previous)) {
                select.value = previous;
            }
        });
    }

    // Dashboard statistics
    function renderStats() {

        if ($('stat-courts')) {
            $('stat-courts').textContent = db.courts.length;
        }

        if ($('stat-pending')) {
            $('stat-pending').textContent =
                db.appointments.filter(a => a.status === 'Pending').length;
        }

        if ($('stat-approved')) {
            $('stat-approved').textContent =
                db.appointments.filter(a => a.status === 'Approved').length;
        }
    }

    // Display schedule
    function renderSchedule() {

        const container = $('schedule-view');

        if (!container) return;

        const date = $('schedule-date')?.value || today();
        const selectedCourt = $('schedule-court-select')?.value || '';

        const courts = selectedCourt
            ? db.courts.filter(c => c.id === selectedCourt)
            : db.courts;

        if (!courts.length) {
            container.innerHTML = '<p>No courts available.</p>';
            return;
        }

        container.innerHTML = courts.map(court => {

            let html = `
                <div class="panel">
                    <h3>${esc(court.name)}</h3>
                    <p>${esc(court.location)}</p>
                    <div class="schedule-grid">
            `;

            for (let hour = 6; hour < 22; hour++) {

                const start = hour * 60;
                const end = start + 60;

                const appointment = db.appointments.find(a => {

                    if (
                        a.courtId !== court.id ||
                        a.date !== date ||
                        a.status === 'Rejected' ||
                        a.status === 'Cancelled'
                    ) return false;

                    const aStart = minutes(a.start);
                    const aEnd = aStart + Number(a.duration);

                    return start < aEnd && end > aStart;
                });

                const block = db.slots.find(s => {

                    if (
                        s.courtId !== court.id ||
                        s.date !== date
                    ) return false;

                    const sStart = minutes(s.start);
                    const sEnd = sStart + Number(s.duration);

                    return start < sEnd && end > sStart;
                });

                let status = 'Available';
                let className = 'available';

                if (appointment) {

                    status = appointment.status === 'Approved'
                        ? 'Booked'
                        : 'Pending';

                    className = appointment.status === 'Approved'
                        ? 'booked'
                        : 'pending';

                } else if (block) {

                    status = 'Facility Activity';
                    className = 'blocked';
                }

                html += `
                    <div class="schedule-slot ${className}">
                        <strong>${formatTime(start)}</strong>
                        <span>${status}</span>
                    </div>
                `;
            }

            html += '</div></div>';

            return html;

        }).join('');
    }

    // Generate tables
    function makeTable(headers, rows) {

        if (!rows.length) {
            return '<p>No records found.</p>';
        }

        return `
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            ${headers.map(h => `<th>${h}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.map(row =>
                            `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`
                        ).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    // Staff dashboard
    function renderManagement() {

        if ($('appointment-list')) {

            $('appointment-list').innerHTML = makeTable(
                ['Name', 'Court', 'Date', 'Time', 'Purpose', 'Status', 'Actions'],

                db.appointments.map(a => {

                    const court = getCourt(a.courtId);

                    return [
                        esc(a.name),
                        esc(court?.name || 'Unavailable'),
                        esc(a.date),
                        `${formatTime(minutes(a.start))} - ${formatTime(minutes(a.start) + Number(a.duration))}`,
                        esc(a.purpose),
                        esc(a.status),

                        a.status === 'Pending'
                            ? `
                                <button data-action="approve" data-id="${esc(a.id)}">Approve</button>
                                <button data-action="reject" data-id="${esc(a.id)}">Reject</button>
                            `
                            : `
                                <button data-action="cancel" data-id="${esc(a.id)}">Cancel</button>
                            `
                    ];
                })
            );
        }

        if ($('user-list')) {

            $('user-list').innerHTML = makeTable(
                ['Name', 'Contact', 'Email', 'Address'],

                db.users.map(u => [
                    esc(u.name),
                    esc(u.contact),
                    esc(u.email || '-'),
                    esc(u.address || '-')
                ])
            );
        }

        if ($('staff-list')) {

            $('staff-list').innerHTML = makeTable(
                ['Name', 'Contact', 'Position', 'Username'],

                db.staff.map(s => [
                    esc(s.name),
                    esc(s.contact || '-'),
                    esc(s.position),
                    esc(s.username)
                ])
            );
        }

        if ($('court-list')) {

            $('court-list').innerHTML = makeTable(
                ['Court', 'Location', 'Capacity'],

                db.courts.map(c => [
                    esc(c.name),
                    esc(c.location),
                    esc(c.capacity)
                ])
            );
        }

        if ($('payment-list')) {

            $('payment-list').innerHTML = makeTable(
                ['Appointment', 'Amount', 'Method', 'Status'],

                db.payments.map(p => [
                    esc(getAppointment(p.appointmentId)?.name || 'Unknown'),
                    '₱' + Number(p.amount).toFixed(2),
                    esc(p.method),
                    esc(p.status)
                ])
            );
        }

        if ($('blocked-list')) {

            $('blocked-list').innerHTML = makeTable(
                ['Court', 'Date', 'Start', 'Duration', 'Reason'],

                db.slots.map(s => [
                    esc(getCourt(s.courtId)?.name || 'Unknown'),
                    esc(s.date),
                    formatTime(minutes(s.start)),
                    `${s.duration} minutes`,
                    esc(s.reason)
                ])
            );
        }

        if ($('payment-appointment')) {

            const select = $('payment-appointment');
            const previous = select.value;

            select.innerHTML =
                '<option value="">Select appointment</option>' +
                db.appointments.map(a =>
                    `<option value="${esc(a.id)}">${esc(a.name)} - ${esc(a.date)}</option>`
                ).join('');

            if (db.appointments.some(a => a.id === previous)) {
                select.value = previous;
            }
        }
    }

    // Notifications
    function renderNotifications(contact) {

        const container = $('notification-list');

        if (!container) return;

        const list = db.notifications.filter(n => n.contact === contact);

        if (!list.length) {
            container.innerHTML = '<p>No notifications found.</p>';
            return;
        }

        container.innerHTML = list.map(n => `
            <div class="panel notification">
                <p>${esc(n.message)}</p>
                <small>${esc(n.date)}</small>
                <p>${n.read ? 'Read' : 'Unread'}</p>

                ${!n.read
                    ? `<button data-notification="${esc(n.id)}">Mark as read</button>`
                    : ''}
            </div>
        `).join('');
    }

    // User reservation lookup
    function renderRequests(contact) {

        const container = $('user-results');

        if (!container) return;

        const list = db.appointments.filter(a => a.contact === contact);

        if (!list.length) {
            container.innerHTML = '<p>No reservations found.</p>';
            return;
        }

        container.innerHTML = makeTable(
            ['Court', 'Date', 'Time', 'Purpose', 'Status'],

            list.map(a => [
                esc(getCourt(a.courtId)?.name || 'Unavailable'),
                esc(a.date),
                `${formatTime(minutes(a.start))} - ${formatTime(minutes(a.start) + Number(a.duration))}`,
                esc(a.purpose),
                esc(a.status)
            ])
        );
    }

    // Refresh all pages
    function render() {
        populateCourts();
        renderStats();
        renderSchedule();
        renderManagement();
    }

    // Date settings
    if ($('date')) {
        $('date').min = tomorrow();
    }

    if ($('schedule-date')) {
        $('schedule-date').value = today();
    }

    if ($('block-date')) {
        $('block-date').min = today();
    }

    // Schedule filters
    $('schedule-date')?.addEventListener('change', renderSchedule);
    $('schedule-court-select')?.addEventListener('change', renderSchedule);

    // RESERVATION FORM
    $('reservation-form')?.addEventListener('submit', e => {

        e.preventDefault();

        const name = $('full-name').value.trim();
        const contact = $('contact').value.trim();
        const email = $('email').value.trim();
        const address = $('address').value.trim();
        const courtId = $('court-id').value;
        const purpose = $('purpose').value;
        const date = $('date').value;
        const start = $('starttime').value;

        // FIXED DURATION VALUE
        const durationValue = $('duration').value;
        const duration = Number(durationValue);

        const players = Number($('players')?.value || 0);
        const notes = $('notes')?.value.trim() || '';
        const agreement = $('agreement');
        const message = $('reservation-message');

        function showMessage(text, type = 'error') {

            if (!message) return;

            message.textContent = text;
            message.className = `form-message ${type}`;
        }

        // Required information
        if (
            !name ||
            !contact ||
            !courtId ||
            !purpose ||
            !date ||
            !start ||
            !durationValue
        ) {
            showMessage('Please complete all required fields.');
            return;
        }

        // Contact validation
        if (!/^09[0-9]{9}$/.test(contact)) {
            showMessage('Enter a valid mobile number (09XXXXXXXXX).');
            return;
        }

        // Duration validation
        if (isNaN(duration) || ![60, 120].includes(duration)) {
            showMessage('Please select either 1 hour or 2 hours.');
            return;
        }

        // Date validation
        if (date < tomorrow()) {
            showMessage('Reservations must be made at least one day ahead.');
            return;
        }

        // Time calculation
        const startMinutes = minutes(start);
        const endMinutes = startMinutes + duration;

        // Operating hours validation
        if (startMinutes < 360 || endMinutes > 1320) {
            showMessage('Reservations must be between 6 AM and 10 PM.');
            return;
        }

        // Court validation
        if (!getCourt(courtId)) {
            showMessage('Please select a valid court.');
            return;
        }

        // Schedule availability
        if (isOccupied(courtId, date, startMinutes, endMinutes)) {
            showMessage('This schedule is already occupied. Please choose another time.');
            return;
        }

        // Agreement validation
        if (!agreement.checked) {
            showMessage('Please agree to the reservation terms.');
            return;
        }

        // Save user information
        let existingUser = getUser(contact);

        if (existingUser) {

            existingUser.name = name;
            existingUser.email = email;
            existingUser.address = address;

        } else {

            db.users.push({
                id: uid(),
                name,
                contact,
                email,
                address
            });
        }

        // Save appointment
        db.appointments.push({
            id: uid(),
            name,
            contact,
            email,
            address,
            courtId,
            purpose,
            date,
            start,
            duration,
            players,
            notes,
            status: 'Pending',
            created: new Date().toLocaleString()
        });

        // Send notification
        addNotification(
            contact,
            'Your reservation request has been submitted and is waiting for staff approval.'
        );

        save();

        e.target.reset();

        if ($('date')) {
            $('date').min = tomorrow();
        }

        showMessage(
            'Reservation submitted successfully! Waiting for staff approval.',
            'success'
        );

        render();
    });

    // Look up reservations
    $('lookup-button')?.addEventListener('click', () => {

        const contact = $('lookup-contact').value.trim();

        if (!/^09[0-9]{9}$/.test(contact)) {
            $('user-results').innerHTML =
                '<p>Please enter a valid mobile number.</p>';
            return;
        }

        renderRequests(contact);
    });

    // Look up notifications
    $('lookup-notifications-button')?.addEventListener('click', () => {

        const contact = $('notifications-contact').value.trim();

        if (!/^09[0-9]{9}$/.test(contact)) {
            $('notification-list').innerHTML =
                '<p>Please enter a valid mobile number.</p>';
            return;
        }

        renderNotifications(contact);
    });

    // Contact input filtering
    [
        'contact',
        'lookup-contact',
        'notifications-contact',
        'staff-contact'
    ].forEach(id => {

        $(id)?.addEventListener('input', e => {
            e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11);
        });
    });

    // Appointment actions
    $('appointment-list')?.addEventListener('click', e => {

        const button = e.target.closest('button[data-action]');

        if (!button) return;

        const appointment = getAppointment(button.dataset.id);

        if (!appointment) return;

        const action = button.dataset.action;

        if (action === 'approve') {

            appointment.status = 'Approved';

            addNotification(
                appointment.contact,
                'Your reservation has been approved.'
            );
        }

        if (action === 'reject') {

            appointment.status = 'Rejected';

            addNotification(
                appointment.contact,
                'Your reservation request has been rejected.'
            );
        }

        if (action === 'cancel') {

            appointment.status = 'Cancelled';

            addNotification(
                appointment.contact,
                'Your reservation has been cancelled.'
            );
        }

        save();
        render();
    });

    // Add staff
    $('staff-form')?.addEventListener('submit', e => {

        e.preventDefault();

        const name = $('staff-name').value.trim();
        const contact = $('staff-contact').value.trim();
        const position = $('staff-position').value.trim();
        const username = $('staff-username').value.trim();

        if (!name || !position || !username) {
            alert('Please complete the staff information.');
            return;
        }

        if (db.staff.some(s =>
            s.username.toLowerCase() === username.toLowerCase()
        )) {
            alert('That username already exists.');
            return;
        }

        db.staff.push({
            id: uid(),
            name,
            contact,
            position,
            username
        });

        save();
        e.target.reset();
        render();

        alert('Staff record added successfully.');
    });

    // Add court
    $('court-form')?.addEventListener('submit', e => {

        e.preventDefault();

        const name = $('court-name').value.trim();
        const location = $('court-location').value.trim();
        const capacity = Number($('court-capacity').value);

        if (!name || !location || capacity <= 0) {
            alert('Please enter valid court information.');
            return;
        }

        db.courts.push({
            id: uid(),
            name,
            location,
            capacity
        });

        save();
        e.target.reset();
        render();

        alert('Court added successfully.');
    });

    // Payments
    $('payment-form')?.addEventListener('submit', e => {

        e.preventDefault();

        const appointmentId = $('payment-appointment').value;
        const amount = Number($('payment-amount').value);
        const method = $('payment-method').value;
        const status = $('payment-status').value;

        if (!appointmentId || amount < 0 || !method || !status) {
            alert('Please complete the payment information.');
            return;
        }

        const existing = db.payments.find(
            p => p.appointmentId === appointmentId
        );

        if (existing) {

            existing.amount = amount;
            existing.method = method;
            existing.status = status;

        } else {

            db.payments.push({
                id: uid(),
                appointmentId,
                amount,
                method,
                status
            });
        }

        save();
        e.target.reset();
        render();

        alert('Payment record saved.');
    });

    // Block schedule
    $('block-form')?.addEventListener('submit', e => {

        e.preventDefault();

        const courtId = $('block-court').value;
        const date = $('block-date').value;
        const start = $('block-start').value;
        const duration = Number($('block-duration').value);
        const reason = $('block-reason').value.trim();

        if (!courtId || !date || !start || !duration || !reason) {
            alert('Please complete all schedule block fields.');
            return;
        }

        const startMinutes = minutes(start);
        const endMinutes = startMinutes + duration;

        if (
            date < today() ||
            startMinutes < 360 ||
            endMinutes > 1320
        ) {
            alert('Choose a valid date and time between 6 AM and 10 PM.');
            return;
        }

        if (isOccupied(courtId, date, startMinutes, endMinutes)) {
            alert('This schedule is already occupied.');
            return;
        }

        db.slots.push({
            id: uid(),
            courtId,
            date,
            start,
            duration,
            reason
        });

        save();
        e.target.reset();

        if ($('block-date')) {
            $('block-date').min = today();
        }

        render();

        alert('Schedule successfully blocked.');
    });

    // Mark notifications as read
    $('notification-list')?.addEventListener('click', e => {

        const button = e.target.closest('button[data-notification]');

        if (!button) return;

        const notification = db.notifications.find(
            n => n.id === button.dataset.notification
        );

        if (notification) {

            notification.read = true;

            save();

            const contact = $('notifications-contact')?.value.trim();

            if (contact) {
                renderNotifications(contact);
            }
        }
    });

    // Initial rendering
    render();

});
