# Competitor Price Tracker

Track competitor pricing pages with automated screenshots and side-by-side diff reports. Know when a competitor changes their pricing — before your customers do.

**Powered by [SnapAPI](https://snapapi.tech) — free tier: 100 screenshots/month.**

---

## What it does

1. Reads a list of competitor URLs from `urls.txt`
2. Screenshots each page using the SnapAPI screenshot endpoint
3. Saves PNGs with timestamps (`screenshots/slug_2026-03-20T09-00-00.png`)
4. Generates a side-by-side HTML diff report (`report.html`) showing before vs. after

Run it on a cron job weekly. When a competitor updates their pricing, you'll see it in the report.

---

## Quick Start

```bash
git clone https://github.com/Boehner/competitor-price-tracker
cd competitor-price-tracker
npm install
cp urls.sample.txt urls.txt
# Edit urls.txt with your competitor URLs (one per line)
export SNAPAPI_KEY=your_key_here
node tracker.js
```

Get a free API key at **https://snapapi.tech/start** (100 captures/month, no credit card).

---

## Usage

```bash
# Capture screenshots of all URLs in urls.txt
SNAPAPI_KEY=your_key node tracker.js

# Generate HTML diff report from saved screenshots
SNAPAPI_KEY=your_key node tracker.js --report
```

Then open `report.html` in your browser to see before/after comparisons.

---

## Schedule weekly captures (cron)

```bash
# Run every Monday at 9am
0 9 * * 1 cd /path/to/competitor-price-tracker && SNAPAPI_KEY=your_key node tracker.js >> tracker.log 2>&1
```

---

## urls.txt format

```
# Lines starting with # are ignored
https://competitor-a.com/pricing
https://competitor-b.com/pricing
https://competitor-c.com/product
```

---

## Output

- `screenshots/` — timestamped PNG files, one per URL per run
- `report.html` — side-by-side comparison of the two most recent screenshots per URL

---

## License

MIT — use freely in commercial projects.
