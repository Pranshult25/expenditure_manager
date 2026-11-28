# Bachat: know where your money goes

A home-screen app for iPhone (it also works on Android and laptops). It reads your Indian bank SMS alerts, sorts every payment into a category, shows what you can safely spend each day until salary, warns you before money runs out, and gives tips based on your own spending.

- **No bank login, no account, no server.** Everything is stored on your phone only.
- Works offline once installed.

## What's inside

| Tab | What it does |
|---|---|
| **Home** | Money left until salary, safe-to-spend today, a run-out forecast, where the money went, everyday spending per day, and your salary split against 50/30/20 |
| **Add** | Paste one or many bank SMS (or import a `.txt`). Skips OTPs, offers, reminders, payment requests and failed transactions. Ignores duplicates. Also lets you add cash spends by hand |
| **Activity** | Every transaction, with search and filters. Tap one to fix its category or name. Bachat remembers the merchant from then on |
| **Save** | Personal savings ideas with ₹ estimates, challenges it tracks for you, monthly category limits, and subscriptions or other repeating payments |
| **Learn** | Saving methods, cost-cutting tips sorted by where you spend most, and ways to earn more for salaried people |

Supported SMS formats: HDFC, SBI, ICICI, Axis, Kotak and most other Indian banks' UPI, card, ATM, NEFT/IMPS, NACH/SIP and salary alerts. Run `node test/parser.test.js` to check the reader.

## Put it on your iPhone

The app needs a web address (HTTPS) before an iPhone can install it. Two free ways to get one:

**Option A: Netlify Drop (easiest)**
1. On your laptop, go to <https://app.netlify.com/drop> and sign up for free.
2. Drag the whole `bachat` folder onto the page. You get a link like `https://something.netlify.app`.
3. Optional: in Site settings, rename it to something like `bachat-yourname`.

**Option B: GitHub Pages**
1. Create a new repository on GitHub and upload the contents of this folder.
2. Go to Settings → Pages → Deploy from branch → `main` / root.
3. Your app will be at `https://<username>.github.io/<repo>/`.

**Then, on the iPhone:**
1. Open the link in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Always open Bachat from the home-screen icon. The icon has its own storage, separate from Safari tabs.

## Collect bank SMS automatically (optional)

Shortcuts app → **Automation** → **+** → **Message** → *Message Contains* `debited` → **Run Immediately** → action **Append to Note** ("Bank SMS") with *Shortcut Input → Content*. Repeat for `credited`, `spent` and `Sent Rs`. Once a week: open the note, copy everything, paste into Bachat, and clear the note.

## Backups

Settings (⚙️) → **Export backup** saves a `.json` file to Files or iCloud Drive. **Restore from backup** brings it back, for example on a new phone.

## Updating

After changing files, bump `VERSION` in `sw.js` and upload again. The installed app picks up the new version the next time it opens with internet.

---
The tips are general information, not personal financial or investment advice.
