# ashara events — Catering & Event Management Digital Menu

Ultra-lightweight, mobile-first catering & event management web application built with **pure HTML**, **Tailwind CSS**, **vanilla ES Modules**, **Firebase Firestore + Auth**, and **Cloudinary** image optimization.

## Project Structure

- `index.html` — Single-page application shell (Landing Page, 2-Column Category Grid, Dish Detail + Ratings + GPay Tipping, Connect Our Team, Secret Admin Panel)
- `css/styles.css` — Low-processor 60fps CSS (GPU-only `translate3d` left-to-right marquee, zero `backdrop-filter: blur()`, zero heavy shadows)
- `js/config.js` — Firebase & Cloudinary configuration placeholders
- `js/utils.js` — Cloudinary dynamic transforms (`f_auto,q_auto,w_400` / `w_800`), unsigned upload helper, `sessionStorage` cache, `localStorage` spam protection, UPI link builder
- `js/data-service.js` — Modular Firebase Firestore & Auth integration with automatic Preview Mode fallback before keys are added
- `js/app.js` — SPA router, secret navbar triple-tap trigger, live ticker, guest rating drawers, and Admin dashboard
- `firestore.rules` — Firestore security rules (public menu/marquee reads, private `staff_ratings` protected for admins only)
- `wrangler.jsonc`, `_headers`, `.assetsignore` — Cloudflare Workers Static Assets & Cloudflare Pages deployment config
- `vercel.json` — Clean static hosting & security headers for Vercel

## Setup Instructions

### 1. Configure Firebase
1. Create a project in [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Sign-in method → Email/Password** and add your Admin user(s).
3. Enable **Firestore Database** and paste the contents of `firestore.rules` into the **Rules** tab.
4. Register a **Web App** in Project Settings and copy `firebaseConfig` into `js/config.js`.

### 2. Configure Cloudinary
1. Create a free [Cloudinary](https://cloudinary.com/) account.
2. Go to **Settings → Upload → Upload presets → Add upload preset**.
3. Set **Signing Mode** to **Unsigned** and save the preset name.
4. Paste your `cloudName` and `uploadPreset` into `js/config.js`.

### 3. Deploy to Cloudflare (Recommended)
**Option A — Via GitHub (Cloudflare Dashboard, zero CLI):**
1. Push this directory to a GitHub repository.
2. Open [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages** (or **Workers**) → **Import an existing Git repository**.
3. Use:
   - **Framework preset:** `None`
   - **Build command:** *(leave empty)*
   - **Build output directory:** `/` (or `.`)
4. Click **Save and Deploy**.

**Option B — Direct CLI Deploy (Wrangler):**
```bash
npx wrangler login
npx wrangler deploy
```

### 4. Alternative: Deploy to Vercel via GitHub
1. Push this directory to a GitHub repository.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Other**, Build Command: *none*, Output Directory: `.`).
3. Deploy — your live menu URL is ready for event QR codes.

## Secret Admin Access
Triple-tap (or triple-click) anywhere on the top **ashara events** Navbar within **1.5 seconds** to open the Admin Sign-In modal.
