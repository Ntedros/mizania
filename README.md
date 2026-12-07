# Mizania

Snap a receipt. Mizania reads it, checks the math and the taxes, and keeps your books ready for your accountant.

Built for Himan's Kitchen, a restaurant in Winnipeg, so the defaults are Manitoba ones: GST at 5%, PST at 7%, and restaurant categories like produce, meat and packaging.

**Try the demo:** sign-in page → "Open the demo". It uses made-up sample receipts and saves nothing.

![Review screen: the photo on the left, the fields the AI read on the right, and a warning that the total doesn't add up](docs/review.png)

## What it does

1. **Scan.** Take a photo or pick several. The phone shrinks each one before upload (about 300 KB instead of 4 MB) and warns you if it looks blurry.
2. **Read.** An AI vision model reads the vendor, date, items, subtotal, GST, PST, tip, total, payment method and the card's last 4 digits. It answers in a fixed format, so every field can be checked.
3. **Check.** Plain rules look for what people miss:
   - Subtotal + taxes + tip doesn't equal the total
   - Items don't add up to the subtotal
   - GST above 5% or PST above 7% (often HST from another province, or a misread)
   - Dates in the future, or more than a year old
   - The same vendor, date and total saved twice
4. **Review.** The photo stays beside the form. Nothing counts until you press Save.
5. **Export.** Download saved receipts as Excel or CSV for any date range. The Excel file has three sheets: Receipts, Items, and a Summary by month and category that uses live formulas, so fixes made in Excel flow through.

The photo is kept with each receipt. The CRA asks businesses to keep records for six years.

![Home: what's waiting for review, this month's spending, GST to claim back, and spending by category](docs/home.png)

## How it's built

- Next.js 15 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4
- Postgres (Supabase in production) with `postgres.js`
- Anthropic's Claude for reading receipts, through a tool with a strict schema, checked again with Zod
- ExcelJS for the workbook
- Vitest for tests, GitHub Actions for CI

A few choices worth knowing:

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
| `ANTHROPIC_API_KEY` | Turns on the AI reader. Without it, photos are saved and you type details in. |
| `RECEIPT_MODEL` | Optional. Which model reads receipts. |

Checks: `npm run check` runs lint, type checks and tests.

The demo's receipt photos are drawn by `scripts/make-demo-receipts.py` from `lib/demo/receipts.json`, so the pictures always match the data.

## What's next

- **Google Sheets sync:** each saved receipt adds a row to a sheet you share with Mizania.
- **Excel on OneDrive:** a live workbook instead of a download.
- **Reports:** GST return totals by quarter, and spending trends by vendor.

---

Built by [Naod Tedros](https://github.com/Ntedros).
