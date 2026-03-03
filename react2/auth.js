// auth.js
// ✅ Imports MUST be at the top for ES modules
import { 
  supabase, 
  getCurrentUser, 
  getCurrentSession,
  isAdmin,
  onAuthStateChanged,
  OWNER_EMAIL,
  showToast 
} from './supabase-config.js';

// ✅ DOM Elements (with null checks)
const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');
const showSignup = document.getElementById('showSignup');
const showLogin = document.getElementById('showLogin');
const logoutBtn = document.getElementById('logoutBtn');
const alertMessage = document.getElementById('alertMessage');

// ✅ Page Configuration
const PUBLIC_PAGES = ['index.html', 'login.html', ''];
const currentPage = window.location.pathname.split('/').pop();

// ==========================================
// ✅ AUTH FUNCTIONS
// ==========================================

// Show Alert Helper
function showAlert(message, type = 'info') {
  if (!alertMessage) return;
  alertMessage.className = `alert alert-${type} alert-dismissible fade show`;
  alertMessage.innerHTML = `${message} <button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
  alertMessage.classList.remove('d-none');
  setTimeout(() => alertMessage.classList.add('d-none'), 5000);
}

// Set Button Loading State
function setLoading(button, loading = true, originalText = '') {
  if (!button) return;
  if (loading) {
    button.dataset.originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Processing...';
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.originalText || originalText;
  }
}

// ✅ Sign Up with Profile Sync
async function handleSignUp(name, email, password) {
  try {
    const { data: { user }, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
       data: { full_name: name } // Store in raw_user_meta_data
      }
    });

    if (error) throw error;
    if (!user) throw new Error('Signup failed: No user returned');

    // ✅ Sync with profiles table (trigger may not fire instantly)
    await supabase.from('profiles').upsert({
      id: user.id,
      email: email,
      full_name: name,
      role: 'user',
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });

    return { success: true, user };
  } catch (error) {
    console.error('Signup error:', error);
    return { success: false, error: error.message };
  }
}

// ✅ Sign In
async function handleSignIn(email, password) {
  try {
    const { data: { user, session }, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    if (!user) throw new Error('Login failed: No user returned');

    return { success: true, user, session };
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, error: error.message };
  }
}

// ✅ Sign Out
async function handleSignOut() {
  try {
    await supabase.auth.signOut();
    return { success: true };
  } catch (error) {
    console.error('Logout error:', error);
    return { success: false, error: error.message };
  }
}

// ✅ Redirect Based on User Role
function redirectAfterLogin(user) {
  if (!user) return;
  
  // Check if admin/owner
  if (user.email === OWNER_EMAIL) {
    window.location.href = 'dashboard.html?admin=true';
  } else {
    // Check profile role
    supabase.from('profiles').select('role').eq('id', user.id).single()
      .then(({  profile }) => {
        if (profile?.role === 'admin') {
          window.location.href = 'dashboard.html?admin=true';
        } else {
          window.location.href = 'dashboard.html';
        }
      })
      .catch(() => {
        // Fallback: regular user
        window.location.href = 'dashboard.html';
      });
  }
}

// ==========================================
// ✅ EVENT LISTENERS
// ==========================================

// Toggle: Show Signup Form
if (showSignup) {
  showSignup.addEventListener('click', (e) => {
    e.preventDefault();
    if (loginForm) loginForm.style.display = 'none';
    if (signupForm) signupForm.style.display = 'block';
    if (alertMessage) alertMessage.classList.add('d-none');
  });
}

// Toggle: Show Login Form
if (showLogin) {
  showLogin.addEventListener('click', (e) => {
    e.preventDefault();
    if (signupForm) signupForm.style.display = 'none';
    if (loginForm) loginForm.style.display = 'block';
    if (alertMessage) alertMessage.classList.add('d-none');
  });
}

// ✅ Login Form Submit
if (loginForm) {
  loginForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const email = document.getElementById('email')?.value.trim();
    const password = document.getElementById('password')?.value;
    const submitBtn = document.getElementById('loginBtn') || this.querySelector('button[type="submit"]');

    if (!email || !password) {
      showAlert('Please enter email and password', 'warning');
      return;
    }

    // Loading state
    setLoading(submitBtn, true, 'Login');

    try {
      const result = await handleSignIn(email, password);
      
      if (result.success) {
        showAlert('Login successful! Redirecting...', 'success');
        redirectAfterLogin(result.user);
      } else {
        showAlert('Login failed: ' + result.error, 'danger');
      }
    } finally {
      setLoading(submitBtn, false, 'Login');
    }
  });
}

// ✅ Signup Form Submit
if (signupForm) {
  signupForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const name = document.getElementById('signupName')?.value.trim();
    const email = document.getElementById('signupEmail')?.value.trim();
    const password = document.getElementById('signupPassword')?.value;
    const confirmPassword = document.getElementById('signupConfirmPassword')?.value;
    const submitBtn = document.getElementById('signupBtn') || this.querySelector('button[type="submit"]');

    // Validation
    if (!name || !email || !password) {
      showAlert('Please fill all required fields', 'warning');
      return;
    }
    
    if (password.length < 6) {
      showAlert('Password must be at least 6 characters', 'warning');
      return;
    }
    
    if (password !== confirmPassword) {
      showAlert('Passwords do not match!', 'danger');
      return;
    }

    // Loading state
    setLoading(submitBtn, true, 'Sign Up');

    try {
      const result = await handleSignUp(name, email, password);
      
      if (result.success) {
        showAlert('Registration successful! Please check your email for verification.', 'success');
        // Auto-login or redirect to login
        setTimeout(() => {
          if (showLogin) showLogin.click();
        }, 2000);
      } else {
        showAlert('Signup failed: ' + result.error, 'danger');
      }
    } finally {
      setLoading(submitBtn, false, 'Sign Up');
    }
  });
}

// ✅ Logout Button
if (logoutBtn) {
  logoutBtn.addEventListener('click', async function(e) {
    e.preventDefault();
    
    const result = await handleSignOut();
    
    if (result.success) {
      showToast('Logged out successfully', 'info');
      window.location.href = 'index.html';
    } else {
      showAlert('Logout failed: ' + result.error, 'danger');
    }
  });
}

// ==========================================
// ✅ AUTH STATE LISTENER (GLOBAL)
// ==========================================
onAuthStateChanged(async (event, user) => {
  const isPublicPage = PUBLIC_PAGES.includes(currentPage);
  
  // ✅ Protect authenticated pages
  if (!user && !isPublicPage) {
    console.log('No session, redirecting to login...');
    window.location.href = 'index.html';
    return;
  }
  
  // ✅ Auto-redirect logged-in users away from login page
  if (user && isPublicPage) {
    console.log('Already logged in, redirecting to dashboard...');
    window.location.href = 'dashboard.html';
    return;
  }
  
  // ✅ Update UI based on auth state
  if (user) {
    // Show navbar if on dashboard pages
    const navbar = document.getElementById('mainNavbar');
    if (navbar) navbar.classList.remove('d-none');
    
    // Hide login section if on index
    const loginSection = document.getElementById('loginSection');
    if (loginSection) loginSection.classList.add('d-none');
    
    // Show dashboard if on index and logged in
    const dashboardContainer = document.getElementById('dashboard-container');
    if (dashboardContainer && isPublicPage) {
      loginSection?.classList.add('d-none');
      dashboardContainer.classList.remove('hidden');
    }
    
    // Check admin status for UI updates
    const adminLink = document.getElementById('adminLink');
    const adminPanel = document.getElementById('admin-panel') || document.getElementById('ownerContent');
    
    if (await isAdmin(user)) {
      if (adminLink) adminLink.style.display = 'block';
      if (adminPanel) adminPanel.classList.remove('d-none');
    }
  }
});

// ==========================================
// ✅ INIT: Run on Load
// ==========================================
(async function initAuth() {
  console.log('🔐 Auth module initialized');
  
  // Check session on page load
  const session = await getCurrentSession();
  
  if (session?.user) {
    console.log('✅ User authenticated:', session.user.email);
    
    // If on login page but already logged in, redirect
    if (PUBLIC_PAGES.includes(currentPage)) {
      window.location.href = 'dashboard.html';
    }
  } else {
    console.log('⚪ No active session');
  }
})();