document.addEventListener('DOMContentLoaded', function() {
    const complaintForm = document.getElementById('complaintForm');
    const complaintsList = document.getElementById('complaintsList');

    // Submit complaint
    if (complaintForm) {
        complaintForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const user = auth.currentUser;
            if (!user) {
                alert('Please login first');
                return;
            }

            const category = document.getElementById('complaintCategory').value;
            const location = document.getElementById('complaintLocation').value;
            const description = document.getElementById('complaintDescription').value;
            const priority = document.getElementById('priority').value;

            try {
                // Get user details
                const userDoc = await db.collection('users').doc(user.uid).get();
                const userName = userDoc.exists ? userDoc.data().name : 'Unknown';

                // Generate complaint ID
                const complaintId = 'CMP' + Date.now().toString().slice(-6);

                // Save to Firestore
                await db.collection('complaints').add({
                    complaintId: complaintId,
                    userId: user.uid,
                    userName: userName,
                    category: category,
                    location: location,
                    description: description,
                    priority: priority,
                    status: 'submitted',
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                alert('Complaint submitted successfully!');
                complaintForm.reset();
                loadComplaints();

                // Create notification
                await db.collection('notifications').add({
                    userId: user.uid,
                    type: 'complaint',
                    message: `Your complaint #${complaintId} has been submitted`,
                    read: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });

            } catch (error) {
                console.error('Error submitting complaint:', error);
                alert('Error submitting complaint: ' + error.message);
            }
        });
    }

    // Load complaints
    function loadComplaints() {
        const user = auth.currentUser;
        if (!user) return;

        db.collection('complaints')
            .where('userId', '==', user.uid)
            .orderBy('createdAt', 'desc')
            .get()
            .then((snapshot) => {
                const complaints = [];
                snapshot.forEach((doc) => {
                    complaints.push({ id: doc.id, ...doc.data() });
                });
                displayComplaints(complaints);
            })
            .catch((error) => {
                console.error('Error loading complaints:', error);
            });
    }

    // Display complaints in table
    function displayComplaints(complaints) {
        if (!complaintsList) return;

        if (complaints.length === 0) {
            complaintsList.innerHTML = '<tr><td colspan="8" class="text-center py-4">No complaints found</td></tr>';
            return;
        }

        complaintsList.innerHTML = complaints.map(complaint => `
            <tr>
                <td><strong>${complaint.complaintId || 'N/A'}</strong></td>
                <td>${complaint.category}</td>
                <td>${complaint.description.substring(0, 50)}${complaint.description.length > 50 ? '...' : ''}</td>
                <td>${complaint.location}</td>
                <td>
                    <span class="badge ${getPriorityBadgeClass(complaint.priority)}">${complaint.priority}</span>
                </td>
                <td>
                    <span class="badge ${getStatusBadgeClass(complaint.status)}">${complaint.status}</span>
                </td>
                <td>${formatDate(complaint.createdAt)}</td>
                <td>
                    <button class="btn btn-sm btn-saylani-green view-complaint" data-id="${complaint.id}">
                        <i class="fas fa-eye"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        // Add view handlers
        document.querySelectorAll('.view-complaint').forEach(btn => {
            btn.addEventListener('click', function() {
                const complaintId = this.dataset.id;
                viewComplaintDetails(complaintId);
            });
        });
    }

    // Get priority badge class
    function getPriorityBadgeClass(priority) {
        switch(priority) {
            case 'high': return 'bg-danger';
            case 'medium': return 'bg-warning text-dark';
            case 'low': return 'bg-info';
            default: return 'bg-secondary';
        }
    }

    // Get status badge class
    function getStatusBadgeClass(status) {
        switch(status) {
            case 'submitted': return 'bg-primary';
            case 'in-progress': return 'bg-warning text-dark';
            case 'resolved': return 'bg-success';
            case 'rejected': return 'bg-danger';
            default: return 'bg-secondary';
        }
    }

    // View complaint details
    async function viewComplaintDetails(complaintId) {
        const doc = await db.collection('complaints').doc(complaintId).get();
        if (!doc.exists) return;

        const complaint = doc.data();
        
        // Create modal
        const modalHtml = `
            <div class="modal fade" id="complaintModal" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header" style="background-color: #0057a8; color: white;">
                            <h5 class="modal-title">Complaint Details - ${complaint.complaintId}</h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <p><strong>Category:</strong> ${complaint.category}</p>
                            <p><strong>Location:</strong> ${complaint.location}</p>
                            <p><strong>Description:</strong> ${complaint.description}</p>
                            <p><strong>Priority:</strong> <span class="badge ${getPriorityBadgeClass(complaint.priority)}">${complaint.priority}</span></p>
                            <p><strong>Status:</strong> <span class="badge ${getStatusBadgeClass(complaint.status)}">${complaint.status}</span></p>
                            <p><strong>Submitted:</strong> ${formatDate(complaint.createdAt)}</p>
                            ${complaint.resolvedAt ? `<p><strong>Resolved:</strong> ${formatDate(complaint.resolvedAt)}</p>` : ''}
                            ${complaint.adminComment ? `<p><strong>Admin Comment:</strong> ${complaint.adminComment}</p>` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Remove existing modal if any
        const existingModal = document.getElementById('complaintModal');
        if (existingModal) {
            existingModal.remove();
        }

        // Add modal to body
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('complaintModal'));
        modal.show();
    }

    // Format date
    function formatDate(timestamp) {
        if (!timestamp) return 'N/A';
        const date = timestamp.toDate();
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    }

    // Real-time updates for status changes
    if (auth.currentUser) {
        db.collection('complaints')
            .where('userId', '==', auth.currentUser.uid)
            .onSnapshot((snapshot) => {
                snapshot.docChanges().forEach((change) => {
                    if (change.type === 'modified') {
                        const complaint = change.doc.data();
                        // Show notification for status change
                        if (complaint.status !== change.oldValue?.status) {
                            alert(`Your complaint #${complaint.complaintId} status changed to ${complaint.status}`);
                            
                            // Create notification
                            db.collection('notifications').add({
                                userId: auth.currentUser.uid,
                                type: 'status_update',
                                message: `Complaint #${complaint.complaintId} is now ${complaint.status}`,
                                read: false,
                                createdAt: firebase.firestore.FieldValue.serverTimestamp()
                            });
                        }
                    }
                });
                loadComplaints();
            });
    }

    // Initial load
    loadComplaints();
});