# Bigasan on iPhone (free web app)

iPhones can't install APK files, so Owners with an iPhone use the **Bigasan web app**: a website that you add to the Home Screen. It opens full-screen with the Bigasan icon, like a normal app, and uses the same Supabase database as the Android app.

The same website is also the **developer console**: Owners who sign in get the store app, Developers get the console.

**Good to know:** the web app needs internet, and it can't send due-date reminder notifications. Overdue customers still turn red in the Utang list.

---

## 1. Build the website (on your PC)

In the **bugas application** folder, with your `.env` file in place:

```
npm run build:web
```

This creates a **dist** folder. That folder *is* the website.

## 2. Put it online with Netlify (free)

1. Go to **https://app.netlify.com/drop** and sign up free (the GitHub button is easiest).
2. Drag the whole **dist** folder onto the page.
3. After a few seconds you get a link like `https://random-name-123.netlify.app`. Open it to check: you should see the Bigasan sign-in.
4. Optional, for a nicer link: **Site configuration → Change site name** → e.g. `bigasan-store` → your link becomes `https://bigasan-store.netlify.app`.

## 3. Add it to the iPhone Home Screen

1. On the iPhone, open the link in **Safari** (it must be Safari).
2. Tap the **Share** button (square with an arrow), scroll down, tap **Add to Home Screen**, then **Add**.
3. The green Bigasan icon appears on the Home Screen. Open it from there and sign in with the Owner account.

Android phones can do the same in Chrome (⋮ menu → **Add to Home screen**), but they can also just install the APK.

## Updating the website after changes

1. Run `npm run build:web` again.
2. In Netlify, open your site → **Deploys** → drag the new **dist** folder onto the page.

People's Home Screen icons keep working; they get the new version the next time they open it.

## Trouble?

| What you see | Fix |
|---|---|
| "Could not reach the server" | Check the iPhone's internet. Make sure `.env` was in the folder when you ran `npm run build:web`, then build and upload again. |
| A Netlify "Page not found" when refreshing a page | The `_redirects` file is missing from **dist**. It comes from the `public` folder; run `npm run build:web` again and re-upload. |
| No Bigasan icon, just a screenshot icon | You added it from Chrome on iPhone. Use **Safari**. |
