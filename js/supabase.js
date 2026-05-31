// ============================================================
// supabase.js — Supabase Client Initialization
// ============================================================
// This file creates a single Supabase client instance that
// every other JS file imports. The client handles:
//   - Authentication (sign up, sign in, sessions)
//   - Database queries (select, insert, update, delete)
//   - Real-time subscriptions (if needed later)
//
// HOW IT WORKS:
//   The Supabase JS SDK is loaded via CDN in each HTML file
//   (as a <script> tag). That gives us a global object called
//   `supabase` with a method `createClient(url, key)`.
//   We call that here and store the result.
//
// SETUP:
//   1. Go to your Supabase dashboard → Settings → API
//   2. Copy your Project URL and paste it below
//   3. Copy your anon/public key and paste it below
// ============================================================

// REPLACE WITH YOUR SUPABASE URL
// It looks like: https://abcdefghij.supabase.co
const SUPABASE_URL = 'https://YOUR-PROJECT-ID.supabase.co';

// REPLACE WITH YOUR ANON KEY
// It looks like: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ...
const SUPABASE_ANON_KEY = 'your-anon-key-here';

// ---- Create the client ----
// `supabase` (lowercase) is the global object from the CDN script.
// `supabaseClient` is OUR initialized client that we'll use everywhere.
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---- Make it available to other scripts ----
// Since we're not using ES modules (import/export), we attach it
// to the window object so any script loaded after this one can access it.
window.supabaseClient = supabaseClient;
