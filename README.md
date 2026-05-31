# Campus Flow

A modular, theme-agnostic university event management and discovery platform.

## Tech Stack
- **Frontend**: HTML, CSS, JavaScript (vanilla)
- **Styling**: Bootstrap 5 (CDN)
- **Database**: Supabase (PostgreSQL)
- **Deployment**: Vercel

## Setup
1. Create a free [Supabase](https://supabase.com) project
2. Run `supabase-schema.sql` in the Supabase SQL Editor
3. Copy your Project URL and anon key into `js/supabase.js`
4. Open `index.html` in a browser (or use VS Code Live Server)

## Features
- 🔍 Student event discovery with real-time filtering
- 🎨 Dynamic theme engine (each event gets a unique look)
- 🧩 7 pluggable modules (registration, schedule, voting, QR check-in, etc.)
- 📊 Organizer dashboard with analytics
- 🔐 Role-based access (student / organizer / admin)

## Deployment
Push to GitHub, connect to [Vercel](https://vercel.com), and deploy. See the walkthrough for detailed steps.
