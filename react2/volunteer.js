document.addEventListener('DOMContentLoaded', function() {
    const volunteerForm = document.getElementById('volunteerForm');
    const myRegistrations = document.getElementById('myRegistrations');

    // Submit volunteer registration
    if (volunteerForm) {
        volunteerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const user = auth.currentUser;
            if (!user) {
                alert('Please login first');
                return;
            }

            const fullName = document.getElementById('fullName').value;
            const phoneNumber = document.getElementById('phoneNumber').value;
            const event = document.getElementById('event').value;
            const availability = document.getElementById('availability').value;
            const skills = document.getElementById('skills').value;
            const motivation = document.getElementById('motivation').value;

            try {
                // Get event details
                const eventDetails = getEventDetails(event);

                // Save to Firestore
                await db.collection('volunteers').add({
                    userId: user.uid,
                    fullName: fullName,
                    phoneNumber: phoneNumber,
                    event: event,
                    eventName: eventDetails.name,
                    eventDate: eventDetails.date,
                    availability: availability,
                    skills: skills,
                    motivation: motivation,
                    status: 'pending',
                    registeredAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                alert('Volunteer registration submitted successfully!');
                volunteerForm.reset();
                loadMyRegistrations();

                // Create notification
                await db.collection('notifications').add({
                    userId: user.uid,
                    type: 'volunteer',
                    message: `Your volunteer registration for ${eventDetails.name} has been submitted`,
                    read: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });

            } catch (error) {
                console.error('Error registering as volunteer:', error);
                alert('Error registering: ' + error.message);
            }
        });
    }

    // Get event details
    function getEventDetails(eventId) {
        const events = {
            'community_cleanup': { name: 'Community Cleanup', date: '2024-06-23' },
            'food_drive': { name: 'Food Drive', date: '2024-06-30' },
            'teaching': { name: 'Teaching Assistant', date: '2024-07-05' },
            'event_management': { name: 'Event Management', date: '2024-07-15' }
        };
        return events[eventId] || { name: eventId, date: 'TBD' };
    }

    // Load my registrations
    function loadMyRegistrations() {
        const user = auth.currentUser;
        if (!user) return;

        db.collection('volunteers')
            .where('userId', '==', user.uid)
            .orderBy('registeredAt', 'desc')
            .get()
            .then((snapshot) => {
                const registrations = [];
                snapshot.forEach((doc) => {
                    registrations.push({ id: doc.id, ...doc.data() });
                });
                displayRegistrations(registrations);
            })
            .catch((error) => {
                console.error('Error loading registrations:', error);
            });
    }

    // Display registrations
    function displayRegistrations(registrations) {
        if (!myRegistrations) return;

        if (registrations.length === 0) {
            myRegistrations.innerHTML = '<p class="text-muted text-center py-3">No volunteer registrations yet</p>';
            return;
        }

        myRegistrations.innerHTML = registrations.map(reg => `
            <div class="list-group-item">
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1" style="color: #66b032;">${reg.eventName}</h6>
                    <small>${formatDate(reg.registeredAt)}</small>
                </div>
                <p class="mb-1">Status: <span class="badge ${getStatusBadgeClass(reg.status)}">${reg.status}</span></p>
                <small>Availability: ${reg.availability}</small>
                ${reg.skills ? `<br><small>Skills: ${reg.skills.substring(0, 50)}${reg.skills.length > 50 ? '...' : ''}</small>` : ''}
            </div>
        `).join('');
    }

    // Get status badge class
    function getStatusBadgeClass(status) {
        switch(status) {
            case 'approved': return 'bg-success';
            case 'pending': return 'bg-warning text-dark';
            case 'rejected': return 'bg-danger';
            default: return 'bg-secondary';
        }
    }

    // Format date
    function formatDate(timestamp) {
        if (!timestamp) return 'Recently';
        const date = timestamp.toDate();
        return date.toLocaleDateString();
    }

    // Real-time updates for status changes
    if (auth.currentUser) {
        db.collection('volunteers')
            .where('userId', '==', auth.currentUser.uid)
            .onSnapshot((snapshot) => {
                snapshot.docChanges().forEach((change) => {
                    if (change.type === 'modified') {
                        const reg = change.doc.data();
                        // Show notification for status change
                        if (reg.status !== change.oldValue?.status) {
                            alert(`Your volunteer registration for ${reg.eventName} is now ${reg.status}`);
                            
                            // Create notification
                            db.collection('notifications').add({
                                userId: auth.currentUser.uid,
                                type: 'volunteer_update',
                                message: `Volunteer status updated to ${reg.status} for ${reg.eventName}`,
                                read: false,
                                createdAt: firebase.firestore.FieldValue.serverTimestamp()
                            });
                        }
                    }
                });
                loadMyRegistrations();
            });
    }

    // Initial load
    loadMyRegistrations();
});