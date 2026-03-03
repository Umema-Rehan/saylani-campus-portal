// js/lost-found.js - Supabase version

document.addEventListener('DOMContentLoaded', function() {
    const lostItemForm = document.getElementById('lostItemForm');
    const itemsGrid = document.getElementById('itemsGrid');

    // Submit lost item
    if (lostItemForm) {
        lostItemForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                alert('Please login first');
                return;
            }

            const itemName = document.getElementById('itemName').value;
            const category = document.getElementById('category').value;
            const status = document.getElementById('status').value;
            const location = document.getElementById('location').value;
            const description = document.getElementById('description').value;
            const imageFile = document.getElementById('itemImage').files[0];

            try {
                let imageUrl = '';
                
                // Upload image to Supabase Storage
                if (imageFile) {
                    const fileName = `${user.id}_${Date.now()}_${imageFile.name}`;
                    const { data, error } = await supabase.storage
                        .from('lost-items')
                        .upload(fileName, imageFile);
                    
                    if (error) throw error;
                    
                    // Get public URL
                    const { data: { publicUrl } } = supabase.storage
                        .from('lost-items')
                        .getPublicUrl(fileName);
                    imageUrl = publicUrl;
                }

                // Insert into database
                const { error: dbError } = await supabase
                    .from('lost_found_items')
                    .insert({
                        user_id: user.id,
                        item_name: itemName,
                        category: category,
                        status: status,
                        location: location,
                        description: description,
                        image_url: imageUrl,
                        matched: false
                    });

                if (dbError) throw dbError;

                alert('Item reported successfully!');
                lostItemForm.reset();
                loadLostItems();
                checkForMatches(itemName, description, user.id);

            } catch (error) {
                console.error('Error:', error);
                alert('Error: ' + error.message);
            }
        });
    }

    // Load lost items
    async function loadLostItems() {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        let query = supabase
            .from('lost_found_items')
            .select('*')
            .order('created_at', { ascending: false });

        // Apply filters (if elements exist)
        const filterStatus = document.getElementById('filterStatus')?.value;
        const filterCategory = document.getElementById('filterCategory')?.value;
        
        if (filterStatus && filterStatus !== 'all') {
            query = query.eq('status', filterStatus);
        }
        if (filterCategory && filterCategory !== 'all') {
            query = query.eq('category', filterCategory);
        }

        const { data, error } = await query;
        if (error) {
            console.error('Error loading items:', error);
            return;
        }
        
        displayItems(data || []);
    }

    // Display items
    function displayItems(items) {
        if (!itemsGrid) return;
        
        if (items.length === 0) {
            itemsGrid.innerHTML = '<div class="col-12 text-center py-5"><h5>No items found</h5></div>';
            return;
        }

        itemsGrid.innerHTML = items.map(item => `
            <div class="col-md-4 mb-4">
                <div class="card h-100">
                    ${item.image_url ? `
                        <img src="${item.image_url}" class="card-img-top" alt="${item.item_name}" style="height: 200px; object-fit: cover;">
                    ` : `
                        <div class="card-img-top bg-light d-flex align-items-center justify-content-center" style="height: 200px;">
                            <i class="fas fa-image fa-3x text-muted"></i>
                        </div>
                    `}
                    <div class="card-body">
                        <h5 class="card-title">${item.item_name}</h5>
                        <p class="card-text">
                            <small class="text-muted">
                                <i class="fas fa-tag me-1"></i>${item.category}<br>
                                <i class="fas fa-map-marker-alt me-1"></i>${item.location}
                            </small>
                        </p>
                        <p class="card-text">${item.description.substring(0, 100)}${item.description.length > 100 ? '...' : ''}</p>
                        <span class="badge ${getStatusBadge(item.status)}">${item.status}</span>
                    </div>
                </div>
            </div>
        `).join('');
    }

    function getStatusBadge(status) {
        const badges = {
            'pending': 'badge-pending',
            'confirmed': 'badge-confirmed', 
            'rejected': 'badge-rejected',
            'missing': 'badge-missing'
        };
        return badges[status] || 'bg-secondary';
    }

    // Initial load
    loadLostItems();

    // Real-time subscription (optional)
    const channel = supabase
        .channel('lost-found-changes')
        .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'lost_found_items'
        }, () => {
            loadLostItems(); // Reload on any change
        })
        .subscribe();

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        supabase.removeChannel(channel);
    });
});