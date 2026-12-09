# Kasatria 3D Data Visualization

Interactive 3D people directory built with **Three.js (`CSS3DRenderer`)**, **Google Identity Services (OAuth 2.0)**, and the **Google Sheets API v4**.

**Live Demo:** https://afflatedskills-ui.github.io/kasatria-3d-visualization/

## Features

- **Google OAuth 2.0 Sign-In** (Google Identity Services) using `spreadsheets.readonly` scope — strictly loads live rows from Google Sheets upon authentication.
- **Custom 3D Person Tiles** displaying Country, Age, Portrait Photo (with automatic initials fallback), Name, and Interest.
- **Net Worth Color Coding** + live `LOW → HIGH` scale legend:
  - **Red (`#EF3022`)**: Net Worth `< $100K`
  - **Orange (`#F58220` / `#FDCA35`)**: Net Worth `$100K – $200K`
  - **Green (`#3A9F48`)**: Net Worth `> $200K`
- **4 Animated 3D Layouts** (with smooth TWEEN.js transitions & TrackballControls orbit/zoom/pan):
  - **Table**: `20 × 10` grid
  - **Sphere**: Fibonacci sphere distribution
  - **Helix**: Interleaved **Double Helix** (two opposite strands separated by `π` radians)
  - **Grid**: `5 × 4 × 10` 3D lattice
- **Profile Detail Modal**: Click any tile (drag-guarded so orbiting never triggers accidental clicks) to inspect full profile details, plus keyboard shortcuts (`1`–`4` for layouts, `R` to reset camera, `Esc` to close modal).

## Project Architecture

```text
├── index.html          # Semantic HTML shell & external CDN dependencies
├── css/
│   └── styles.css      # Design tokens, Login screen, 3D tiles, HUD, and modal styles
├── js/
│   ├── config.js       # OAuth Client ID, Spreadsheet ID, layout geometry & camera presets
│   ├── data.js         # Pure currency parsing, Net Worth tiers, row normalization & summaries
│   ├── layouts.js      # Pure 3D coordinate generators (20×10 Table, Sphere, Double Helix, 5×4×10 Grid)
│   ├── auth.js         # Google Identity Services OAuth 2.0 token client wrapper
│   ├── sheets.js       # Google Sheets API v4 fetch client
│   ├── scene.js        # Three.js CSS3DRenderer, TrackballControls, TWEEN transitions & tile builder
│   ├── modal.js        # Accessible Profile Detail Modal controller
│   └── main.js         # App bootstrapper wiring Auth → Sheets → Scene → HUD
├── tests/
│   └── run-tests.mjs   # Zero-dependency Node.js unit tests for data & 3D layout geometry
└── package.json
```

## Running Unit Tests

Requires Node.js 18+:

```bash
npm test
```

## Google Cloud & Sheets Setup

1. Google Sheets data source is shared as Viewer with `lisa@kasatria.com`.
2. Google Cloud project (`Kasatria 3D Visualization`) has **Google Sheets API** enabled and an **OAuth 2.0 Web Client ID** authorized for `https://afflatedskills-ui.github.io`.
3. Authorized test users include `lisa@kasatria.com` (and reviewer accounts).
