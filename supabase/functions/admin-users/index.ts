// Bigasan "admin-users" Edge Function
// Creates users, resets passwords and disables/enables accounts.
// Runs on Supabase's servers, so the secret key never reaches the phone or the browser.
//
// Deploy: Supabase Dashboard → Edge Functions → Deploy a new function → Via Editor,
// name it  admin-users , paste this whole file, then turn OFF "Verify JWT"
// (this function checks who is calling by itself, because first-time setup has no user yet).

import { createClient } from 'npm:@supabase/supabase-js@2';

const EMAIL_DOMAIN = 'users.bigasan.app'; // must match src/lib/backend/supabase.ts

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

function secretKey(): string {
  // New-style keys first, then the legacy service_role key
  const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, string>;
      if (keys.default) return keys.default;
      const first = Object.values(keys)[0];
      if (first) return first;
    } catch { /* fall through */ }
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('No secret key available to the function');
  return legacy;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { autoRefreshToken: false, persistSession: false },
});

const USERNAME_RE = /^[a-z0-9._-]{3,20}$/;
const cleanUsername = (u: unknown) => String(u ?? '').trim().toLowerCase().replace(/^@/, '');
const roleLabel = (r: string) => (r === 'owner' ? 'Owner' : 'Developer');

async function audit(actor: string, kind: string, detail: string, device: string) {
  await admin.from('audit_log').insert({ actor, kind, detail, device: device.slice(0, 80) });
}

function checkPassword(pw: unknown): string {
  const p = String(pw ?? '');
  if (p.length < 8) throw new Error('Password must be at least 8 characters.');
  return p;
}

async function createAccount(opts: { name: string; username: string; role: string; password: string; mustChange: boolean }) {
  const { data, error } = await admin.auth.admin.createUser({
    email: `${opts.username}@${EMAIL_DOMAIN}`,
    password: opts.password,
    email_confirm: true, // no emails are ever sent; usernames are what people type
  });
  if (error || !data.user) {
    throw new Error(error?.message?.includes('already') ? 'That username is taken.' : error?.message ?? 'Could not create the user.');
  }
  const { error: pErr } = await admin.from('profiles').insert({
    id: data.user.id,
    username: opts.username,
    name: opts.name,
    role: opts.role,
    must_change_password: opts.mustChange,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id); // undo half-made account
    throw new Error(pErr.message.includes('duplicate') ? 'That username is taken.' : pErr.message);
  }
  return data.user.id;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  try {
    const body = await req.json();
    const action = String(body.action ?? '');
    const device = String(body.device ?? '');

    // ---- First-time setup: only works while no account with that role exists ----
    if (action === 'bootstrap') {
      const role = body.role === 'developer' ? 'developer' : 'owner';
      const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', role);
      if ((count ?? 0) > 0) return json({ error: 'Setup was already done.' }, 403);
      const username = cleanUsername(body.username);
      if (!USERNAME_RE.test(username)) throw new Error('Username must be 3–20 characters: letters, numbers, dot, dash or underscore.');
      const name = String(body.name ?? '').trim();
      if (!name) throw new Error('Enter your name.');
      await createAccount({ name, username, role, password: checkPassword(body.password), mustChange: false });
      await audit(username, 'user_created', `First-time setup: created @${username} as ${roleLabel(role)}`, device);
      return json({ ok: true });
    }

    // ---- Everything else: caller must be an active developer ----
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who, error: whoErr } = await admin.auth.getUser(jwt);
    if (whoErr || !who.user) return json({ error: 'Please sign in again.' }, 401);
    const { data: me } = await admin.from('profiles').select('id, username, role, active').eq('id', who.user.id).single();
    if (!me || me.role !== 'developer' || !me.active) return json({ error: 'Only developer accounts can manage users.' }, 403);

    if (action === 'create') {
      const username = cleanUsername(body.username);
      if (!USERNAME_RE.test(username)) throw new Error('Username must be 3–20 characters: letters, numbers, dot, dash or underscore.');
      const name = String(body.name ?? '').trim();
      if (!name) throw new Error('Enter the full name.');
      const role = body.role === 'developer' ? 'developer' : 'owner';
      await createAccount({ name, username, role, password: checkPassword(body.tempPassword), mustChange: true });
      await audit(me.username, 'user_created', `Created @${username} as ${roleLabel(role)}`, device);
      return json({ ok: true });
    }

    const userId = String(body.userId ?? '');
    const { data: target } = await admin.from('profiles').select('id, username').eq('id', userId).single();
    if (!target) return json({ error: 'User not found.' }, 404);

    if (action === 'reset') {
      const { error } = await admin.auth.admin.updateUserById(userId, { password: checkPassword(body.tempPassword) });
      if (error) throw new Error(error.message);
      await admin.from('profiles').update({ must_change_password: true }).eq('id', userId);
      await audit(me.username, 'password_reset', `Reset the password for @${target.username}`, device);
      return json({ ok: true });
    }

    if (action === 'setActive') {
      const active = !!body.active;
      if (userId === me.id && !active) return json({ error: "You can't disable your own account." }, 400);
      // A ban stops sign-in at the Auth level too, not just in the app
      const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: active ? 'none' : '876000h' });
      if (error) throw new Error(error.message);
      await admin.from('profiles').update({ active }).eq('id', userId);
      await audit(me.username, active ? 'user_enabled' : 'user_disabled', `${active ? 'Enabled' : 'Disabled'} @${target.username}`, device);
      return json({ ok: true });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Something went wrong.' }, 400);
  }
});
