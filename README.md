# Gateway

An apartment gate app that takes every visitor's details by camera and microphone. Built from GateBook. Next.js + PostgreSQL.

- `/` gate tablet: watches through the camera and starts by itself when someone stands in front. It takes the photo, asks whether they are coming in or going out, takes a photo of their ID card by itself when the card is held still in the box, then asks aloud for room, name, phone and reason, fills in the answers, saves at once, and shows Access granted or Access denied. A flat owner only says the flat number and is let in; when approval is required, they enter the PIN of the flat. No times are shown here, only in the admin area. Blocked numbers and room numbers that do not exist are refused. On leaving, the visitor says or taps the last 4 digits of their phone number.
- `/owner` resident: a short note about each visitor. When approval is required, also lets them in or not.
- `/admin` for whoever runs the building. Today: who is inside, who came and left. Visitors: search, filters, CSV, and a full record for each visit. Flats: add flats, reset PINs. Settings: how entry is given, whether an ID card is needed, gate PIN, alerts.

Entry is given as soon as the details are saved. To require the resident's approval instead, change it under Settings.

The app opens in English. The button at the top right switches to Telugu.

## Different from GateBook

- ID card photo of every visitor, taken by itself.
- Voice recording: 5 seconds of the visitor saying their name and reason, played back in `/admin`. It can be turned off in Settings and is deleted after 30 days. If the microphone does not work, the entry is saved without it.
- Guest passes: a resident makes a 6-digit code on `/owner` and sends it to a guest. The guest says or taps it at the gate and is let in without waiting, even when approval is required. It works once, until the chosen day. Photo, ID card and phone number are still taken.
- Long-stay warning: `/admin` points out visitors inside for more than 8 hours. The number of hours is under Settings.
- Reports in `/admin`: visitors per day, arrival times, reasons and busiest flats for the last 7 or 30 days.
- Its own look, with the three steps shown to the visitor.

## Run it locally (Node.js 20.9 or newer)

```
npm install
npm run setup     # shows the admin password and gate PIN
npm run dev
```

Open http://localhost:3000/admin first and add a room.

## Database

With `DATABASE_URL` empty, a local PostgreSQL (PGlite) runs from the `.data` folder. For real use, set `DATABASE_URL`. Use a new database, not the one GateBook uses. Tables are created automatically.

## Vercel

1. Import this repository and set `ADMIN_PASSWORD` (long, not used anywhere else).
2. Under Storage, connect Neon (PostgreSQL). `DATABASE_URL` is added for you. Then redeploy.
3. Log in at `/admin`. The gate tablet PIN is under Settings.

## Before using it at a real gate

- The camera needs HTTPS. Vercel provides it. On your own server, also set `COOKIE_SECURE=1`.
- Automatic entry lets in anyone who fills in the details, or who says they are a flat owner. Nothing they say is verified.
- Face detection runs on the tablet and does not recognise people. Speech is turned into text by the browser maker's service, so it needs internet and Chrome or Edge.
- Notes reach residents and the admin only while their page is open. There is no notification to a closed phone yet.
- The gate lock is not connected. The in time is when entry was given.
- The ID card photo is stored but not read, and nobody checks that the card is genuine. Only the admin can open it. It is deleted after 30 days (`ID_DAYS` in `lib/db.js`). For Aadhaar, visitors are asked to cover the first 8 digits.
- Photos and phone numbers are stored. Tell visitors, and decide how long to keep them.
