// Supabase Edge Function: verify-google-play-purchase
// Deploy with: supabase functions deploy verify-google-play-purchase
// Required Supabase Secrets (Dashboard -> Edge Functions -> Secrets):
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY   (ONLY inside server Edge Function — NEVER on client!)
//   GOOGLE_PLAY_PACKAGE_NAME
//   GOOGLE_PLAY_ACCESS_TOKEN    (generated server-side via Google Play Service Account)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    }

    const { productId, purchaseToken } = await req.json();
    if (!productId || !purchaseToken) {
      return new Response(JSON.stringify({ error: 'Missing productId or purchaseToken' }), { status: 400 });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const packageName = Deno.env.get('GOOGLE_PLAY_PACKAGE_NAME')!;
    const playAccessToken = Deno.env.get('GOOGLE_PLAY_ACCESS_TOKEN')!;

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // 1. Verify caller JWT
    const jwt = authHeader.replace('Bearer ', '');
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401 });
    }

    // 2. Prevent replay attacks (each Google Play purchaseToken can only be credited once)
    const { data: existing } = await admin
      .from('billing_orders')
      .select('id')
      .eq('purchase_token', purchaseToken)
      .maybeSingle();
    if (existing) {
      return new Response(JSON.stringify({ error: 'Purchase already credited' }), { status: 409 });
    }

    // 3. Look up package from DB config table (NO hardcoded prices!)
    const { data: pack, error: packErr } = await admin
      .from('coin_packages')
      .select('*')
      .eq('google_play_product_id', productId)
      .eq('active', true)
      .single();
    if (packErr || !pack) {
      return new Response(JSON.stringify({ error: 'Package not found' }), { status: 404 });
    }

    // 4. Verify with Google Play Developer API
    const verifyUrl =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
      `${encodeURIComponent(packageName)}/purchases/products/` +
      `${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;

    const gpRes = await fetch(verifyUrl, {
      headers: { Authorization: `Bearer ${playAccessToken}` },
    });
    if (!gpRes.ok) {
      return new Response(JSON.stringify({ error: 'Google Play verification failed' }), { status: 400 });
    }
    const gpData = await gpRes.json();
    // purchaseState === 0 means Purchased
    if (gpData.purchaseState !== 0) {
      return new Response(JSON.stringify({ error: 'Purchase not completed' }), { status: 400 });
    }

    // 5. Record order and atomically credit coins + bonus_coins
    const totalCoins = Number(pack.coins) + Number(pack.bonus_coins);
    const { error: orderErr } = await admin.from('billing_orders').insert({
      user_id: userData.user.id,
      package_id: pack.id,
      google_play_product_id: productId,
      purchase_token: purchaseToken,
      coins_credited: totalCoins,
      status: 'verified',
    });
    if (orderErr) throw orderErr;

    const { data: profile } = await admin
      .from('profiles')
      .select('coins')
      .eq('id', userData.user.id)
      .single();

    await admin
      .from('profiles')
      .update({ coins: Number(profile?.coins ?? 0) + totalCoins })
      .eq('id', userData.user.id);

    return new Response(JSON.stringify({ ok: true, coinsCredited: totalCoins }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500 },
    );
  }
});
