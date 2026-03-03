document.addEventListener('DOMContentLoaded', function() {
    const notificationsList = document.getElementById('notificationsList');
    const markAllReadBtn = document.getElementById('markAllRead');

    // Load notifications
    function loadNotifications() {
        const user = auth.currentUser;
        if (!user) return;

        db.collection('notifications')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .get()
            .then((snapshot) => {
                const notifications = [];
                snapshot.forEach((doc) => {
                    notifications.push({ id: doc.id, ...doc.data() });
                });
                displayNotifications(notifications);
                updateStats(notifications);
            })
            .catch((error) => {
                console.error('Error loading notifications:', error);
            });
    }

    // Display notifications in table
    function displayNotifications(notifications) {
        if (!notificationsList) return;

        if (notifications.length === 0) {
            notificationsList.innerHTML = '<tr><td colspan="7" class="text-center py-4">No notifications found</td></tr>';
            return;
        }

        notificationsList.innerHTML = notifications.map(notif => {
            const date = notif.createdAt ? notif.createdAt.toDate() : new Date();
            return `
                <tr class="${!notif.read ? 'table-active' : ''}">
                    <td><strong>#${notif.id.slice(-4)}</strong></td>
                    <td>
                        <span class="badge ${getTypeBadgeClass(notif.type)}">
                            <i class="fas ${getTypeIcon(notif.type)} me-1"></i>
                            ${notif.type}
                        </span>
                    </td>
                    <td>${notif.message}</td>
                    <td>${date.toLocaleDateString()}</td>
                    <td>${date.toLocaleTimeString()}</td>
                    <td>
                        ${notif.read ? 
                            '<span class="badge bg-secondary">Read</span>' : 
                            '<span class="badge bg-warning text-dark">Unread</span>'
                        }
                    </td>
                    <td>
                        ${!notif.read ? 
                            `<button class="btn btn-sm btn-saylani-green mark-read" data-id="${notif.id}">
                                <i class="fas fa-check"></i>
                            </button>` : ''
                        }
                    </td>
                </tr>
            `;
        }).join('');

        // Add mark as read handlers
        document.querySelectorAll('.mark-read').forEach(btn => {
            btn.addEventListener('click', function() {
                markAsRead(this.dataset.id);
            });
        });
    }

    // Get type badge class
    function getTypeBadgeClass(type) {
        switch(type) {
            case 'match': return 'bg-success';
            case 'complaint': return 'bg-primary';
            case 'status_update': return 'bg-info';
            case 'volunteer': return 'bg-warning text-dark';
            case 'volunteer_update': return 'bg-warning text-dark';
            default: return 'bg-secondary';
        }
    }

    // Get type icon
    function getTypeIcon(type) {
        switch(type) {
            case 'match': return 'fa-handshake';
            case 'complaint': return 'fa-exclamation-circle';
            case 'status_update': return 'fa-sync-alt';
            case 'volunteer': return 'fa-hand-holding-heart';
            case 'volunteer_update': return 'fa-user-check';
            default: return 'fa-bell';
        }
    }

    // Update statistics
    function updateStats(notifications) {
        const total = notifications.length;
        const unread = notifications.filter(n => !n.read).length;
        const matches = notifications.filter(n => n.type === 'match').length;
        const statusUpdates = notifications.filter(n => n.type === 'status_update').length;

        document.getElementById('totalNotifications').textContent = total;
        document.getElementById('unreadNotifications').textContent = unread;
        document.getElementById('matchNotifications').textContent = matches;
        document.getElementById('statusNotifications').textContent = statusUpdates;
    }

    // Mark notification as read
    async function markAsRead(notificationId) {
        try {
            await db.collection('notifications').doc(notificationId).update({
                read: true
            });
            loadNotifications();
        } catch (error) {
            console.error('Error marking as read:', error);
        }
    }

    // Mark all as read
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', async function() {
            const user = auth.currentUser;
            if (!user) return;

            try {
                const snapshot = await db.collection('notifications')
                    .where('userId', '==', user.uid)
                    .where('read', '==', false)
                    .get();

                const batch = db.batch();
                snapshot.forEach(doc => {
                    batch.update(doc.ref, { read: true });
                });
                await batch.commit();

                loadNotifications();
            } catch (error) {
                console.error('Error marking all as read:', error);
            }
        });
    }

    // Real-time listener for new notifications
    if (auth.currentUser) {
        db.collection('notifications')
            .where('userId', '==', auth.currentUser.uid)
            .orderBy('createdAt', 'desc')
            .limit(1)
            .onSnapshot((snapshot) => {
                snapshot.docChanges().forEach((change) => {
                    if (change.type === 'added' && change.doc.data().createdAt) {
                        // Show browser notification if supported
                        if (Notification.permission === 'granted') {
                            const notif = change.doc.data();
                            new Notification('New Notification', {
                                body: notif.message,
                                icon: '/assets/saylani-logo.png'
                            });
                        }
                    }
                });
                loadNotifications();
            });

        // Request notification permission
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }

    // Initial load
    loadNotifications();

    // Setup match alerts listener
    setupMatchAlerts();
});

// Setup match alerts
async function setupMatchAlerts() {
    const user = auth.currentUser;
    if (!user) return;

    // Listen for new matches
    db.collection('notifications')
        .where('userId', '==', user.uid)
        .where('type', '==', 'match')
        .where('read', '==', false)
        .onSnapshot((snapshot) => {
            const matchAlerts = document.getElementById('matchAlerts');
            if (!matchAlerts) return;

            snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                    const match = change.doc.data();
                    // Add match alert
                    const alertHtml = `
                        <div class="alert alert-success alert-dismissible fade show" role="alert">
                            <h6 class="alert-heading">New Match Found!</h6>
                            <p>${match.message}</p>
                            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                        </div>
                    `;
                    matchAlerts.insertAdjacentHTML('afterbegin', alertHtml);
                }
            });
        });
}