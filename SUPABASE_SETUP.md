# Connecting Bigasan to Supabase

Once this is done, the phone app and the developer web console share the same accounts, audit trail and store records.

Total time: about 15 minutes. You need a free Supabase account (sign up at https://supabase.com with GitHub or email).

---

## Step 1 — Create the project

1. Go to https://supabase.com/dashboard and click **New project**.
2. Name: `bigasan`
3. Database password: click **Generate a password** and **save it somewhere safe** (you rarely need it, but you can't see it again).
4. Region: **Southeast Asia (Singapore)** — closest to the Philippines, so the app feels faster.
5. Click **Create new project** and wait 1–2 minutes until it's ready.

## Step 2 — Create the tables and security rules

1. In the left sidebar click **SQL Editor**, then **New query**.
2. Open `supabase/schema.sql` from this folder, copy **everything**, and paste it into the editor.
3. Click **Run**. You should see *"Success. No rows returned"*.
4. Check: click **Table Editor** in the sidebar — you should see `profiles`, `audit_log` and `store_data`.

What this sets up:
- `profiles` — one row per user (username, name, Owner or Developer, active or disabled).
- `audit_log` — the audit trail. Nobody can edit or delete entries, not even you from the app.
- `store_data` — rice, customers, sales and utang. **Only Owner accounts can read or change it**; Developer accounts get nothing back.

### Step 2b — Turn on live sync

Still in **SQL Editor**: **New query**, paste everything from `supabase/002_live_sync.sql`, click **Run**. This stores each sale, payment, customer and rice as its own row and turns on live updates, so every signed-in phone and browser sees changes within a second or two.

## Step 3 — Add the "admin-users" server function

This is what lets the Developer create users, reset passwords and disable accounts. It runs on Supabase's servers, so the secret key never goes into the app.

1. In the left sidebar click **Edge Functions**, then **Deploy a new function** → **Via Editor**.
2. Name it exactly: `admin-users`
3. Delete the sample code. Open `supabase/functions/admin-users/index.ts` from this folder, copy **everything**, and paste it in.
4. Click **Deploy function**.
5. Open the function's settings (the **Details** / **Settings** tab) and turn **off** the JWT verification switch (it may be called "Verify JWT" or "Enforce JWT verification"). Save.
   *Why:* the very first setup happens before anyone has an account. The function checks who's calling by itself for everything else.

## Step 4 — Put the project keys in the app

1. In the dashboard, click the **Connect** button at the top of the page.
2. Choose the **Mobile** tab → **Expo React Native**.
3. Copy the **Project URL** and the **Publishable key** (starts with `sb_publishable_`).
4. In this folder, make a copy of `.env.example` named `.env` and paste the two values in:

```
EXPO_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

The publishable key is meant to be inside apps — that's fine. **Never** put the *secret* key (`sb_secret_…`) or the `service_role` key in this file.

## Step 5 — Install and restart

In this folder run:

```
npm install
npx expo start --clear
```

and in a second terminal window:

```
npx expo start --web
```

## Step 6 — Create the first accounts (do this right away)

1. **Web console** (browser): it shows *Set up the developer console*. Create your Developer account.
2. **Phone** (Expo Go): it shows *Welcome to Bigasan*. Create the Owner account.
   Any rice, customers and sales already on that phone are uploaded to Supabase the first time the Owner signs in.

The first-time setup only works while no account with that role exists, so do both soon after Step 4.

> Accounts you made earlier while testing were saved on the device only; they don't carry over. Create them again (the web console's **Add user** is the easy way).

## Step 7 — Check that it works

- Web console → **Add user** → create an Owner (e.g. `rodel`) and note the temporary password.
- On the phone, sign out, then sign in as `rodel` with that password → it asks for a new password.
- Web console → **Audit trail** → you should see *User created*, *Signed in*, *Password changed*.
- Supabase dashboard → **Table Editor** → `store_data` → after you record a sale on the phone, the `updated_at` time changes.

---

## Good to know

- **Offline:** the phone keeps a copy of the store records. Sales made without internet are saved on the phone and sent to Supabase the next time it's online. Signing in needs internet.
- **Two phones, one store:** every owner phone and browser sees the same records, live. Sales and payments from different phones never overwrite each other, and stock is counted from deliveries minus kilos sold, so it stays right even when two phones sell at once.
- **Going back to on-device only:** delete the `.env` file and restart. The app switches back automatically.

## If something goes wrong

| What you see | Likely cause / fix |
|---|---|
| "Could not reach the server" | Check internet. Check the URL in `.env` has no spaces and starts with `https://`. Restart with `npx expo start --clear` after editing `.env`. |
| Setup says "Setup was already done" | An account with that role already exists. Sign in instead, or delete it in Supabase → **Authentication** → Users (and its row in `profiles`). |
| Creating a user says "Only developer accounts can manage users" | You're signed in as an Owner, or the function's JWT switch is still on (Step 3.5). |
| Function errors like "No secret key available" | Redeploy the function (Step 3); Supabase provides the key automatically. |
| Email address / "invalid email" error when creating users | Supabase rejected the made-up email domain. Change `EMAIL_DOMAIN` in **both** `src/lib/backend/supabase.ts` and the function to another domain you control, and redeploy. |
