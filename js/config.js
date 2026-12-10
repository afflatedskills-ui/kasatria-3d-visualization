/**
 * Centralized application configuration for Kasatria 3D Data Visualization.
 */
export const APP_CONFIG = Object.freeze({
  GOOGLE_CLIENT_ID: '349634513689-ekd97h9mfcfjmh06clvflh225s7cgci6.apps.googleusercontent.com',
  SPREADSHEET_ID: '1xdZW-iQwQ6ZDFk9If2LBK5jShFa3EjLCRVfVrcNyngo',
  // Omitting sheet tab prefix reads the first sheet reliably even if renamed
  SHEET_RANGE: 'A:F',
  SCOPES: [
    'https://www.googleapis.com/auth/spreadsheets.readonly',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile'
  ].join(' '),
  USERINFO_ENDPOINT: 'https://www.googleapis.com/oauth2/v3/userinfo',
  SHEETS_API_BASE: 'https://sheets.googleapis.com/v4/spreadsheets'
});

export const LAYOUT_CONFIG = Object.freeze({
  tileWidth: 136,
  tileHeight: 176,
  cameraFovDeg: 40,
  table: {
    columns: 20,
    rows: 10,
    spacingX: 155,
    spacingY: 195
  },
  sphere: {
    radius: 950
  },
  helix: {
    radius: 950,
    angleStep: 0.24,
    verticalStep: 18,
    strands: 2
  },
  grid: {
    columns: 5,
    rows: 4,
    layers: 10,
    spacingX: 320,
    spacingY: 300,
    spacingZ: 420
  },
  pyramid: {
    edgeLength: 2400,
    faces: 4
  },
  transitionDurationMs: 1800,
  autoRotateSpeedRadPerSec: 0.22
});

export const NET_WORTH_THRESHOLDS = Object.freeze({
  LOW_MAX: 100000,
  MEDIUM_MAX: 200000
});
