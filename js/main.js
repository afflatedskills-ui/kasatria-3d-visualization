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

const filterState = {
  query: '',
  activeTier: null
};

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
  searchInput: document.getElementById('search-input'),
  searchClearBtn: document.getElementById('search-clear-btn'),
  filterCount: document.getElementById('filter-count'),
  autoRotateBtn: document.getElementById('autorotate-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  resetCameraBtn: document.getElementById('reset-camera-btn'),
  helpBtn: document.getElementById('controls-help-btn'),
  helpPopover: document.getElementById('controls-popover'),
  signOutBtn: document.getElementById('signout-btn'),
  layoutButtons: Array.from(document.querySelectorAll('#layout-menu button[data-layout]')),
  tierFilterButtons: Array.from(document.querySelectorAll('.tier-filter-btn[data-tier]')),
  countRed: document.getElementById('count-red'),
  countOrange: document.getElementById('count-orange'),
  countGreen: document.getElementById('count-green')
};

function setLoginBusy(isBusy, statusMessage = '', idleButtonLabel = 'Sign in with Google') {
  ui.signInBtn.disabled = isBusy;
  ui.signInLabel.textContent = isBusy ? 'Connecting...' : idleButtonLabel;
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

function setAutoRotateState(enabled) {
  vizScene.setAutoRotate(enabled);
  ui.autoRotateBtn.classList.toggle('active', enabled);
  ui.autoRotateBtn.setAttribute('aria-pressed', String(enabled));
}

function setHelpPopoverOpen(open) {
  ui.helpPopover.hidden = !open;
  ui.helpBtn.setAttribute('aria-expanded', String(open));
}

function syncFilterUI() {
  const isFiltering = Boolean(filterState.query.trim() || filterState.activeTier);
  ui.searchClearBtn.hidden = !isFiltering;

  ui.tierFilterButtons.forEach((btn) => {
    const isActive = btn.dataset.tier === filterState.activeTier;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  const { matched, total } = vizScene.applyFilter(filterState);
  if (isFiltering && total > 0) {
    ui.filterCount.textContent = `${matched} / ${total} shown`;
    ui.filterCount.hidden = false;
  } else {
    ui.filterCount.hidden = true;
  }
}

function clearFilters() {
  filterState.query = '';
  filterState.activeTier = null;
  ui.searchInput.value = '';
  syncFilterUI();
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
  let retryLabel = 'Sign in with Google';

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
    setAutoRotateState(false);
    vizScene.init(records);
    clearFilters();
  } catch (err) {
    const msg = err.message || 'Unable to sign in or load Google Sheet.';
    if (msg.includes('403') || msg.includes('Access denied')) {
      retryLabel = 'Switch Google Account';
    } else if (msg.includes('popup')) {
      retryLabel = 'Retry Google Sign-In';
    }
    showLoginError(msg);
  } finally {
    setLoginBusy(false, '', retryLabel);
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
    syncFilterUI();
    if (activeLayout !== 'table') {
      setActiveLayoutButton(activeLayout);
      vizScene.transitionTo(activeLayout);
    }
  } catch (err) {
    ui.statusText.textContent = err.message || 'Refresh failed';
  } finally {
    ui.refreshBtn.disabled = false;
    ui.refreshBtn.textContent = 'Refresh';
  }
}

function handleSignOut() {
  authService.signOut();
  profileModal.close();
  setHelpPopoverOpen(false);
  setAutoRotateState(false);
  vizScene.destroy();
  clearFilters();
  ui.appScreen.classList.remove('active');
  ui.loginScreen.classList.remove('hidden');
  ui.userPill.hidden = true;
  ui.userEmail.textContent = '';
  clearLoginError();
  setLoginBusy(false, '', 'Sign in with Google');
}

function selectLayout(layoutName) {
  setActiveLayoutButton(layoutName);
  vizScene.transitionTo(layoutName);
}

ui.signInBtn.addEventListener('click', handleSignIn);
ui.refreshBtn.addEventListener('click', handleRefresh);
ui.resetCameraBtn.addEventListener('click', () => vizScene.resetCamera());
ui.signOutBtn.addEventListener('click', handleSignOut);

ui.autoRotateBtn.addEventListener('click', () => {
  setAutoRotateState(!vizScene.autoRotate);
});

ui.helpBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  setHelpPopoverOpen(ui.helpPopover.hidden);
});

document.addEventListener('click', (event) => {
  if (!ui.helpPopover.hidden && !ui.helpPopover.contains(event.target) && event.target !== ui.helpBtn) {
    setHelpPopoverOpen(false);
  }
});

ui.searchInput.addEventListener('input', (event) => {
  filterState.query = event.target.value;
  syncFilterUI();
});

ui.searchClearBtn.addEventListener('click', () => {
  clearFilters();
  ui.searchInput.focus();
});

ui.tierFilterButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const tier = btn.dataset.tier;
    filterState.activeTier = filterState.activeTier === tier ? null : tier;
    syncFilterUI();
  });
});

ui.layoutButtons.forEach((btn) => {
  btn.addEventListener('click', () => selectLayout(btn.dataset.layout));
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    profileModal.close();
    setHelpPopoverOpen(false);
    if (document.activeElement === ui.searchInput) {
      ui.searchInput.blur();
    }
    if (filterState.query || filterState.activeTier) {
      clearFilters();
    }
    return;
  }

  if (!ui.appScreen.classList.contains('active')) return;

  const isTyping = document.activeElement === ui.searchInput;
  if (event.key === '/' && !isTyping) {
    event.preventDefault();
    ui.searchInput.focus();
    return;
  }

  if (isTyping) return;

  if (event.key === '1') selectLayout('table');
  else if (event.key === '2') selectLayout('sphere');
  else if (event.key === '3') selectLayout('helix');
  else if (event.key === '4') selectLayout('grid');
  else if (event.key === '5') selectLayout('pyramid');
  else if (event.key === 'r' || event.key === 'R') vizScene.resetCamera();
});
