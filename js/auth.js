// ============================================================
// auth.js — Authentication & Session Management
// ============================================================
// This file handles everything related to user accounts:
//   - Sign up (create account)
//   - Sign in (log in)
//   - Sign out (log out)
//   - Get the current logged-in user
//   - Protect pages that require login (requireAuth)
//   - Redirect users to the correct page based on their role
//
// HOW SUPABASE AUTH WORKS:
//   Supabase uses email + password authentication.
//   When a user signs up, Supabase creates a row in auth.users.
//   Our database trigger then auto-creates a row in profiles.
//   When a user signs in, Supabase gives us a session token
//   (stored in localStorage) that authenticates all future requests.
// ============================================================

/**
 * Sign up a new user.
 * 
 * @param {string} email    - User's email address
 * @param {string} password - User's chosen password (min 6 chars)
 * @param {string} name     - User's full name
 * @param {string} role     - 'student' or 'organizer'
 * @param {string} department - User's department (optional)
 * @returns {object} { data, error } — data contains the new user if successful
 * 
 * WHAT HAPPENS UNDER THE HOOD:
 *   1. Supabase creates the user in auth.users
 *   2. Our trigger (handle_new_user) fires and creates a profiles row
 *   3. The metadata (name, role, department) is stored in both places
 */
async function signUp(email, password, name, role = 'student', department = '') {
    const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
            data: {
                // This metadata is passed to our trigger function
                // which reads it to populate the profiles table
                name: name,
                role: role,
                department: department
            }
        }
    });

    if (error) {
        console.error('Sign up error:', error.message);
        return { data: null, error };
    }

    console.log('Sign up successful:', data.user?.email);
    return { data, error: null };
}


/**
 * Sign in an existing user.
 * 
 * @param {string} email    - User's email address
 * @param {string} password - User's password
 * @returns {object} { data, error }
 * 
 * After sign-in, the session token is automatically stored
 * in localStorage by the Supabase SDK. All subsequent
 * database queries will include this token, and RLS policies
 * will use it to determine what the user can access.
 */
async function signIn(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        console.error('Sign in error:', error.message);
        return { data: null, error };
    }

    console.log('Sign in successful:', data.user?.email);
    return { data, error: null };
}


/**
 * Sign out the current user.
 * 
 * This clears the session token from localStorage.
 * After calling this, the user will need to sign in again.
 * We redirect them to the login page.
 */
async function signOut() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error('Sign out error:', error.message);
        return;
    }

    console.log('Signed out successfully');
    window.location.href = '/login.html';
}


/**
 * Get the currently logged-in user's data.
 * 
 * @returns {object|null} The user object, or null if not logged in.
 * 
 * This checks the session stored in localStorage.
 * It does NOT make a network request — it's instant.
 */
async function getUser() {
    const { data: { user }, error } = await supabaseClient.auth.getUser();

    if (error || !user) {
        return null;
    }

    return user;
}


/**
 * Get the current user's profile from the profiles table.
 * 
 * @returns {object|null} The profile row, or null if not found.
 * 
 * This DOES make a network request to Supabase to fetch
 * the full profile (including role, department, interests).
 * Use this when you need more than just the auth user data.
 */
async function getUserProfile() {
    const user = await getUser();
    if (!user) return null;

    const { data, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    if (error) {
        console.error('Error fetching profile:', error.message);
        return null;
    }

    return data;
}


/**
 * Protect a page so only certain roles can access it.
 * 
 * @param {string|string[]} allowedRoles - Role(s) that can access this page.
 *                                          e.g. 'organizer' or ['organizer', 'admin']
 * 
 * HOW TO USE:
 *   Put this at the top of any page's <script> block:
 *     requireAuth('organizer');           // only organizers
 *     requireAuth(['organizer', 'admin']); // organizers and admins
 *     requireAuth();                       // any logged-in user
 * 
 * If the user isn't logged in, they're redirected to login.html.
 * If they're logged in but have the wrong role, they're sent to index.html.
 */
async function requireAuth(allowedRoles = null) {
    const user = await getUser();

    // Not logged in → go to login page
    if (!user) {
        window.location.href = '/login.html';
        return null;
    }

    // If no role restriction, any logged-in user is fine
    if (!allowedRoles) {
        return user;
    }

    // Normalize to array
    if (typeof allowedRoles === 'string') {
        allowedRoles = [allowedRoles];
    }

    // Fetch profile to check role
    const profile = await getUserProfile();

    if (!profile || !allowedRoles.includes(profile.role)) {
        // Wrong role → send them to the student page
        console.warn('Access denied. Role:', profile?.role, 'Required:', allowedRoles);
        window.location.href = '/index.html';
        return null;
    }

    return user;
}


/**
 * Redirect user to the correct page based on their role.
 * Called after successful login.
 * 
 * @param {string} role - The user's role from their profile
 */
function redirectByRole(role) {
    switch (role) {
        case 'admin':
            window.location.href = '/admin.html';
            break;
        case 'organizer':
            window.location.href = '/dashboard.html';
            break;
        case 'student':
        default:
            window.location.href = '/index.html';
            break;
    }
}


/**
 * Update the navigation bar to show the user's state.
 * 
 * If logged in: show user name + logout button
 * If not logged in: show login button
 * 
 * Call this on every page load to keep the nav consistent.
 * It looks for elements with these IDs in your HTML:
 *   #nav-user-name  — span to show user's name
 *   #nav-login-btn  — the login button (hidden when logged in)
 *   #nav-user-menu  — the user dropdown (shown when logged in)
 *   #nav-logout-btn — the logout button inside the dropdown
 */
async function updateNavAuth() {
    const user = await getUser();
    const loginBtn = document.getElementById('nav-login-btn');
    const userMenu = document.getElementById('nav-user-menu');
    const userName = document.getElementById('nav-user-name');
    const logoutBtn = document.getElementById('nav-logout-btn');

    if (user) {
        // User is logged in
        const profile = await getUserProfile();
        
        if (loginBtn) loginBtn.classList.add('d-none');
        if (userMenu) userMenu.classList.remove('d-none');
        if (userName) userName.textContent = profile?.name || user.email;
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                signOut();
            });
        }
    } else {
        // User is NOT logged in
        if (loginBtn) loginBtn.classList.remove('d-none');
        if (userMenu) userMenu.classList.add('d-none');
    }
}


// ---- Listen for auth state changes ----
// This fires when the user logs in, logs out, or their token refreshes.
// We use it to keep the UI in sync.
supabaseClient.auth.onAuthStateChange((event, session) => {
    console.log('Auth state changed:', event);

    if (event === 'SIGNED_OUT') {
        // Clear any cached user data
        console.log('User signed out');
    }
});
