import { APP_CONFIG } from './config.js';
import { normalizeSheetRows } from './data.js';

/**
 * Fetch and normalize live person records from Google Sheets API v4.
 */
export async function fetchSheetRecords(accessToken, options = {}) {
  const spreadsheetId = options.spreadsheetId ?? APP_CONFIG.SPREADSHEET_ID;
  const range = options.range ?? APP_CONFIG.SHEET_RANGE;

  const url = `${APP_CONFIG.SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your Google session expired. Please sign in again.');
    }
    if (response.status === 403) {
      throw new Error('Access denied (403): Make sure this Google account has Viewer access to the Google Sheet.');
    }
    if (response.status === 404) {
      throw new Error('Spreadsheet not found (404): Verify the configured Spreadsheet ID.');
    }
    throw new Error(`Google Sheets API error (${response.status}). Please try again.`);
  }

  const payload = await response.json();
  const records = normalizeSheetRows(payload.values);

  if (records.length === 0) {
    throw new Error('The Google Sheet returned no data rows.');
  }

  return records;
}
