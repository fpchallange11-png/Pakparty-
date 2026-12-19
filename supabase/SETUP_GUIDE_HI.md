# PAK PARTY — Step-by-Step GitHub & Supabase Setup Guide (Hindi / Hinglish)

Ye guide aapko apna poora **PAK PARTY** project **GitHub** aur **Supabase** par khud ke haathon se chalane, modify karne, aur deploy karne ke exact steps deti hai.

---

## Step 1: Code ko apne GitHub account par bhejein
1. AI Studio chat mein neeche diye gaye **GitHub** button par click karein.
2. Apna GitHub account connect karein aur naya repository banayein (jaise `pak-party-app`).
3. Saari files automatically aapke GitHub repo mein push ho jayengi.
4. Agar aap apne laptop/PC par edit karna chahte hain:
   ```bash
   git clone https://github.com/YOUR_USERNAME/pak-party-app.git
   cd pak-party-app
   npm install
   npm run dev
   ```
   Browser mein `http://localhost:3000` open karein.

---

## Step 2: Supabase Database Setup karein
1. [supabase.com](https://supabase.com) par sign in karein aur **New Project** banayein.
2. Left menu se **SQL Editor → New Query** kholein.
3. GitHub repo ki file **`supabase/schema.sql`** ka poora code copy karke SQL Editor mein paste karein aur **Run** button dabayein.
   - Isse saare tables (`profiles`, `rooms`, `room_seats`, `mic_requests`, `room_messages`, `direct_messages`, `official_announcements`, `gifts`, `coin_packages`, `vip_plans`, `gift_transactions`, `billing_orders`, `audit_logs`) aur security rules (RLS) ban jayenge.
   - **Ban by ID** SQL function `public.admin_moderate_by_public_id` bhi ready ho jayega!

---

## Step 3: Google Login (Gmail) on karein
1. Supabase Dashboard → **Authentication → Providers → Google** open karein.
2. Google Cloud Console se apna **OAuth Client ID** aur **Client Secret** paste karke Save karein.
3. **Authentication → URL Configuration** mein apna live app URL add karein (aur local testing ke liye `http://localhost:3000`).

---

## Step 4: Apne aap ko Manager Admin banayein
1. App mein apni Gmail se ek baar signup/login karein.
2. Supabase Dashboard → **Table Editor → profiles** mein apni row ka `id` (UUID) copy karein.
3. **SQL Editor** mein ye command ek baar run karein:
   ```sql
   update public.profiles
   set role = 'manager'
   where id = 'YOUR_AUTH_USER_UUID';
   ```
   *(Note: Manager aur Super Admin ko koi free Coins, VIP, ya frame nahi milte.)*

---

## Step 5: Kisi bhi User ko ID Number likh kar Ban kaise karein
- **App ke andar (Live App):**
  1. **Mine → Admin Panel** open karein (sirf Staff/Manager ko dikhta hai).
  2. Top par **Quick Ban / Moderate by User ID** box mein kisi ka bhi ID number likhein (jaise `PP-100002` ya sirf `100002`).
  3. **Ban Permanently** (ya Suspend / Restore) select karein, reason likhein, aur **Ban ID** dabayein.
  4. User turant logout/ban ho jata hai aur action Audit Log mein save ho jata hai.
- **Supabase SQL Editor se (direct):**
  ```sql
  select public.admin_moderate_by_public_id('100002', 'ban', 'Policy violation');
  ```
  *(Unban / Restore karne ke liye `'restore'` aur temporary suspend ke liye `'suspend'` aur days number pass karein.)*

---

## Step 6: Production / Live App Deploy karein
1. Node/Express + WebSocket full-stack app ko **Render**, **Railway**, **Fly.io**, ya **Cloud Run** par apne GitHub repo se connect karein:
   - Build command: `npm run build`
   - Start command: `npm start`
2. Google Play Billing receipt verification ke liye **`supabase/functions/verify-google-play-purchase/index.ts`** ko Supabase CLI se deploy karein aur secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_PLAY_PACKAGE_NAME`, `GOOGLE_PLAY_ACCESS_TOKEN`) sirf **Supabase Edge Function Secrets** mein rakhein.
3. Kisi bhi naye feature ke baad `git add . && git commit -m "update" && git push` karein — aapka live app update ho jayega!
