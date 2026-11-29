# Bigasan

A mobile app for a rice store: record rice (bigas) sales, keep track of who owes you (utang), set due-date reminders, and watch your stock. One codebase runs on both **iPhone (iOS)** and **Android**.

Built with Expo (SDK 58) + React Native + Expo Router, in TypeScript.

## Accounts

There are two kinds of accounts:

- **Owner** – uses the phone app and can do everything: sell, utang, reminders, prices, stock.
- **Owner on iPhone** – uses the **Bigasan web app** added to the Home Screen (iPhones can't install APK files). See `WEB_APP_SETUP.md`.
- **Developer** – uses the **web console** (a website) and can only manage users: add users, reset passwords, disable/enable accounts, and see the **audit trail** (sign-ins, failed sign-ins, account changes). Developers can't see sales, utang or stock.

The first time the app opens on a phone it asks you to create the Owner account. The first time the web console opens it asks you to create the first Developer account.

New users and password resets get a temporary password; they must set their own the first time they sign in.

> **Database:** follow `SUPABASE_SETUP.md` to connect Supabase. With the keys in a `.env` file, accounts, the audit trail and store records are shared between the phone app and the web console. Without a `.env` file, everything stays on the device (handy for testing).

## What it does

- **Home** – today's sales total, kilos sold, cash collected, total unpaid utang, low-stock warning, recent sales.
- **Sell** – pick the rice variety, sell by kilo or by sack, choose Cash or Utang. The price switches automatically: cash price for cash, utang price for utang. Works like a POS: type the cash received (or tap Exact / ₱100 / ₱200 / ₱500 / ₱1,000) and the change (sukli) shows right away; if the money is short it shows how much is kulang and won't save until it's enough. An utang sale is saved under the customer's name (a new customer is created automatically).
- **Utang** – everyone who owes you, with search and Owing / Overdue / Paid filters.
- **Customer record** – balance, due date, full history of utang and payments, phone and address. Long-press an entry to delete a mistake.
- **Record payment** – partial or full, paid by Cash, GCash or Other. Paying in full clears the reminder.
- **Set reminder** – choose the due date for that customer's utang and when your phone should remind you (on the day, 1 day before or 3 days before, at a time you pick).
- **Add old balance** – type in utang from your old notebook that isn't a sale in the app.
- **Stock** – the **Add stock** button (bottom right) records a delivery: pick the rice and type how many sacks or kilos arrived. From there you can also add a new rice variety.
- **Rice varieties** – add or edit rice varieties with two prices per kilo (cash and utang, e.g. ₱57 cash / ₱60 utang), sack size and stock. Stock goes down with every sale.

All records are saved **on the phone** (no internet needed). Note: uninstalling the app deletes the records.

## Run it on your phone (Windows, step by step)

1. Install **Node.js LTS** from https://nodejs.org (accept the defaults).
2. On your phone, install **Expo Go** from the App Store (iPhone) or Google Play (Android).
3. Open this folder in a terminal. In File Explorer, go into the `bugas application` folder, click the address bar, type `cmd` and press Enter.
4. Install the packages (first time only):
   ```
   npm install
   ```
5. Start the app:
   ```
   npx expo start
   ```
6. A QR code appears in the terminal.
   - **Android:** open Expo Go and tap *Scan QR code*.
   - **iPhone:** open the normal Camera app, point it at the QR code and tap the banner.

   Your phone and computer must be on the **same Wi-Fi**. If it won't connect (school Wi-Fi often blocks this), run `npx expo start --tunnel` instead.

When you save a change in the code, the app on your phone refreshes by itself.

## Open the developer web console

In the same folder run:
```
npx expo start --web
```
It opens in your browser (usually http://localhost:8081). Create the developer account the first time, then use the **Users** and **Audit trail** tabs.

## Change the starting prices

The four starting varieties (Sinandomeng, Dinorado, Jasmine, Brown rice) have placeholder cash and utang prices. Change them in the app's **Stock** tab, or edit `DEFAULT_DATA` in `src/lib/store.tsx` before first launch.

## iPhone: the free web app

See **WEB_APP_SETUP.md**: `npm run build:web`, drag the `dist` folder onto Netlify, then on the iPhone open the link in Safari → Share → Add to Home Screen.

## Make an installable app (optional)

Expo Go is for testing. To get a real app file:

- **Android APK** (free): create an account at https://expo.dev, then run
  `npx eas-cli@latest build -p android --profile preview`
  and download the APK from the link it gives you.
- **iPhone**: needs an Apple Developer account ($99/year) to install outside Expo Go:
  `npx eas-cli@latest build -p ios`.

## Project layout

```
src/
  app/                 screens (each file is a route)
    (tabs)/            Home, Sell, Utang, Stock tabs
    customer/[id].tsx  customer utang record
    payment/[id].tsx   record a payment
    reminder/[id].tsx  set due date + reminder
    old-utang/[id].tsx add an old balance
    rice/[id].tsx      add / edit a rice variety
  components/ui.tsx    buttons, cards, segmented controls (iOS vs Android styling)
  app/login.tsx, setup.tsx, change-password.tsx, account.tsx   sign-in and account screens
  app/console/         developer web console (Users, Audit trail)
  lib/auth.tsx         who is signed in; Owner → app, Developer → console
  lib/backend/         where data is saved: supabase.ts (when .env has keys) or local.ts
supabase/
  schema.sql           tables + security rules (paste into Supabase SQL Editor)
  functions/admin-users/index.ts   server function for creating users, resets, disabling
  lib/store.tsx        shop data (rice, customers, sales)
  lib/notify.ts        local reminder notifications
  lib/format.ts        peso, kilo and date formatting
  lib/theme.ts         colours
```

Useful commands: `npx tsc --noEmit` (type check), `npx expo start --clear` (restart with a clean cache).
