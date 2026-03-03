// supabase-config.js

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// ✅ Supabase Configuration (NO SPACES in URLs)
const SUPABASE_URL = 'https://qkzrczbkjvtetomgqefe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_f938sa05N5zOw1n-xjavKQ_Dc_bI2pM'; // ✅ Your key here

// ✅ Create Supabase Client
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ✅ Constants
export const OWNER_EMAIL = 'umemarehan@gmail.com';

// ✅ Configuration Object
export const CONFIG = {
  supabaseUrl: SUPABASE_URL,
  ownerEmail: OWNER_EMAIL,
  tables: {
    profiles: 'profiles',
    lostFound: 'lost_found',
    complaints: 'complaints',
    volunteers: 'volunteers',
    notifications: 'notifications'
  }
};

// ✅ Get Current User
export async function getCurrentUser() {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
}

// ✅ Get Current Session
export async function getCurrentSession() {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    return session;
  } catch (error) {
    console.error('Error getting session:', error);
    return null;
  }
}

// ✅ Check if User is Admin/Owner
export async function isAdmin(user) {
  if (!user) return false;
  if (user.email === OWNER_EMAIL) return true;
  
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    
    return profile?.role === 'admin';
  } catch (error) {
    console.error('Error checking admin role:', error);
    return false;
  }
}

// ✅ Listen to Auth State Changes
export function onAuthStateChanged(callback) {
  return supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session?.user ?? null);
  });
}

// ✅ Helper: Format Supabase Error
export function formatError(error) {
  if (!error) return 'Unknown error';
  return error.message || error.error_description || JSON.stringify(error);
}

// ✅ Helper: Show Toast Notification
export function showToast(message, type = 'info') {
  // Create toast if not exists
  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.style.cssText = 'position:fixed;top:20px;right:20px;z-index:9999;';
    document.body.appendChild(toastContainer);
  }
  
  const toast = document.createElement('div');
  toast.className = `alert alert-${type} alert-dismissible fade show shadow`;
  toast.style.minWidth = '300px';
  toast.innerHTML = `
    ${message}
    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
  `;
  
  toastContainer.appendChild(toast);
  
  // Auto remove after 5 seconds
  setTimeout(() => toast.remove(), 5000);
}

// ✅ Initialize: Check connection on load
(async function init() {
  try {
    const { session } = await supabase.auth.getSession();
    console.log('✅ Supabase Connected', {
      url: SUPABASE_URL,
      authenticated: !!session,
      user: session?.user?.email || 'Guest'
    });
  } catch (error) {
    console.error('❌ Supabase Connection Error:', error);
  }
})();