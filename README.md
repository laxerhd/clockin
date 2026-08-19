# Clock In

A single-user working-hours tracker meant to run 24/7 on a Raspberry Pi 5 and be used
from your phone: tap **Clock in** when you start, **Clock out** when you stop, fix
mistakes in the calendar, and see how far ahead or behind your target you are.

- SvelteKit + SQLite, one Node process, no external services
- Mobile-first, installable to the iPhone home screen
- Real HTTPS on your LAN via a self-issued Caddy certificate — no cloud account, no port forwarding
- Push notifications for clock in/out and forgotten clock-outs — no third-party push service
- PIN-protected, LAN-only by default
- Nightly database backups on the Pi itself

## Run it on the Pi

```bash
git clone <this repo> clockin && cd clockin
cp .env.example .env
# edit .env: set CADDY_HOST to the Pi's LAN IP (find it with `hostname -I`)
# edit docker-compose.yml: set TZ to your timezone
docker compose up -d --build
```

Open `https://<CADDY_HOST>:8443` (accept the browser's "not secure" warning the first
time — that's expected until you install the certificate below) and set your PIN and
daily target on the first screen. The session cookie lasts a year, so you sign in once
per device. Plain `http://<pi-ip>:3000` also works directly, without Caddy, for
non-iOS devices that don't care about the warning.

Caddy listens on host ports `8080`/`8443` rather than `80`/`443` by default, since a Pi
commonly already has something bound to those (e.g. Pi-hole's web admin). If `80`/`443`
are free on yours, you can map them directly in `docker-compose.yml` and drop the port
from every URL below.

The database lives in `./data/clockin.db` on the host, and nightly copies land in
`./data/backups/` (the last 14 are kept). `Settings → Download backup` gives you the
current database as a file.

### Put it on your iPhone home screen

iOS's "Add to Home Screen" creates a standalone web app that **requires real HTTPS** —
it has no fallback and no per-site override, unlike browsing in Safari itself. A
self-signed certificate alone isn't enough either: iOS has to actually trust the
certificate authority that issued it. This repo runs Caddy in front of the app for
exactly that, using Caddy's own local CA. One-time setup per device:

1. On your iPhone, open **`http://<CADDY_HOST>:8080/ca.crt`** in Safari (plain HTTP —
   your phone doesn't trust anything yet, so this step has to happen before HTTPS
   works). Safari will offer to install a profile.
2. Install it: **Settings → General → VPN & Device Management → [the downloaded
   profile] → Install**.
3. Trust it: **Settings → General → About → Certificate Trust Settings** → turn on
   full trust for "Caddy Local Authority".
4. Now open **`https://<CADDY_HOST>:8443`** in Safari — no warning this time — and
   **Share → Add to Home Screen**.

The app opens fullscreen from the icon, exactly like a native app, entirely on your
home network.

Note: this certificate is short-lived and Caddy silently renews it in the background
as long as the container keeps running — you won't need to repeat this. If you ever
change `CADDY_HOST` (e.g. the Pi gets a new IP), redo step 4 only; the trusted CA from
steps 1–3 still applies.

## How the hours are worked out

For each day:

```
gross      = time between clock-in and clock-out (all shifts that day)
breaks     = breaks you tracked yourself with the pause button
auto break = the break rule for that gross time, minus the breaks you already took
worked     = gross − breaks − auto break
```

Break rules ship as **6h → 30m** and **9h → 45m** (the German statutory minimums); the
longest matching rule wins, and you can change or delete them in Settings. If you already
tracked 45 minutes of real breaks, no extra time is deducted.

**Target mode** (Settings → Work schedule) decides how `worked` turns into a balance:

- **Weekly total, any days** (the default) — one target for the whole ISO week (Mon–Sun),
  no day fixed as a workday. Spread your hours however you like; the balance only checks
  out at week granularity, so a day off isn't flagged on its own. Vacation, sick and
  holiday days each credit 1/7 of the weekly target.
- **Daily target on fixed workdays** — the classic model: a fixed target on each selected
  weekday. `balance = worked (+ credit for vacation/sick/holiday) − target` per day, and a
  workday with nothing tracked counts as a full negative day — that is what makes a
  forgotten entry visible. Vacation, sick and holiday days credit that day's target.

Either way, the overtime balance sums from *Count overtime from* (Settings) up to today,
plus your *Starting balance*.

A shift left open stops counting after 16 hours, and the app tells you on the Today
screen — one forgotten clock-out cannot silently invent days of work.

## Fixing and adding times

The Today screen is deliberately just the clock — everything else, including
corrections, lives one tap away in the **Calendar**. Tap any day there (today's has a
green ring around it) to:

- correct the start/end of an existing shift — including the one still running, so this
  is also how you "clock out at an exact time" if you remember late
- add a shift you forgot entirely
- add, edit or delete individual breaks
- mark the day as vacation, sick or holiday
- delete a wrong entry

An end time earlier than the start is treated as the next morning, so night shifts
(22:00 → 06:00) work; the day view marks that with `+1 day`.

## Reports

**Reports** shows any range (week, month, year or custom) with worked time, breaks,
target so far and balance, plus:

- **Download CSV** — opens in Excel/Numbers, contains both `h:mm` and decimal hours
- **Printable timesheet** — a clean page with a signature line. On iOS: Share → Print →
  pinch out on the preview → Share → Save to Files, which produces a PDF.

## Clock in without opening the app

Settings shows a personal URL like:

```
http://<pi>:3000/api/clock?action=toggle&token=<token>&format=text
```

Use it from an iOS Shortcut ("Get contents of URL"), a home-screen widget, an NFC tag on
your desk, or `curl`. Actions: `in`, `out`, `toggle`, `break-start`, `break-end`,
`break-toggle`, `status`. Drop `&format=text` for JSON. *Replace token* invalidates the
old URL.

## Notifications

A real iOS Lock Screen timer (a "Live Activity") is a native-app-only feature — Apple
gives web apps no access to it, installed-to-Home-Screen or not. What this app does
instead, with standard Web Push (no third-party push service; your Pi sends these
directly using a key pair it generates for itself the first time you enable it):

- a notification the moment you clock in or out — useful confirmation on its own, and
  especially so from the phone shortcut/NFC-tag flow, which otherwise gives no feedback
  at all
- a "still clocked in — 6h 40m so far, forgot to clock out?" reminder if a shift runs
  past a delay you set, repeating on an interval until you clock out

Turn it on in **Settings → Notifications → Enable notifications**. Two iOS-specific
requirements, both already satisfied if you followed the Home Screen setup above:
- it has to be opened from the **Home Screen icon**, not a Safari tab — iOS only grants
  push permission to installed apps
- it needs **HTTPS**, which is exactly what the Caddy setup above provides

*Send test notification* confirms delivery without waiting for a real shift.

## Settings reference

| Setting | Meaning |
| --- | --- |
| Target | `Weekly total, any days` or `Daily target on fixed workdays` |
| Target per week | Hours expected per ISO week, e.g. `40:00` (weekly mode) |
| Target per workday | Hours expected on a workday, e.g. `8:00`, `7.5` or `7h30` (daily mode) |
| Workdays | Which weekdays count towards the target (daily mode) |
| Apply automatic break rules | Turn the deduction on or off entirely |
| Count overtime from | Days before this are ignored in the balance |
| Starting balance | Overtime you already had when you started using this |
| Break rules | `After` time at work, `Deduct` this much break |
| Notify me when I clock in or out | Push confirmation on every clock in/out |
| Remind me if I'm still clocked in | Push reminder for a shift running long |
| First reminder after | Delay before the first reminder, e.g. `6:00` |
| Then repeat every | Repeat interval after that; `0` = don't repeat |

## Local development

```bash
npm install
npm run dev        # http://localhost:5173
npm run build && npm start
npm run check      # types
npm run icons      # regenerate the PWA icons
```

Environment variables: `PORT`, `TZ`, `DATABASE_PATH`, `BACKUP_ENABLED`, `BACKUP_KEEP`,
`BACKUP_DIR`, `VAPID_SUBJECT` (a `mailto:` or `https://` address included in push requests
per the Web Push spec — **not just cosmetic**: Apple's push service rejects the
`@localhost` fallback outright with a `403 BadJwtToken`, so iOS notifications silently
never arrive without a real value here; set it in `.env`).

## Troubleshooting

- **`address already in use` on port 80/443 during `docker compose up`** — something
  else on the Pi already owns that port, commonly Pi-hole's web admin (Pi-hole v6+
  binds `0.0.0.0:80`/`:443` directly via `pihole-FTL`). Check with
  `sudo ss -tlpn | grep -E ':80|:443'`, then either remap Caddy's ports in
  `docker-compose.yml` (see above) or move the other service off those ports.
- **`Temporary failure resolving` during the image build (`apt-get update` fails)** —
  Docker containers only inherit your host's *IPv4* nameserver(s) into their
  `/etc/resolv.conf`; if that entry is stale or unreachable, builds fail even though
  the host itself resolves fine (e.g. via a working IPv6 nameserver as fallback). Check
  `/etc/resolv.conf` on the host points at a nameserver that's actually up
  (`cat /etc/resolv.conf`, then test with `getent hosts deb.debian.org`), and note that
  NetworkManager may regenerate this file on reboot/reconnect, so a manual edit isn't
  necessarily permanent — fix it at the DHCP/router level if it keeps reverting.
- **Push notifications never arrive on iOS even after granting permission** — check the
  container logs (`docker compose logs clockin | grep "failed to send"`) for
  `403 BadJwtToken` from `web.push.apple.com`. That means `VAPID_SUBJECT` is unset and
  fell back to `mailto:admin@localhost`, which Apple's push service rejects outright.
  Set `VAPID_SUBJECT` to a real `mailto:` address in `.env` and recreate the container —
  no need to re-subscribe on the phone, the VAPID key pair itself doesn't change.

## Notes on security

The app is meant for your home network. It is protected by a PIN (scrypt-hashed) and a
signed session cookie, and state-changing requests must come from the same host you
loaded the page from. If you want to reach it from outside your home, put it on a VPN
such as Tailscale rather than forwarding port 3000 — and if you do expose it publicly,
terminate TLS in front of it (Caddy) and set `secure: true` on the cookie in
`src/lib/server/auth.ts`.

Times are stored as UTC timestamps but bucketed into days using the server's timezone,
so keep `TZ` in `docker-compose.yml` matching the timezone you actually work in.
