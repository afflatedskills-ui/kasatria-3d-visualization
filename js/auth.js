import { APP_CONFIG } from './config.js';

/**
 * Wait for the async Google Identity Services (gsi/client) script to load.
 */
function waitForGoogleIdentity(timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve(window.google.accounts.oauth2);
      return;
    }

    const start = Date.now();
    const timer = window.setInterval(() => {
      if (window.google?.accounts?.oauth2) {
        window.clearInterval(timer);
        resolve(window.google.accounts.oauth2);
      } else if (Date.now() - start >= timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('Google Sign-In library failed to load. Please disable content blockers and refresh.'));
      }
    }, 100);
  });
}

/**
 * Thin wrapper around Google Identity Services OAuth 2.0 Token Client.
 */
export class GoogleAuthService {
  constructor(clientId = APP_CONFIG.GOOGLE_CLIENT_ID, scopes = APP_CONFIG.SCOPES) {
    this.clientId = clientId;
    this.scopes = scopes;
    this.accessToken = null;
    this.tokenClient = null;
  }

  /**
   * Prompt the user with the Google Account chooser and resolve with an OAuth access token.
   */
  async signIn() {
    const oauth2 = await waitForGoogleIdentity();

    return new Promise((resolve, reject) => {
      this.tokenClient = oauth2.initTokenClient({
        client_id: this.clientId,
        scope: this.scopes,
        callback: (tokenResponse) => {
          if (tokenResponse.error) {
            reject(new Error(`Google Sign-In failed: ${tokenResponse.error_description || tokenResponse.error}`));
            return;
          }
          if (!tokenResponse.access_token) {
            reject(new Error('Google Sign-In did not return an access token.'));
            return;
          }
          this.accessToken = tokenResponse.access_token;
          resolve(this.accessToken);
        },
        error_callback: (err) => {
          if (err?.type === 'popup_closed') {
            reject(new Error('Sign-in popup was closed before completing authentication.'));
          } else if (err?.type === 'popup_failed_to_open') {
            reject(new Error('Sign-in popup was blocked by the browser. Please allow popups for this site.'));
          } else {
            reject(new Error(`Google Sign-In error: ${err?.message || err?.type || 'Unknown error'}`));
          }
        }
      });

      this.tokenClient.requestAccessToken({ prompt: 'select_account' });
    });
  }

  /**
   * Optionally fetch basic profile info (email/name) for HUD display.
   */
  async fetchUserProfile(token = this.accessToken) {
    if (!token) return null;
    try {
      const res = await fetch(APP_CONFIG.USERINFO_ENDPOINT, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  /**
   * Revoke the active OAuth access token and clear local auth state.
   */
  signOut() {
    const token = this.accessToken;
    this.accessToken = null;

    if (token && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(token, () => {});
    }
  }
}
