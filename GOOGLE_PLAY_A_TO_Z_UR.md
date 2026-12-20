# PAK PARTY — A to Z مکمل لانچ اور Google Play گائیڈ (اردو)

> **اہم سکیورٹی ہدایت:** اپنے GitHub، Supabase، یا Google Play کے **پاس ورڈ** یا **`service_role` سیکرٹ کیز** کبھی کسی کو چیٹ میں نہ بھیجیں۔ یہ تمام کام نیچے دیے گئے سادہ قدموں سے آپ خود 100% محفوظ طریقے سے کر سکتے ہیں۔

---

## مرحلہ 1: نیا کوڈ GitHub پر پش کریں
1. AI Studio میں اوپر **GitHub** بٹن دبائیں اور تازہ ترین تبدیلیاں اپنے GitHub ریپو میں اپ ڈیٹ کر دیں۔
2. اس میں اب یہ نئی فائلیں بھی خودکار شامل ہو چکی ہیں:
   - `render.yaml` (Render پر ایک کلک آن لائن ڈپلائی کے لیے)
   - `capacitor.config.json` (Android `.aab` ایپ بنانے کے لیے)
   - `public/privacy-policy.html` (Google Play Console کے Privacy Policy لنک کے لیے)
   - `supabase/schema.sql` (**Ban by ID** سمیت پورا ڈیٹابیس)

---

## مرحلہ 2: Supabase ڈیٹابیس سیٹ اپ کریں (صرف 2 منٹ)
1. **[supabase.com](https://supabase.com)** پر جا کر **New Project** بنائیں۔
2. بائیں مینو سے **SQL Editor → New Query** کھولیں۔
3. GitHub کی **`supabase/schema.sql`** فائل کا پورا کوڈ پیسٹ کر کے **Run** دبائیں۔
4. **Authentication → Providers → Google** آن کر کے اپنا Google OAuth Client ID / Secret شامل کریں۔
5. ایک بار ایپ میں لاگ اِن کریں، پھر Supabase `profiles` ٹیبل سے اپنا UUID لے کر **SQL Editor** میں چلائیں تاکہ آپ **Manager Admin** بن جائیں:
   ```sql
   update public.profiles
   set role = 'manager'
   where id = 'YOUR_AUTH_USER_UUID';
   ```
6. **کسی بھی یوزر کی ID نمبر لکھ کر بین کرنے کا SQL طریقہ:**
   ```sql
   select public.admin_moderate_by_public_id('100002', 'ban', 'Policy violation');
   ```
   *(اور ایپ کے اندر **Mine → Admin Panel → Quick Ban / Moderate by User ID** سے بھی سیدھا بین کر سکتے ہیں۔)*

---

## مرحلہ 3: Render.com پر ایپ آن لائن کریں (وائٹ پیج کا مستقل حل)
1. **[render.com](https://render.com)** کھولیں اور **Sign in with GitHub** کریں۔
2. **New + → Blueprint** (یا **Web Service**) منتخب کریں اور اپنی GitHub ریپو چنیں۔
3. `render.yaml` کی وجہ سے یہ سیٹنگز خودکار لگ جائیں گی:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npx tsx server.ts`
   - **NODE_ENV:** `production`
4. **Deploy** دبا دیں۔ 2–3 منٹ میں آپ کو لائیو HTTPS لنک مل جائے گا (مثلاً `https://pak-party-app.onrender.com`)۔
5. آپ کا **Privacy Policy لنک** فوراً یہاں تیار ہوگا:
   `https://pak-party-app.onrender.com/privacy-policy.html`

---

## مرحلہ 4: Google Play کے لیے Android ایپ (`.aab`) بنائیں
اپنے کمپیوٹر (یا Android Studio والے PC) پر ٹرمینل میں صرف یہ کمانڈز چلائیں:
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
**Android Studio** کھلنے پر:
1. اوپر مینو سے **Build → Generate Signed Bundle / APK...** دبائیں۔
2. **Android App Bundle (.aab)** منتخب کریں۔
3. اپنا نیا Keystore بنا کر پاس ورڈ محفوظ جگہ لکھ لیں۔
4. **`app-release.aab`** فائل تیار ہو جائے گی!

*(یاد دہانی: پبلک لانچ سے پہلے Google Play Billing Library اور لائیو آواز کے لیے Agora/LiveKit SDK کو Android پروجیکٹ میں جوڑیں، اور `supabase/functions/verify-google-play-purchase` کو Supabase Secrets کے ساتھ deploy کریں۔)*

---

## مرحلہ 5: Google Play Console پر پبلش کریں
1. **[play.google.com/console](https://play.google.com/console)** پر Developer اکاؤنٹ کھولیں ($25 ایک بار کی فیس)۔
2. **Create App** → نام: **`PAK PARTY`**، زبان: English / Urdu، قسم: **App**۔
3. **App Content** میں اپنا Render والا **Privacy Policy لنک** ڈالیں۔
4. Store Listing میں لوگو، اسکرین شاٹس اور مختصر تفصیل لگائیں۔
5. **Testing → Internal testing** میں اپنی **`app-release.aab`** اپلوڈ کریں، خود موبائل پر چیک کریں، اور پھر **Production** میں پبلش کر دیں!
