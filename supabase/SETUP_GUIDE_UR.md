# PAK PARTY — GitHub اور Supabase سیٹ اپ گائیڈ

یہ فائلیں آپ کے اپنے **Supabase اکاؤنٹ، اپنے GitHub ریپو اور اپنی ویب سائٹ/ڈومین** پر چلانے کے لیے تیار کی گئی ہیں۔ کلائنٹ کوڈ میں کہیں بھی `service_role` یا کوئی خفیہ پاس ورڈ شامل نہیں۔

## مرحلہ 1: Supabase پروجیکٹ بنائیں
1. [supabase.com](https://supabase.com) پر اپنا اکاؤنٹ بنائیں اور **New Project** کھولیں۔
2. بائیں مینو سے **SQL Editor** میں جائیں اور **`supabase/schema.sql`** کا پورا کوڈ پیسٹ کر کے **Run** دبا دیں۔
   - اس سے تمام ٹیبلز (`app_config`, `gifts` 16 تحائف, `coin_packages` 6 پیکیجز, `vip_plans` 4 لیولز, `profiles`, `rooms`, `room_seats`, `mic_requests`, `room_messages`, `gift_transactions`, `billing_orders`, `audit_logs`) اور **RLS** پالیسیاں خودکار بن جائیں گی۔
   - تمام مالی کارروائیاں صرف سرور کے PostgreSQL فنکشنز (`send_gift`, `purchase_vip`, `set_bff`, `remove_bff`, `admin_set_role`, `admin_moderate_user`, `close_room`) میں ہوں گی۔

## مرحلہ 2: Google Auth (Gmail) آن کریں
1. Supabase Dashboard → **Authentication → Providers → Google** کو آن کریں۔
2. Google Cloud Console سے اپنا **OAuth Client ID** اور **Client Secret** شامل کریں۔
3. **Authentication → URL Configuration** میں اپنی ویب سائٹ کا ڈومین شامل کریں۔

## مرحلہ 3: پہلا مینیجر اکاؤنٹ بنائیں
اپنے Gmail سے ایپ میں لاگ اِن کریں، پھر Supabase SQL Editor میں صرف ایک بار یہ کمانڈ چلائیں:
```sql
update public.profiles
set role = 'manager'
where id = 'YOUR_AUTH_USER_UUID';
```
*(نوٹ: مینیجر اور سپر ایڈمن کو کوئی مفت کوائن، مفت VIP یا مفت فریم نہیں ملتے۔)*

## مرحلہ 4: Google Play Billing Edge Function (پروڈکشن کے لیے)
`supabase/functions/verify-google-play-purchase/index.ts` کو اپنے Supabase CLI سے deploy کریں اور یہ Secrets صرف **Supabase Edge Function Secrets** میں رکھیں:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GOOGLE_PLAY_PACKAGE_NAME`
- `GOOGLE_PLAY_ACCESS_TOKEN`

## مرحلہ 5: GitHub پر اپلوڈ اور پبلش کریں
- **آسان سنگل HTML طریقہ:** `supabase/pak_party_standalone.html` میں صرف اپنی `YOUR_SUPABASE_URL` اور `YOUR_SUPABASE_ANON_KEY` (صرف `anon` کلید!) درج کریں، اسے GitHub پر `index.html` کے نام سے اپلوڈ کریں اور **GitHub Pages** یا **Netlify / Vercel** پر پبلش کر دیں۔
- **مکمل ایپ طریقہ:** اس پورے پروجیکٹ کو GitHub پر اپلوڈ کر کے Vercel / Cloud Run / Render پر پبلش کریں۔
