import { GoogleAuthService } from './auth.js';
import { summarizeTiers } from './data.js';
import { ProfileModal } from './modal.js';
import { VisualizationScene } from './scene.js';
import { fetchSheetRecords } from './sheets.js';

const authService = new GoogleAuthService();
const profileModal = new ProfileModal();
const sceneContainer = document.getElementById('scene-container');
const vizScene = new VisualizationScene(sceneContainer, (person, tier) => {
  profileModal.open(person, tier);
});

const ui = {
  loginScreen: document.getElementById('login-screen'),
  appScreen: document.getElementById('app-screen'),
  signInBtn: document.getElementById('google-signin-btn'),
  signInLabel: document.getElementById('google-signin-label'),
  loginStatus: document.getElementById('login-status'),
  loginError: document.getElementById('login-error'),
  statusText: document.getElementById('status-text'),
  userPill: document.getElementById('user-pill'),
  userEmail: document.getElementById('user-email'),
  refreshBtn: document.getElementById('refresh-btn'),
  resetCameraBtn: document.getElementById('reset-camera-btn'),
  signOutBtn: document.getElementById('signout-btn'),
  layoutButtons: Array.from(document.querySelectorAll('#layout-menu button[data-layout]')),
  countRed: document.getElementById('count-red'),
  countOrange: document.getElementById('count-orange'),
  countGreen: document.getElementById('count-green')
};

function setLoginBusy(isBusy, statusMessage = '') {
  ui.signInBtn.disabled = isBusy;
  ui.signInLabel.textContent = isBusy ? 'Connecting...' : 'Sign in with Google';
  ui.loginStatus.textContent = statusMessage;
}

function showLoginError(message) {
  ui.loginError.textContent = message;
  ui.loginError.style.display = 'block';
}

function clearLoginError() {
  ui.loginError.textContent = '';
  ui.loginError.style.display = 'none';
}

function setActiveLayoutButton(layoutName) {
  ui.layoutButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.layout === layoutName);
  });
}

function updateSummaryHUD(records, userProfile) {
  const counts = summarizeTiers(records);
  ui.countRed.textContent = String(counts.red);
  ui.countOrange.textContent = String(counts.orange);
  ui.countGreen.textContent = String(counts.green);
  ui.statusText.textContent = `Live Google Sheet · ${records.length} records`;

  if (userProfile?.email) {
    ui.userEmail.textContent = userProfile.email;
    ui.userPill.hidden = false;
  } else {
    ui.userPill.hidden = true;
  }
}

async function handleSignIn() {
  clearLoginError();
  setLoginBusy(true, 'Waiting for Google Sign-In...');

  try {
    const token = await authService.signIn();
    setLoginBusy(true, 'Loading live data from Google Sheets...');

    const [records, userProfile] = await Promise.all([
      fetchSheetRecords(token),
      authService.fetchUserProfile(token)
    ]);

    ui.loginScreen.classList.add('hidden');
    ui.appScreen.classList.add('active');
    updateSummaryHUD(records, userProfile);
    setActiveLayoutButton('table');
    vizScene.init(records);
  } catch (err) {
    showLoginError(err.message || 'Unable to sign in or load Google Sheet.');
  } finally {
    setLoginBusy(false, '');
  }
}

async function handleRefresh() {
  if (!authService.accessToken) return;
  ui.refreshBtn.disabled = true;
  ui.refreshBtn.textContent = 'Refreshing...';

  try {
    const records = await fetchSheetRecords(authService.accessToken);
    const activeLayout = vizScene.currentLayout;
    const currentEmail = ui.userEmail.textContent ? { email: ui.userEmail.textContent } : null;
    updateSummaryHUD(records, currentEmail);
    vizScene.init(records);
    if (activeLayout !== 'table') {
      setActiveLayoutButton(activeLayout);
      vizScene.transitionTo(activeLayout);
    }
  } catch (err) {
    ui.statusText.textContent = err.message || 'Refresh failed';
  } finally {
    ui.refreshBtn.disabled = false;
    ui.refreshBtn.textContent = 'Refresh Data';
  }
}

function handleSignOut() {
  authService.signOut();
  profileModal.close();
  vizScene.destroy();
  ui.appScreen.classList.remove('active');
  ui.loginScreen.classList.remove('hidden');
  ui.userPill.hidden = true;
  ui.userEmail.textContent = '';
  clearLoginError();
}

function selectLayout(layoutName) {
  setActiveLayoutButton(layoutName);
  vizScene.transitionTo(layoutName);
}

ui.signInBtn.addEventListener('click', handleSignIn);
ui.refreshBtn.addEventListener('click', handleRefresh);
ui.resetCameraBtn.addEventListener('click', () => vizScene.resetCamera());
ui.signOutBtn.addEventListener('click', handleSignOut);

ui.layoutButtons.forEach((btn) => {
  btn.addEventListener('click', () => selectLayout(btn.dataset.layout));
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    profileModal.close();
    return;
  }

  if (!ui.appScreen.classList.contains('active')) return;

  if (event.key === '1') selectLayout('table');
  else if (event.key === '2') selectLayout('sphere');
  else if (event.key === '3') selectLayout('helix');
  else if (event.key === '4') selectLayout('grid');
  else if (event.key === 'r' || event.key === 'R') vizScene.resetCamera();
});
