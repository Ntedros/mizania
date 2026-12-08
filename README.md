# Mizania

Snap a receipt. Mizania reads it, checks the math and the taxes, and keeps your books ready for your accountant.

Built for Himan's Kitchen, a restaurant in Winnipeg, so the defaults are Manitoba ones: GST at 5%, PST at 7%, and restaurant categories like produce, meat and packaging.

**Website:** [mizania-ivory.vercel.app](https://mizania-ivory.vercel.app) · **Live demo:** [mizania-ivory.vercel.app/demo](https://mizania-ivory.vercel.app/demo). It uses a made-up year of receipts and saves nothing.

![Review screen: the photo on the left, the fields the AI read on the right, and a warning that the total doesn't add up](docs/review.png)

## What it does

1. **Scan.** Take a photo, snap several in a row, or upload a PDF invoice. Then walk the review queue with **Save and next**. The phone shrinks each one before upload (about 300 KB instead of 4 MB) and warns you if it looks blurry.
2. **Read.** An AI vision model reads the vendor, date, items, subtotal, GST, PST, tip, total, payment method and the card's last 4 digits. It answers in a fixed format, so every field can be checked.
3. **Check.** Plain rules look for what people miss:
   - Subtotal + taxes + tip doesn't equal the total
   - Items don't add up to the subtotal
   - GST above 5% or PST above 7% (often HST from another province, or a misread)
   - Dates in the future, or more than a year old
   - The same vendor, date and total saved twice
   - **CRA proof for claiming GST back.** From $100, a receipt needs the supplier's GST/HST number. From $500, it also needs your business name, how it was paid and what you bought. Receipts that fall short are marked "GST credit at risk".
4. **Review.** The photo stays beside the form. Nothing counts until you press Save.
5. **Vendor memory.** Save a receipt and Mizania remembers that vendor's category, card and GST number, and fills them in next time. You can see and clear what it remembers in Settings.
6. **Reports.** Twelve months of spending, GST ready to claim by quarter (and what's at risk), top vendors, this month against last, and an **item price tracker**: the same item from the same vendor over time, and how much the price rises have cost you.
7. **Export.** Download saved receipts as Excel or CSV for any date range. The Excel file has three sheets: Receipts, Items, and a Summary by month and category that uses live formulas, so fixes made in Excel flow through. **For your accountant** builds one zip with the Excel file and every photo and PDF, named by date and vendor. The zip is built in the browser, so a year of photos never hits the server's size limit.

8. **Install it.** On a phone, add it to the home screen and it opens full screen like an app. Only the app's own files are cached on the phone, never receipts.

The photo is kept with each receipt. The CRA asks businesses to keep records for six years.

![Home: what's waiting for review, this month's spending, GST to claim back, and spending by category](docs/home.png)

![Reports: monthly spending, GST by quarter, and the item price tracker](docs/reports.png)

## Layout

A public landing page at `/`, the app at `/app`. Phones get a bottom tab bar where thumbs reach; from 768px a sticky sidebar takes over, in a page shell whose main track is `minmax(0, 1fr)` so wide tables scroll in their own box. Card grids use `auto-fit` with a 280px minimum instead of fixed breakpoints, section spacing grows with the screen through `clamp()`, and every control is at least 44px tall on touch screens.

## How it's built

- Next.js 15 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4
- Postgres (Supabase in production) with `postgres.js`
- A vision AI model for reading receipts, through a tool with a strict schema, checked again with Zod
- ExcelJS for the workbook
- Vitest for tests, GitHub Actions for CI

A few choices worth knowing:

- **Vendor memory beats the AI on category, but never on what's printed.** A GST number or card on the receipt always wins over what was remembered.
- **The AI suggests, a person decides.** What the AI read is stored separately from what was saved, so accuracy can be measured later.
- **Bad answers don't break the form.** If the AI returns a field that doesn't make sense, that field is left blank and listed as "couldn't read". The rest is kept.
- **Uploads are checked by their bytes**, not by the file name or what the browser says.
- **CSV cells are guarded** so a vendor name starting with `=` can't run as a formula in Excel.
- **Only the last 4 card digits** are ever stored. The database rejects anything else.
- **One shared PIN** signs you in, with a signed cookie and a short lockout after 5 wrong tries. It's one shop. Real accounts can come later.

## Run it yourself

You need Node 22 and a Postgres database.

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run db:setup
npm run dev
```

| Setting | What it's for |
| --- | --- |
| `DATABASE_URL` | Postgres. On Supabase, use the Transaction pooler string (port 6543). |
| `APP_PIN` | The PIN you type to sign in. |
| `SESSION_SECRET` | Random text, 32+ characters. Signs the sign-in cookie. |
| `AI_API_KEY` | Turns on the AI reader. Without it, photos are saved and you type details in. |
| `AI_MODEL` | Optional. Which model reads receipts. |

Checks: `npm run check` runs lint, type checks and tests.

On Vercel, every deploy runs `db/schema.sql` before building (the `vercel-build` script). The schema only adds what's missing, so it's safe to run again and again.

The demo has a made-up year of receipts. `scripts/make-demo-history.py` writes the history, and `scripts/make-demo-receipts.py` draws a photo for every receipt from the same data, so the pictures always match the numbers.

## What's next

- **Google Sheets sync:** each saved receipt adds a row to a sheet you share with Mizania.
- **Excel on OneDrive:** a live workbook instead of a download.
- **Split receipts:** one receipt across several categories, like a Costco run with food and cleaning.
- **Bank matching:** match receipts to your card statement and flag the ones that are missing.

---

Built by [Naod Tedros](https://github.com/Ntedros).
