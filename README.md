# Kasatria 3D Data Visualization

Interactive 3D people directory built with **Three.js (`CSS3DRenderer`)**, **Google Identity Services (OAuth 2.0)**, and the **Google Sheets API v4**.

**Live Demo:** https://afflatedskills-ui.github.io/kasatria-3d-visualization/

---

## Features

- **Google OAuth 2.0 Sign-In** (Google Identity Services) using `spreadsheets.readonly` scope — strictly authenticates and fetches live rows from Google Sheets (`A:F` open-ended range, no hardcoded CSV fallback).
- **Custom 3D Person Tiles** displaying Country, Age, Portrait Photo (HTTPS-validated with automatic initials fallback), Name, and Interest.
- **Net Worth Color Coding & Interactive Legend (`LOW → HIGH`)**:
  - **Red (`#EF3022`)**: Net Worth `< $100,000`
  - **Orange (`#F58220` / `#FDCA35`)**: Net Worth `$100,000 – $200,000` *(inclusive deterministic boundary rule)*
  - **Green (`#3A9F48`)**: Net Worth `> $200,000`
  - Click any tier badge in the legend or search by Name / Country / Interest to spotlight matching tiles in place without altering the 3D geometry.
- **4 Animated 3D Layouts** with TWEEN.js transitions, TrackballControls (orbit/zoom/pan), optional **Auto-Rotate**, and **viewport-adaptive camera framing** that keeps every layout cleanly framed on any aspect ratio:
  - **Table (`20 × 10`)**: `col = i % 20`, `row = floor(i / 20)`, centered at `(0, 0, 0)`.
  - **Sphere**: Fibonacci sphere (`phi = acos(-1 + 2i / N)`, `theta = sqrt(N * π) * phi`, `R = 950`), tiles oriented outward.
  - **Double Helix**: Two interleaved strands separated by `π` radians (`strand = i % 2`, `pair = floor(i / 2)`, `theta = pair * 0.24 + strand * π`, `R = 950`, vertical step `18`), tiles oriented outward.
  - **Grid (`5 × 4 × 10`)**: `gx = i % 5`, `gy = floor(i / 5) % 4`, `gz = floor(i / 20)`, framed from a 3/4 diagonal camera angle matching the reference spec.
- **Interaction & Performance Hygiene**:
  - Pointer drag-distance guard (`5px`) prevents orbit drags from accidentally opening profile modals.
  - On-demand `requestAnimationFrame` loop sleeps automatically when idle (waking on pointer/wheel/resize/tween/auto-rotate) to minimize idle CPU/GPU usage.
  - DOM XSS safety: all sheet values are inserted via `textContent` and photo URLs are validated to require `https:`.
  - Keyboard shortcuts: `1`–`4` (layouts), `R` (reset camera), `/` (focus search), `Esc` (close modal / clear filters).

---

## Project Architecture

```text
├── index.html          # Semantic HTML shell & external CDN dependencies
├── css/
│   └── styles.css      # Design tokens, Login screen, 3D tiles, HUD, search & modal styles
├── js/
│   ├── config.js       # Public OAuth Client ID, Spreadsheet ID, layout geometry constants
│   ├── data.js         # Currency parsing, HTTPS URL validation, Net Worth tiers, row normalization & filtering
│   ├── layouts.js      # Pure 3D layout coordinate builders & viewport-adaptive bounding-box camera solver
│   ├── auth.js         # Google Identity Services OAuth 2.0 token client wrapper
│   ├── sheets.js       # Google Sheets API v4 live fetch client
│   ├── scene.js        # Three.js CSS3DRenderer, TrackballControls, on-demand RAF loop & tile builder
│   ├── modal.js        # Accessible Profile Detail Modal controller
│   └── main.js         # App bootstrapper wiring Auth → Sheets → Scene → HUD controls
├── tests/
│   └── run-tests.mjs   # Zero-dependency Node.js unit tests (data, security hygiene, 3D math, camera framing)
└── package.json
```

---

## Running Unit Tests

Requires Node.js 18+:

```bash
npm test
```

---

## Google Cloud & Sheets Security Design

- Only the public **OAuth 2.0 Web Client ID** (`*.apps.googleusercontent.com`) is committed — **no Client Secret** or service account key is stored in the repository.
- OAuth access is scoped to read-only Sheets (`spreadsheets.readonly`) plus basic profile (`userinfo.email`, `userinfo.profile`).
- Authorized JavaScript origin is restricted to `https://afflatedskills-ui.github.io`.
- Both the Google Sheet (Viewer access) and the GCP OAuth Test Users list are configured specifically for `lisa@kasatria.com` as requested in the assignment instructions.

## 4-Face Pyramid (Tetrahedron) Layout
- **`PYRAMID` (Key `5`):** Distributes all records evenly across the 4 equilateral triangular faces of a regular tetrahedron (3 slanted side faces + 1 flat bottom base), with exact outward face normals and custom `up` vectors to avoid gimbal lock on the base face.
