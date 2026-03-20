#!/usr/bin/env node
/**
 * competitor-price-tracker
 *
 * Screenshots a list of competitor URLs on a schedule, saves timestamped
 * PNGs, and generates a side-by-side HTML diff report.
 *
 * Usage:
 *   node tracker.js                  — run one capture cycle
 *   node tracker.js --report         — generate HTML diff report from saved screenshots
 *
 * Setup:
 *   npm install snapapi-sdk
 *   cp urls.sample.txt urls.txt
 *   SNAPAPI_KEY=your_key node tracker.js
 *
 * Free API key (100 captures/month): https://snapapi.tech/start
 */

'use strict';

const SnapAPI = require('snapapi-sdk').SnapAPI;
const fs      = require('fs');
const path    = require('path');

// ── Config ────────────────────────────────────────────────────────────────────

const API_KEY      = process.env.SNAPAPI_KEY || '';
const URLS_FILE    = path.join(__dirname, 'urls.txt');
const SHOTS_DIR    = path.join(__dirname, 'screenshots');
const REPORT_FILE  = path.join(__dirname, 'report.html');
const WIDTH        = 1280;
const HEIGHT       = 900;

if (!API_KEY) {
  console.error('\n[ERROR] Set SNAPAPI_KEY environment variable.');
  console.error('        Get a free key at https://snapapi.tech/start\n');
  process.exit(1);
}

if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

// ── Helpers ───────────────────────────────────────────────────────────────────

const client = new SnapAPI(API_KEY);

function slugify(url) {
  return url.replace(/https?:\/\//, '').replace(/[^a-z0-9]/gi, '_').slice(0, 80);
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function readUrls() {
  if (!fs.existsSync(URLS_FILE)) {
    console.error(`[ERROR] ${URLS_FILE} not found. Create it with one URL per line.`);
    process.exit(1);
  }
  return fs.readFileSync(URLS_FILE, 'utf8')
    .split('\n').map(l => l.trim()).filter(Boolean)
    .filter(l => !l.startsWith('#'));
}

/**
 * Get the most recent two screenshots for a URL slug.
 * Returns [older, newer] paths or [null, null] if fewer than 2 exist.
 */
function getLatestTwo(slug) {
  const files = fs.readdirSync(SHOTS_DIR)
    .filter(f => f.startsWith(slug + '_') && f.endsWith('.png'))
    .sort();
  if (files.length < 2) return [null, files[files.length - 1] || null];
  return [files[files.length - 2], files[files.length - 1]];
}

// ── Capture ───────────────────────────────────────────────────────────────────

async function capture() {
  const urls = readUrls();
  const ts   = timestamp();

  console.log(`\n[${ts}] Capturing ${urls.length} URL(s)\n`);

  for (const url of urls) {
    const slug     = slugify(url);
    const filename = `${slug}_${ts}.png`;
    const filepath = path.join(SHOTS_DIR, filename);

    process.stdout.write(`  ${url} … `);

    try {
      const buf = await client.screenshot({ url, width: WIDTH, height: HEIGHT, format: 'png', full_page: false });
      fs.writeFileSync(filepath, buf);
      console.log(`saved (${(buf.length / 1024).toFixed(0)} KB)`);
    } catch (err) {
      console.log(`FAILED: ${err.message}`);
    }

    // Small delay to stay within rate limits
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log('\n  Done. Run with --report to generate diff report.\n');
}

// ── Report ────────────────────────────────────────────────────────────────────

function generateReport() {
  const urls   = readUrls();
  const rows   = [];

  for (const url of urls) {
    const slug         = slugify(url);
    const [older, newer] = getLatestTwo(slug);

    const toDataUri = (filename) => {
      if (!filename) return null;
      const buf = fs.readFileSync(path.join(SHOTS_DIR, filename));
      return `data:image/png;base64,${buf.toString('base64')}`;
    };

    rows.push({
      url,
      older: older ? { name: older, src: toDataUri(older) } : null,
      newer: newer ? { name: newer, src: toDataUri(newer) } : null,
    });
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Competitor Price Tracker — Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background:#0f172a; color:#f1f5f9; margin:0; padding:24px; }
    h1 { font-size:1.4rem; font-weight:800; margin-bottom:8px; }
    .meta { font-size:13px; color:#94a3b8; margin-bottom:40px; }
    .entry { margin-bottom:48px; border-top:1px solid #334155; padding-top:32px; }
    .entry h2 { font-size:14px; font-weight:700; color:#22c55e; margin-bottom:16px; word-break:break-all; }
    .pair { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
    .shot-label { font-size:11px; color:#94a3b8; margin-bottom:6px; font-family:monospace; }
    .shot img { width:100%; border:1px solid #334155; border-radius:6px; }
    .no-shot { background:#1e293b; border:1px solid #334155; border-radius:6px; height:200px; display:flex; align-items:center; justify-content:center; color:#475569; font-size:13px; }
    footer { margin-top:48px; font-size:12px; color:#475569; }
    footer a { color:#22c55e; }
  </style>
</head>
<body>
  <h1>Competitor Price Tracker — Diff Report</h1>
  <p class="meta">Generated: ${new Date().toLocaleString()} · ${rows.length} URLs tracked</p>
  ${rows.map(row => `
  <div class="entry">
    <h2>${row.url}</h2>
    <div class="pair">
      <div class="shot">
        <div class="shot-label">Previous: ${row.older ? row.older.name : 'No baseline'}</div>
        ${row.older ? `<img src="${row.older.src}" alt="previous" />` : '<div class="no-shot">No previous screenshot</div>'}
      </div>
      <div class="shot">
        <div class="shot-label">Current: ${row.newer ? row.newer.name : 'No capture'}</div>
        ${row.newer ? `<img src="${row.newer.src}" alt="current" />` : '<div class="no-shot">No current screenshot</div>'}
      </div>
    </div>
  </div>`).join('')}
  <footer>Powered by <a href="https://snapapi.tech">SnapAPI</a> — screenshot API for developers. Free tier: 100 captures/month.</footer>
</body>
</html>`;

  fs.writeFileSync(REPORT_FILE, html);
  console.log(`\n  Report saved: ${REPORT_FILE}\n`);
}

// ── Entry ─────────────────────────────────────────────────────────────────────

if (process.argv.includes('--report')) {
  generateReport();
} else {
  capture().catch(err => { console.error(err.message); process.exit(1); });
}
