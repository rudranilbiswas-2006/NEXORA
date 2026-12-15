// =========================================================
// NEXORA OTT — APPLICATION STATE, CAPTCHA, PROFILES & STREAMING
// =========================================================

const STORAGE_KEY = 'nexora_ott_state_v1';

const captchaStore = {
  login: '',
  signup: '',
  forgot: ''
};

let forgotFlowState = {
  step: 1,
  email: '',
  otp: ''
};

let playerInterval = null;
let activePlayerSession = null; // { titleId, episodeId, episodeLabel, driveId, directUrl, embedUrl, viewUrl, mode, currentSec, durationSec, isPlaying, subtitlesOn, appliedInitialSeek, fallbackTimer, lastPersistSec }
let nativeAudioCheckTimer = null;

let heroBannerIndex = 0;
let heroPreviewPlaying = true;
let heroAutoTimer = null;
let heroCanvasRaf = null;
let playerCanvasRaf = null;

let uiFilters = {
  nav: 'home',       // 'home' | 'series' | 'movies' | 'kids' | 'free' | 'premium'
  search: '',
  trendingAccess: 'all',
  seriesAccess: 'all',
  moviesAccess: 'all',
  kidsAccess: 'all'
};

let pendingPinCallback = null;

// =========================================================
// STATE INITIALIZATION & PERSISTENCE
// =========================================================
function createInitialState() {
  return {
    users: [],
    settings: {
      seekSeconds: 10,
      doubleTapSeek: true
    },
    session: {
      loggedInUserId: null,
      activeProfileId: null
    }
  };
}

function getPlaybackSettings() {
  if (!appState.settings || typeof appState.settings !== 'object') {
    appState.settings = { seekSeconds: 10, doubleTapSeek: true };
  }
  if (![5, 10, 15, 30].includes(Number(appState.settings.seekSeconds))) {
    appState.settings.seekSeconds = 10;
  }
  if (typeof appState.settings.doubleTapSeek !== 'boolean') {
    appState.settings.doubleTapSeek = true;
  }
  return appState.settings;
}

function normalizeRupeePrice(price) {
  const num = Number(price) || 0;
  if (num === 0) return 0;
  if (num < 10) return num > 6 ? 399 : 199;
  return Math.round(num);
}

function formatRupees(price) {
  return `₹${normalizeRupeePrice(price)}`;
}

let appState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.users)) {
      return createInitialState();
    }
    const beforeCount = parsed.users.length;
    parsed.users = parsed.users.filter(
      u => u && u.id !== 'user-demo' && String(u.email || '').toLowerCase() !== 'demo@nexora.ai'
    );
    if (!parsed.session || parsed.session.loggedInUserId === 'user-demo') {
      parsed.session = { loggedInUserId: null, activeProfileId: null };
    }
    const validIds = new Set(CATALOG.map(c => c.id));
    parsed.users.forEach(u => {
      if (Array.isArray(u.profiles)) {
        u.profiles.forEach(p => {
          if (Array.isArray(p.watchHistory)) {
            p.watchHistory = p.watchHistory.filter(h => validIds.has(h.titleId));
          }
        });
      }
    });
    if (parsed.users.length !== beforeCount) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return createInitialState();
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (err) {
    console.warn('Could not save state:', err);
  }
}

function getCurrentUser() {
  return appState.users.find(u => u.id === appState.session.loggedInUserId) || null;
}

function getCurrentProfile() {
  const user = getCurrentUser();
  if (!user) return null;
  return user.profiles.find(p => p.id === appState.session.activeProfileId) || null;
}

// =========================================================
// UTILITY HELPERS
// =========================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

function formatClockTime(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = n => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatRemainingHuman(secondsLeft) {
  const sec = Math.max(0, Math.floor(secondsLeft));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m left`;
  if (m > 0) return `${m}m ${s}s left`;
  return `${s}s left`;
}

function formatDurationHuman(totalSeconds) {
  const mTotal = Math.round(totalSeconds / 60);
  const h = Math.floor(mTotal / 60);
  const m = mTotal % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasPremiumAccess(user) {
  if (!user) return false;
  return user.subscription.tier === 'trial' || user.subscription.tier === 'paid';
}

function getAccessibleCatalog() {
  const profile = getCurrentProfile();
  if (!profile) return CATALOG;
  if (!profile.isChild) {
    return CATALOG.filter(item => item.minAge <= profile.maxAge);
  }
  return CATALOG.filter(item => item.minAge <= profile.maxAge);
}

// =========================================================
// CANVAS CAPTCHA GENERATOR & VALIDATOR
// =========================================================
function generateCaptcha(scope) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  captchaStore[scope] = code;

  const canvas = document.getElementById(`captcha-canvas-${scope}`);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // Dark plum-burgundy gradient background
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#130a1b');
  grad.addColorStop(1, '#240b18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Interference noise lines
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.28)' : 'rgba(192, 132, 252, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.random() * w, Math.random() * h);
    ctx.bezierCurveTo(
      Math.random() * w, Math.random() * h,
      Math.random() * w, Math.random() * h,
      Math.random() * w, Math.random() * h
    );
    ctx.stroke();
  }

  // Noise dots
  for (let i = 0; i < 30; i++) {
    ctx.fillStyle = 'rgba(246, 243, 248, 0.18)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Distorted characters
  for (let i = 0; i < code.length; i++) {
    ctx.save();
    const x = 18 + i * 25;
    const y = 34 + (Math.random() * 8 - 4);
    const angle = (Math.random() - 0.5) * 0.38;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.font = '700 23px "JetBrains Mono", monospace';
    ctx.fillStyle = i % 2 === 0 ? '#f6f3f8' : '#f9a8d4';
    ctx.fillText(code[i], 0, 0);
    ctx.restore();
  }

  const inputEl = document.getElementById(`captcha-input-${scope}`);
  if (inputEl) inputEl.value = '';
}

function verifyCaptcha(scope) {
  const inputEl = document.getElementById(`captcha-input-${scope}`);
  const entered = (inputEl?.value || '').trim().toUpperCase();
  const expected = captchaStore[scope];
  if (!entered || entered !== expected) {
    generateCaptcha(scope);
    return false;
  }
  return true;
}

// =========================================================
// VIEW ROUTING
// =========================================================
function renderView() {
  const authView = document.getElementById('auth-view');
  const profilesView = document.getElementById('profiles-view');
  const appView = document.getElementById('app-view');

  const user = getCurrentUser();
  const profile = getCurrentProfile();

  if (!user) {
    authView.classList.remove('hidden');
    profilesView.classList.add('hidden');
    appView.classList.add('hidden');
    generateCaptcha('login');
    generateCaptcha('signup');
    generateCaptcha('forgot');
    return;
  }

  if (!profile) {
    authView.classList.add('hidden');
    profilesView.classList.remove('hidden');
    appView.classList.add('hidden');
    renderProfilesHub();
    return;
  }

  authView.classList.add('hidden');
  profilesView.classList.add('hidden');
  appView.classList.remove('hidden');
  renderMainApp();
}

// =========================================================
// AUTHENTICATION HANDLERS (LOGIN / SIGN UP / FORGOT PASSWORD)
// =========================================================
function initAuthUI() {
  // Tab switching
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
  });
  document.querySelectorAll('[data-switch-auth]').forEach(btn => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.switchAuth));
  });

  // Password visibility toggles
  document.querySelectorAll('.toggle-pw-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (!target) return;
      const isPw = target.type === 'password';
      target.type = isPw ? 'text' : 'password';
      btn.textContent = isPw ? 'Hide' : 'Show';
    });
  });

  // Refresh CAPTCHA buttons
  document.querySelectorAll('[data-refresh-captcha]').forEach(btn => {
    btn.addEventListener('click', () => generateCaptcha(btn.dataset.refreshCaptcha));
  });

  // Signup genre pills
  const signupGenresWrap = document.getElementById('signup-genre-pills');
  ALL_GENRES.forEach((genre, idx) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `genre-pill${idx < 2 ? ' selected' : ''}`;
    pill.dataset.genre = genre;
    pill.textContent = genre;
    pill.addEventListener('click', () => pill.classList.toggle('selected'));
    signupGenresWrap.appendChild(pill);
  });

  // LOGIN SUBMIT
  document.getElementById('login-form').addEventListener('submit', e => {
    e.preventDefault();
    const errEl = document.getElementById('login-error');
    errEl.textContent = '';

    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
      errEl.textContent = 'Please enter your email and password.';
      return;
    }

    if (!verifyCaptcha('login')) {
      errEl.textContent = 'Incorrect CAPTCHA code. Please try the refreshed code.';
      return;
    }

    const user = appState.users.find(u => u.email.toLowerCase() === email && u.password === password);
    if (!user) {
      errEl.textContent = 'Invalid email or password. Please check your credentials or create an account.';
      generateCaptcha('login');
      return;
    }

    appState.session.loggedInUserId = user.id;
    appState.session.activeProfileId = null;
    saveState();
    showToast(`Welcome back, ${user.name}! Select a profile.`, 'success');
    renderView();
  });

  // SIGN UP SUBMIT
  document.getElementById('signup-form').addEventListener('submit', e => {
    e.preventDefault();
    const errEl = document.getElementById('signup-error');
    errEl.textContent = '';

    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim().toLowerCase();
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm').value;

    if (!name || !email || !password) {
      errEl.textContent = 'All fields are required.';
      return;
    }
    if (password.length < 8) {
      errEl.textContent = 'Password must be at least 8 characters.';
      return;
    }
    if (password !== confirm) {
      errEl.textContent = 'Passwords do not match.';
      return;
    }
    if (!verifyCaptcha('signup')) {
      errEl.textContent = 'CAPTCHA verification failed. Please enter the new code.';
      return;
    }
    if (appState.users.some(u => u.email.toLowerCase() === email)) {
      errEl.textContent = 'An account with this email already exists. Please log in.';
      generateCaptcha('signup');
      return;
    }

    const selectedGenres = Array.from(document.querySelectorAll('#signup-genre-pills .genre-pill.selected'))
      .map(el => el.dataset.genre);
    const prefs = selectedGenres.length > 0 ? selectedGenres : ['Sci-Fi', 'Thriller'];

    const firstName = name.split(' ')[0] || 'Viewer';
    const newUserId = `user-${Date.now()}`;
    const newUser = {
      id: newUserId,
      name,
      email,
      password,
      parentalPin: '1234',
      subscription: {
        tier: 'free',
        planName: 'Free Tier',
        planPrice: 0,
        trialEligible: true,
        trialEndsAt: null,
        autopayEnabled: false,
        paymentMethod: 'Card / UPI'
      },
      profiles: [
        {
          id: `prof-${Date.now()}-1`,
          name: firstName,
          avatarColor: 'linear-gradient(135deg, #9f1239, #7e22ce)',
          isChild: false,
          maxAge: 18,
          maxRatingCode: 'A 18+',
          screenTimeLimitMin: 0,
          blockPaidUpgrades: false,
          preferredGenres: prefs,
          watchHistory: []
        },
        {
          id: `prof-${Date.now()}-2`,
          name: 'Kids Corner',
          avatarColor: 'linear-gradient(135deg, #9333ea, #ec4899)',
          isChild: true,
          maxAge: 7,
          maxRatingCode: 'UA 7+',
          screenTimeLimitMin: 90,
          blockPaidUpgrades: true,
          preferredGenres: ['Animation', 'Family', 'Comedy'],
          watchHistory: []
        }
      ]
    };

    appState.users.push(newUser);
    appState.session.loggedInUserId = newUser.id;
    appState.session.activeProfileId = null;
    saveState();
    showToast('Account created! You are eligible for 1 Month Free Nexora+.', 'success');
    renderView();
  });

  // FORGOT PASSWORD SUBMIT (2-STEP FLOW WITH CAPTCHA)
  document.getElementById('forgot-form').addEventListener('submit', e => {
    e.preventDefault();
    const errEl = document.getElementById('forgot-error');
    const okEl = document.getElementById('forgot-success');
    errEl.textContent = '';
    okEl.textContent = '';

    if (forgotFlowState.step === 1) {
      const email = document.getElementById('forgot-email').value.trim().toLowerCase();
      if (!email) {
        errEl.textContent = 'Enter your registered email address.';
        return;
      }
      if (!verifyCaptcha('forgot')) {
        errEl.textContent = 'CAPTCHA verification failed. Please retry.';
        return;
      }
      const user = appState.users.find(u => u.email.toLowerCase() === email);
      if (!user) {
        errEl.textContent = 'No Nexora account found for that email.';
        generateCaptcha('forgot');
        return;
      }

      const otp = String(Math.floor(100000 + Math.random() * 900000));
      forgotFlowState = { step: 2, email, otp };
      document.getElementById('forgot-step-2').classList.remove('hidden');
      document.getElementById('otp-demo-banner').innerHTML =
        `Recovery code sent to <strong>${escapeHtml(email)}</strong> — Code: <strong>${otp}</strong>`;
      document.getElementById('forgot-submit-btn').textContent = 'Verify Code & Reset Password';
      showToast(`Recovery code ${otp} generated!`, 'info');
    } else {
      const enteredOtp = document.getElementById('forgot-otp').value.trim();
      const newPw = document.getElementById('forgot-new-pw').value;

      if (enteredOtp !== forgotFlowState.otp) {
        errEl.textContent = 'Invalid 6-digit recovery code.';
        return;
      }
      if (newPw.length < 8) {
        errEl.textContent = 'New password must be at least 8 characters.';
        return;
      }

      const user = appState.users.find(u => u.email.toLowerCase() === forgotFlowState.email);
      if (user) {
        user.password = newPw;
        saveState();
      }
      okEl.textContent = 'Password updated! You can now log in with your new password.';
      showToast('Password reset successfully!', 'success');
      resetForgotFlow();
      setTimeout(() => switchAuthTab('login'), 1200);
    }
  });
}

function resetForgotFlow() {
  forgotFlowState = { step: 1, email: '', otp: '' };
  document.getElementById('forgot-step-2').classList.add('hidden');
  document.getElementById('forgot-otp').value = '';
  document.getElementById('forgot-new-pw').value = '';
  document.getElementById('forgot-submit-btn').textContent = 'Send Recovery Code';
}

function switchAuthTab(tabName) {
  const tabsBar = document.getElementById('auth-tabs');
  if (tabsBar) {
    tabsBar.classList.toggle('hidden', tabName === 'forgot');
  }
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    const active = btn.dataset.authTab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
  const targetForm = document.getElementById(`${tabName}-form`);
  if (targetForm) targetForm.classList.add('active');
  document.getElementById('login-error').textContent = '';
  document.getElementById('signup-error').textContent = '';
  document.getElementById('forgot-error').textContent = '';
  document.getElementById('forgot-success').textContent = '';
  if (tabName === 'forgot') resetForgotFlow();
  generateCaptcha(tabName);
}

// =========================================================
// PROFILES HUB & PARENTAL CONTROL PIN GUARD
// =========================================================
function renderProfilesHub() {
  const user = getCurrentUser();
  if (!user) return;
  const grid = document.getElementById('profiles-grid');
  grid.innerHTML = '';

  user.profiles.forEach(profile => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'profile-tile';
    const initial = profile.name.charAt(0).toUpperCase();
    tile.innerHTML = `
      <div class="profile-avatar-lg" style="background: ${profile.avatarColor};">${escapeHtml(initial)}</div>
      <div class="profile-tile-name">${escapeHtml(profile.name)}</div>
      <span class="profile-role-badge ${profile.isChild ? 'role-kids' : 'role-adult'}">
        ${profile.isChild ? 'Child Account' : 'Adult'}
      </span>
      <span class="profile-meta-small">Max: ${escapeHtml(profile.maxRatingCode)}</span>
    `;
    tile.addEventListener('click', () => selectProfile(profile.id));
    grid.appendChild(tile);
  });
}

function selectProfile(profileId) {
  const user = getCurrentUser();
  const currentProfile = getCurrentProfile();
  const target = user?.profiles.find(p => p.id === profileId);
  if (!target) return;

  // Enforce Parental PIN when exiting a Child account into an Adult account
  if (currentProfile && currentProfile.isChild && !target.isChild) {
    requestParentalPin(
      'Exit Kids Mode',
      `Enter your 4-digit Parental PIN to switch from ${currentProfile.name} to ${target.name}. (Demo PIN: ${user.parentalPin})`,
      () => {
        appState.session.activeProfileId = target.id;
        saveState();
        resetHomepageFilters();
        renderView();
      }
    );
    return;
  }

  appState.session.activeProfileId = target.id;
  saveState();
  resetHomepageFilters();
  renderView();
}

function requestParentalPin(title, desc, onSuccess) {
  document.getElementById('pin-modal-title').textContent = title;
  document.getElementById('pin-modal-desc').innerHTML = desc;
  document.getElementById('pin-input').value = '';
  document.getElementById('pin-error').textContent = '';
  pendingPinCallback = onSuccess;
  openModal('pin-modal');
  setTimeout(() => document.getElementById('pin-input').focus(), 80);
}

// =========================================================
// MAIN OTT HOMEPAGE RENDERING
// =========================================================
function resetHomepageFilters() {
  uiFilters = {
    nav: 'home',
    search: '',
    trendingAccess: 'all',
    seriesAccess: 'all',
    moviesAccess: 'all',
    kidsAccess: 'all'
  };
  const searchInput = document.getElementById('global-search');
  if (searchInput) searchInput.value = '';
  document.querySelectorAll('.nav-link').forEach(b => b.classList.toggle('active', b.dataset.navFilter === 'home'));
}

function renderMainApp() {
  const user = getCurrentUser();
  const profile = getCurrentProfile();
  if (!user || !profile) return;

  renderNavbar(user, profile);
  renderKidsBanner(profile);
  renderHero();
  renderOfferBanner(user, profile);

  const isFiltered = uiFilters.nav !== 'home' || uiFilters.search.trim().length > 0;
  document.getElementById('homepage-sections').classList.toggle('hidden', isFiltered);
  document.getElementById('filtered-section').classList.toggle('hidden', !isFiltered);

  if (isFiltered) {
    renderFilteredCatalog();
  } else {
    renderWatchHistory(profile);
    renderRecommended(profile);
    renderTrending();
    renderSeriesSection();
    renderMoviesSection();
    renderKidsSection();
  }
}

function renderNavbar(user, profile) {
  document.getElementById('nav-profile-avatar').textContent = profile.name.charAt(0).toUpperCase();
  document.getElementById('nav-profile-avatar').style.background = profile.avatarColor;
  document.getElementById('nav-profile-name').textContent = profile.name;
  document.getElementById('nav-kids-pill').classList.toggle('hidden', !profile.isChild);

  const offerBtn = document.getElementById('nav-offer-btn');
  if (hasPremiumAccess(user)) {
    offerBtn.textContent = user.subscription.tier === 'trial' ? 'Trial Active' : 'Nexora+ Active';
  } else {
    offerBtn.textContent = user.subscription.trialEligible ? '1 Month Free' : 'Upgrade';
  }
  offerBtn.classList.toggle('hidden', profile.isChild && profile.blockPaidUpgrades);

  document.getElementById('dd-account-email').textContent = user.email;
  document.getElementById('dd-plan-badge').textContent = hasPremiumAccess(user)
    ? `${user.subscription.planName} • ${user.subscription.autopayEnabled ? 'Autopay On' : 'Autopay Cancelled'}`
    : (user.subscription.trialEligible ? 'Free Tier • 1 Month Free Available' : 'Free Tier');

  const ddList = document.getElementById('dd-profile-list');
  ddList.innerHTML = '';
  user.profiles.forEach(p => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `dd-profile-switch${p.id === profile.id ? ' current' : ''}`;
    btn.innerHTML = `
      <span>${escapeHtml(p.name)}</span>
      <span class="profile-role-badge ${p.isChild ? 'role-kids' : 'role-adult'}">${p.isChild ? 'Kids' : 'Adult'}</span>
    `;
    btn.addEventListener('click', () => {
      document.getElementById('profile-dropdown').classList.add('hidden');
      if (p.id !== profile.id) selectProfile(p.id);
    });
    ddList.appendChild(btn);
  });
}

function renderKidsBanner(profile) {
  const banner = document.getElementById('kids-mode-banner');
  banner.classList.toggle('hidden', !profile.isChild);
  if (profile.isChild) {
    document.getElementById('kids-max-rating-label').textContent = `Max Rating: ${profile.maxRatingCode}`;
    document.getElementById('kids-screentime-label').textContent =
      profile.screenTimeLimitMin > 0 ? `${profile.screenTimeLimitMin} min/day` : 'Unlimited';
  }
}

function stopHeroAnimations() {
  if (heroAutoTimer) {
    clearInterval(heroAutoTimer);
    heroAutoTimer = null;
  }
  if (heroCanvasRaf) {
    cancelAnimationFrame(heroCanvasRaf);
    heroCanvasRaf = null;
  }
}

function startHeroVideoMotion(canvas, category) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let t = 0;

  const drawFrame = () => {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Moody burgundy & violet animated cinema motion waves
    const speed = heroPreviewPlaying ? 0.018 : 0.002;
    t += speed;

    for (let i = 0; i < 4; i++) {
      const yBase = h * (0.28 + i * 0.16);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 28) {
        const wave = Math.sin(x * 0.005 + t * (1 + i * 0.25) + i) * (24 + i * 7);
        ctx.lineTo(x, yBase + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0
        ? `rgba(159, 18, 57, ${0.14 - i * 0.02})`
        : `rgba(126, 34, 206, ${0.14 - i * 0.02})`;
      ctx.fill();
    }

    // Subtle moving spotlight beam
    const spotX = w * (0.65 + Math.sin(t * 0.6) * 0.12);
    const spotY = h * (0.35 + Math.cos(t * 0.45) * 0.08);
    const radial = ctx.createRadialGradient(spotX, spotY, 12, spotX, spotY, 320);
    radial.addColorStop(0, category === 'series' ? 'rgba(190, 24, 93, 0.28)' : 'rgba(147, 51, 234, 0.28)');
    radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);

    heroCanvasRaf = requestAnimationFrame(drawFrame);
  };

  heroCanvasRaf = requestAnimationFrame(drawFrame);
}

function renderHero() {
  stopHeroAnimations();
  const accessible = getAccessibleCatalog();
  const profile = getCurrentProfile();
  const scored = scoreCatalogForProfile(accessible, profile);
  const slides = scored.slice(0, 4);
  const heroSection = document.getElementById('hero-section');

  if (slides.length === 0) {
    heroSection.innerHTML = '';
    return;
  }

  heroBannerIndex = ((heroBannerIndex % slides.length) + slides.length) % slides.length;
  const featured = slides[heroBannerIndex];

  const historyItem = profile.watchHistory.find(h => h.titleId === featured.id);
  const playLabel = historyItem
    ? `▶ Resume (${formatRemainingHuman(historyItem.durationSeconds - historyItem.leftOffSeconds)})`
    : '▶ Watch Now';

  heroSection.innerHTML = `
    <div class="hero-card">
      <div class="hero-bg-art" style="background-image: ${featured.poster};"></div>
      <canvas id="hero-video-canvas" class="hero-video-canvas" width="1280" height="460"></canvas>
      <div class="hero-scrim"></div>

      <div class="hero-top-bar">
        <span class="banner-live-pill">
          <span class="banner-live-dot"></span>
          <span>Featured Video Banner · ${heroPreviewPlaying ? 'Preview Playing' : 'Preview Paused'}</span>
        </span>
        <div class="banner-nav-controls">
          <button type="button" id="banner-preview-toggle" class="btn btn-subtle btn-xs">
            ${heroPreviewPlaying ? '⏸ Pause Video' : '▶ Play Video'}
          </button>
          <button type="button" id="banner-prev-btn" class="banner-arrow-btn" aria-label="Previous video">‹</button>
          <button type="button" id="banner-next-btn" class="banner-arrow-btn" aria-label="Next video">›</button>
        </div>
      </div>

      <div class="hero-content">
        <div class="hero-badges">
          <span class="badge badge-ai">${featured.aiScore}% Match</span>
          <span class="badge ${featured.access === 'free' ? 'badge-free' : 'badge-paid'}">
            ${featured.access === 'free' ? 'Free' : 'Nexora+'}
          </span>
          <span class="badge badge-type">${featured.category === 'series' ? 'Series' : 'Movie'}</span>
          <span class="badge badge-rating">${escapeHtml(featured.maturity)}</span>
        </div>
        <h2 class="hero-title">${escapeHtml(featured.title)}</h2>
        <div class="hero-meta">
          <span>★ ${featured.rating}</span>
          <span>·</span>
          <span>${featured.year}</span>
          <span>·</span>
          <span>${featured.category === 'series' ? `${featured.seasons} Season${featured.seasons > 1 ? 's' : ''} · ${featured.episodes.length} Episodes` : formatDurationHuman(featured.durationSeconds)}</span>
          <span>·</span>
          <span>${featured.genres.join(', ')}</span>
        </div>
        <p class="hero-desc">${escapeHtml(featured.description)}</p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" id="hero-play-btn">${playLabel}</button>
          <button type="button" class="btn btn-outline" id="hero-detail-btn">Details</button>
        </div>
      </div>

      <div class="banner-dots" aria-label="Video banner slides">
        ${slides.map((s, idx) => `
          <button type="button" class="banner-dot${idx === heroBannerIndex ? ' active' : ''}" data-banner-idx="${idx}" aria-label="Show ${escapeHtml(s.title)}"></button>
        `).join('')}
      </div>
    </div>
  `;

  startHeroVideoMotion(document.getElementById('hero-video-canvas'), featured.category);

  document.getElementById('hero-play-btn').addEventListener('click', () => handlePlayRequest(featured.id));
  document.getElementById('hero-detail-btn').addEventListener('click', () => openDetailModal(featured.id));

  document.getElementById('banner-prev-btn').addEventListener('click', () => {
    heroBannerIndex = (heroBannerIndex - 1 + slides.length) % slides.length;
    renderHero();
  });
  document.getElementById('banner-next-btn').addEventListener('click', () => {
    heroBannerIndex = (heroBannerIndex + 1) % slides.length;
    renderHero();
  });
  document.getElementById('banner-preview-toggle').addEventListener('click', () => {
    heroPreviewPlaying = !heroPreviewPlaying;
    renderHero();
  });
  heroSection.querySelectorAll('.banner-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      heroBannerIndex = Number(dot.dataset.bannerIdx);
      renderHero();
    });
  });

  if (heroPreviewPlaying && slides.length > 1) {
    heroAutoTimer = setInterval(() => {
      if (activePlayerSession) return;
      heroBannerIndex = (heroBannerIndex + 1) % slides.length;
      renderHero();
    }, 7000);
  }
}

function renderOfferBanner(user, profile) {
  const section = document.getElementById('offer-banner-section');
  if (profile.isChild && profile.blockPaidUpgrades) {
    section.classList.add('hidden');
    return;
  }
  section.classList.remove('hidden');

  const card = document.getElementById('offer-banner-card');
  const tagEl = card?.querySelector('.offer-tag');
  const headingEl = card?.querySelector('h3');
  const desc = document.getElementById('offer-banner-desc');
  const cta = document.getElementById('claim-offer-cta');
  const note = document.getElementById('offer-status-note');
  const planPriceLabel = formatRupees(user.subscription.planPrice);

  if (user.subscription.tier === 'trial') {
    const daysLeft = user.subscription.trialEndsAt
      ? Math.max(1, Math.ceil((user.subscription.trialEndsAt - Date.now()) / (1000 * 60 * 60 * 24)))
      : 30;
    if (tagEl) tagEl.textContent = 'Trial Active';
    if (headingEl) headingEl.textContent = 'Your 1-Month Free Trial is active';
    desc.innerHTML = `Your <strong>1-Month Free Trial</strong> is active (${daysLeft} days left). ${
      user.subscription.autopayEnabled
        ? `Autopay is scheduled for <strong>${planPriceLabel}/mo</strong> after Day 30.`
        : 'Autopay is currently cancelled — your access ends after the trial.'
    }`;
    cta.textContent = 'Manage Autopay & Plan';
    note.textContent = user.subscription.autopayEnabled ? 'Autopay Active' : 'Autopay Cancelled';
  } else if (user.subscription.tier === 'paid') {
    if (tagEl) tagEl.textContent = 'Nexora+ Active';
    if (headingEl) headingEl.textContent = `${user.subscription.planName} is active`;
    desc.innerHTML = `You are subscribed to <strong>${escapeHtml(user.subscription.planName)}</strong> (${planPriceLabel}/mo). All Nexora+ &amp; Free titles are unlocked in 4K HDR.`;
    cta.textContent = 'Manage Subscription';
    note.textContent = user.subscription.autopayEnabled ? 'Autopay Active' : 'Manual Renewal';
  } else if (!user.subscription.trialEligible) {
    if (tagEl) tagEl.textContent = 'Nexora+ Subscription';
    if (headingEl) headingEl.textContent = 'Upgrade to Nexora+ from ₹199/mo';
    desc.innerHTML = `Your 1-month free trial has been used. Continue to payment starting at <strong>₹199/mo</strong> to unlock all Nexora+ Series &amp; Movies.`;
    cta.textContent = 'Subscribe to Nexora+';
    note.textContent = 'Paid Plan Required';
  } else {
    if (tagEl) tagEl.textContent = 'New Member Offer';
    if (headingEl) headingEl.textContent = 'First month free, then ₹199/mo autopay';
    desc.innerHTML = `Unlock every Nexora+ Series &amp; Movie in 4K HDR. <strong>₹0 due today for 30 days</strong>, then <strong>₹199/month autopay</strong>. Cancel anytime before Day 30.`;
    cta.textContent = 'Start 1-Month Free Trial';
    note.textContent = '₹0 due today';
  }
}

// =========================================================
// WATCH HISTORY (WHERE USER LEFT OFF & TIME REMAINING)
// =========================================================
function renderWatchHistory(profile) {
  const grid = document.getElementById('watch-history-grid');
  const countEl = document.getElementById('watch-history-count');
  const accessibleIds = new Set(getAccessibleCatalog().map(c => c.id));

  const items = [...profile.watchHistory]
    .filter(h => accessibleIds.has(h.titleId))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  countEl.textContent = `${items.length} active title${items.length === 1 ? '' : 's'}`;
  grid.innerHTML = '';

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        No watch history yet for <strong>${escapeHtml(profile.name)}</strong>. Start watching any series or movie to track where you left off!
      </div>
    `;
    return;
  }

  items.forEach(entry => {
    const title = CATALOG.find(c => c.id === entry.titleId);
    if (!title) return;

    const pct = Math.min(100, Math.max(2, Math.round((entry.leftOffSeconds / entry.durationSeconds) * 100)));
    const remainingSec = Math.max(0, entry.durationSeconds - entry.leftOffSeconds);
    const leftOffStr = formatClockTime(entry.leftOffSeconds);
    const remainingStr = formatRemainingHuman(remainingSec);

    const card = document.createElement('div');
    card.className = 'history-card';
    card.innerHTML = `
      <div class="history-thumb">
        <div class="card-poster-bg" style="background-image: ${title.poster};"></div>
        ${title.posterSrc ? `<img class="history-thumb-img${title.posterRatio === 'wide' ? ' is-wide' : ''}" src="${escapeHtml(title.posterSrc)}" alt="${escapeHtml(title.title)} thumbnail" loading="lazy" />` : ''}
        <div class="history-thumb-top">
          <span class="badge ${title.access === 'free' ? 'badge-free' : 'badge-paid'}">${title.access === 'free' ? 'Free' : 'Nexora+'}</span>
          <span class="badge badge-type">${title.category === 'series' ? 'Series' : 'Movie'}</span>
        </div>
        <div>
          <div class="history-thumb-bottom">
            <span style="font-size:0.75rem;color:#e2e8f0;font-weight:600;">${pct}% watched</span>
            <span style="font-size:0.75rem;color:#cbd5e1;">Total ${formatClockTime(entry.durationSeconds)}</span>
          </div>
          <div class="history-progress-track">
            <div class="history-progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
      </div>
      <div class="history-body">
        <div class="history-title-row">
          <h3>${escapeHtml(title.title)}</h3>
          <span class="badge badge-rating">${escapeHtml(title.maturity)}</span>
        </div>
        <div class="history-episode-tag">${escapeHtml(entry.episodeLabel || 'Feature Film')}</div>
        <div class="history-time-line">
          <span class="left-off-label">Left off at ${leftOffStr}</span>
          <span class="time-remaining-label">${remainingStr}</span>
        </div>
        <div class="history-actions">
          <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-resume-id="${title.id}">▶ Resume</button>
          <button type="button" class="btn btn-subtle btn-sm" data-remove-history="${title.id}" title="Remove from Watch History">✕</button>
        </div>
      </div>
    `;

    card.querySelector('[data-resume-id]').addEventListener('click', () => {
      handlePlayRequest(title.id, entry.episodeId, entry.leftOffSeconds);
    });

    card.querySelector('[data-remove-history]').addEventListener('click', () => {
      profile.watchHistory = profile.watchHistory.filter(h => h.titleId !== title.id);
      saveState();
      renderWatchHistory(profile);
      showToast(`Removed "${title.title}" from watch history.`, 'info');
    });

    grid.appendChild(card);
  });
}

// =========================================================
// AI RECOMMENDATION ENGINE (ACCORDING TO USER PREFERENCE)
// =========================================================
function scoreCatalogForProfile(catalogList, profile) {
  const userPrefs = profile?.preferredGenres || [];
  const historyGenres = new Set();
  (profile?.watchHistory || []).forEach(h => {
    const t = CATALOG.find(c => c.id === h.titleId);
    if (t) t.genres.forEach(g => historyGenres.add(g));
  });

  return catalogList.map(item => {
    const matchedPrefs = item.genres.filter(g => userPrefs.includes(g));
    const matchedHistory = item.genres.filter(g => historyGenres.has(g));
    let score = 68 + matchedPrefs.length * 10 + matchedHistory.length * 4 + (item.rating - 8) * 3;
    score = Math.min(99, Math.max(72, Math.round(score)));

    let reason = 'Top Cloud Pick';
    if (matchedPrefs.length > 0) {
      reason = `Matches your ${matchedPrefs.slice(0, 2).join(' & ')} taste`;
    } else if (matchedHistory.length > 0) {
      reason = `Inspired by your ${matchedHistory[0]} history`;
    }

    return { ...item, aiScore: score, aiReason: reason };
  }).sort((a, b) => b.aiScore - a.aiScore);
}

function renderRecommended(profile) {
  document.getElementById('recommended-heading').textContent = `Picked for ${profile.name}`;
  const chipsEl = document.getElementById('active-pref-chips');
  chipsEl.innerHTML = profile.preferredGenres
    .map(g => `<span class="pref-chip-tag">${escapeHtml(g)}</span>`)
    .join('');

  const accessible = getAccessibleCatalog();
  const scored = scoreCatalogForProfile(accessible, profile).slice(0, 8);
  renderMediaGrid('recommended-grid', scored, { showAiReason: true });
}

function renderTrending() {
  let list = getAccessibleCatalog().filter(item => item.trendingRank !== null);
  list.sort((a, b) => a.trendingRank - b.trendingRank);
  if (uiFilters.trendingAccess !== 'all') {
    list = list.filter(item => item.access === uiFilters.trendingAccess);
  }
  const scored = scoreCatalogForProfile(list, getCurrentProfile()).sort((a, b) => a.trendingRank - b.trendingRank);
  renderMediaGrid('trending-grid', scored, { showRank: true });
}

function renderSeriesSection() {
  let list = getAccessibleCatalog().filter(item => item.category === 'series');
  if (uiFilters.seriesAccess !== 'all') {
    list = list.filter(item => item.access === uiFilters.seriesAccess);
  }
  const scored = scoreCatalogForProfile(list, getCurrentProfile());
  renderMediaGrid('series-grid', scored, {});
}

function renderMoviesSection() {
  let list = getAccessibleCatalog().filter(item => item.category === 'movie');
  if (uiFilters.moviesAccess !== 'all') {
    list = list.filter(item => item.access === uiFilters.moviesAccess);
  }
  const scored = scoreCatalogForProfile(list, getCurrentProfile());
  renderMediaGrid('movies-grid', scored, {});
}

function isKidsTitle(item) {
  return Boolean(item.kidsSection) || item.minAge <= 7 || item.genres.includes('Animation');
}

function renderKidsSection() {
  let list = getAccessibleCatalog().filter(isKidsTitle);
  if (uiFilters.kidsAccess !== 'all') {
    list = list.filter(item => item.access === uiFilters.kidsAccess);
  }
  const scored = scoreCatalogForProfile(list, getCurrentProfile());
  scored.sort((a, b) => (a.minAge - b.minAge) || (b.aiScore - a.aiScore));
  renderMediaGrid('kids-grid', scored, {});
}

function renderFilteredCatalog() {
  let list = getAccessibleCatalog();
  let titleLabel = 'Catalog';

  if (uiFilters.nav === 'series') {
    list = list.filter(i => i.category === 'series');
    titleLabel = 'All Web Series';
  } else if (uiFilters.nav === 'movies') {
    list = list.filter(i => i.category === 'movie');
    titleLabel = 'All Movies';
  } else if (uiFilters.nav === 'kids') {
    list = list.filter(isKidsTitle);
    titleLabel = 'Kids & Family';
  } else if (uiFilters.nav === 'free') {
    list = list.filter(i => i.access === 'free');
    titleLabel = 'Free to Watch (No Subscription Needed)';
  } else if (uiFilters.nav === 'premium') {
    list = list.filter(i => i.access === 'paid');
    titleLabel = 'Nexora+ Originals';
  }

  const q = uiFilters.search.trim().toLowerCase();
  if (q) {
    list = list.filter(i =>
      i.title.toLowerCase().includes(q) ||
      i.description.toLowerCase().includes(q) ||
      i.genres.some(g => g.toLowerCase().includes(q)) ||
      i.category.toLowerCase().includes(q)
    );
    titleLabel = `Search Results for "${uiFilters.search.trim()}"`;
  }

  document.getElementById('filtered-title').textContent = `${titleLabel} (${list.length})`;
  const scored = scoreCatalogForProfile(list, getCurrentProfile());
  renderMediaGrid('filtered-grid', scored, { showAiReason: true });
}

function renderMediaGrid(containerId, items, options = {}) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';

  if (items.length === 0) {
    container.innerHTML = `<div class="empty-state">No titles match the current filter or parental control maturity level.</div>`;
    return;
  }

  const user = getCurrentUser();
  const isSubscribed = hasPremiumAccess(user);

  items.forEach(item => {
    const locked = item.access === 'paid' && !isSubscribed;
    const card = document.createElement('article');
    card.className = 'media-card';

    const metaText = item.category === 'series'
      ? `${item.seasons} Season${item.seasons > 1 ? 's' : ''} • ${item.episodes.length} Eps`
      : formatDurationHuman(item.durationSeconds);

    card.innerHTML = `
      <div class="card-poster">
        <div class="card-poster-bg" style="background-image: ${item.poster};"></div>
        ${item.posterSrc ? `<img class="card-poster-img${item.posterRatio === 'wide' ? ' is-wide' : ''}" src="${escapeHtml(item.posterSrc)}" alt="${escapeHtml(item.title)} poster" loading="lazy" />` : ''}
        <div class="card-top-badges">
          ${options.showRank && item.trendingRank ? `<span class="trend-rank">#${item.trendingRank}</span>` : `<span class="badge badge-type">${item.category === 'series' ? 'Series' : 'Movie'}</span>`}
          <span class="badge ${item.access === 'free' ? 'badge-free' : 'badge-paid'}">
            ${item.access === 'free' ? 'Free' : (locked ? 'Locked · Nexora+' : 'Nexora+')}
          </span>
        </div>
        <div class="card-bottom-info">
          <span class="badge badge-ai">${item.aiScore}% Match</span>
          <span class="badge badge-rating">${escapeHtml(item.maturity)}</span>
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(item.title)}</h3>
        <div class="card-meta">
          <span>★ ${item.rating}</span>
          <span>·</span>
          <span>${item.year}</span>
          <span>·</span>
          <span>${metaText}</span>
        </div>
        ${options.showAiReason ? `<div class="card-ai-reason">${escapeHtml(item.aiReason)}</div>` : ''}
        <p class="card-desc">${escapeHtml(item.description)}</p>
        <div class="card-footer-row">
          <span style="font-size:0.75rem;color:var(--text-muted);">${item.genres.slice(0, 2).join(' · ')}</span>
          <button type="button" class="btn ${locked ? 'btn-accent-outline' : 'btn-primary'} btn-xs card-play-btn">
            ${locked ? 'Unlock' : '▶ Watch'}
          </button>
        </div>
      </div>
    `;

    card.addEventListener('click', e => {
      if (e.target.closest('.card-play-btn')) {
        handlePlayRequest(item.id);
      } else {
        openDetailModal(item.id);
      }
    });

    container.appendChild(card);
  });
}

// =========================================================
// PLAYBACK GATING, DETAIL MODAL & CLOUD VIDEO PLAYER
// =========================================================
function handlePlayRequest(titleId, specificEpisodeId = null, resumeSeconds = null) {
  const user = getCurrentUser();
  const profile = getCurrentProfile();
  const item = CATALOG.find(c => c.id === titleId);
  if (!user || !profile || !item) return;

  if (item.minAge > profile.maxAge) {
    showToast(`Blocked by Parental Controls (${profile.maxRatingCode} max).`, 'error');
    return;
  }

  if (item.access === 'paid' && !hasPremiumAccess(user)) {
    if (profile.isChild && profile.blockPaidUpgrades) {
      showToast('This is a Nexora+ title. Nexora+ upgrades are locked on Child Accounts.', 'warn');
      return;
    }
    showToast('Nexora+ subscription required. Start your 1-Month Free Trial!', 'warn');
    openSubscriptionModal(item.title);
    return;
  }

  // Determine episode & starting timestamp
  const historyEntry = profile.watchHistory.find(h => h.titleId === item.id);
  let episode = null;
  if (item.category === 'series' && item.episodes?.length) {
    const targetEpId = specificEpisodeId || historyEntry?.episodeId || null;
    episode = targetEpId
      ? item.episodes.find(ep => ep.id === targetEpId) || item.episodes[0]
      : item.episodes[0];
  }

  let startAt = 0;
  if (resumeSeconds !== null) {
    startAt = resumeSeconds;
  } else if (historyEntry && (!episode || historyEntry.episodeId === episode.id)) {
    startAt = historyEntry.leftOffSeconds;
  }

  const durationSec = episode ? episode.durationSeconds : item.durationSeconds;
  const episodeLabel = episode ? `${episode.label} • ${episode.title}` : 'Feature Film';
  const driveId = item.driveId || extractDriveId(item.embedUrl || item.viewUrl);

  startCloudPlayer({
    titleId: item.id,
    title: item.title,
    poster: item.poster,
    driveId,
    directUrl: item.directVideoUrl || null,
    embedUrl: item.embedUrl || null,
    viewUrl: item.viewUrl || null,
    episodeId: episode ? episode.id : null,
    episodeLabel,
    mode: item.directVideoUrl ? 'native' : (driveId || item.embedUrl ? 'iframe' : 'canvas'),
    currentSec: Math.min(startAt, Math.max(0, durationSec - 5)),
    durationSec,
    isPlaying: true,
    subtitlesOn: false,
    appliedInitialSeek: false,
    fallbackTimer: null,
    lastPersistSec: Math.round(startAt)
  });
}

function openDetailModal(titleId) {
  const item = CATALOG.find(c => c.id === titleId);
  const user = getCurrentUser();
  const profile = getCurrentProfile();
  if (!item || !user || !profile) return;

  const scored = scoreCatalogForProfile([item], profile)[0];
  const locked = item.access === 'paid' && !hasPremiumAccess(user);
  const historyEntry = profile.watchHistory.find(h => h.titleId === item.id);

  let episodesHtml = '';
  if (item.category === 'series' && item.episodes) {
    episodesHtml = `
      <div style="margin-top:20px;">
        <h3>Episodes (${item.episodes.length})</h3>
        <div class="episodes-list">
          ${item.episodes.map(ep => `
            <div class="episode-row">
              <div>
                <h4>${escapeHtml(ep.label)} — ${escapeHtml(ep.title)}</h4>
                <p>${escapeHtml(ep.summary)} • ${formatDurationHuman(ep.durationSeconds)}</p>
              </div>
              <button type="button" class="btn btn-primary btn-sm detail-ep-play" data-ep-id="${ep.id}">
                ${locked ? '🔒 Unlock' : '▶ Play'}
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  const body = document.getElementById('detail-modal-body');
  body.innerHTML = `
    <div class="detail-hero" style="background-image:${item.poster};">
      <div class="detail-hero-inner">
        <div class="hero-badges">
          <span class="badge badge-ai">${scored.aiScore}% Match</span>
          <span class="badge ${item.access === 'free' ? 'badge-free' : 'badge-paid'}">
            ${item.access === 'free' ? 'Free' : 'Nexora+'}
          </span>
          <span class="badge badge-rating">${escapeHtml(item.maturity)}</span>
        </div>
        <h2>${escapeHtml(item.title)}</h2>
        <div class="hero-meta" style="margin-bottom:0;">
          <span>★ ${item.rating}</span>
          <span>·</span>
          <span>${item.year}</span>
          <span>·</span>
          <span>${item.genres.join(', ')}</span>
        </div>
      </div>
    </div>

    <p style="color:#d6cee0;margin-bottom:14px;line-height:1.6;">${escapeHtml(item.description)}</p>
    <p style="color:var(--text-secondary);font-size:0.86rem;margin-bottom:18px;">
      <strong>Cast:</strong> ${escapeHtml(item.cast.join(', '))}
    </p>

    ${historyEntry ? `
      <div class="history-time-line" style="margin-bottom:16px;padding:10px 12px;background:var(--bg-surface);border-radius:8px;border:1px solid var(--border-subtle);">
        <span class="left-off-label">Left off at ${formatClockTime(historyEntry.leftOffSeconds)}</span>
        <span class="time-remaining-label">${formatRemainingHuman(historyEntry.durationSeconds - historyEntry.leftOffSeconds)}</span>
      </div>
    ` : ''}

    <div style="display:flex;gap:10px;flex-wrap:wrap;">
      <button type="button" id="detail-main-play" class="btn btn-primary">
        ${locked ? 'Unlock with 1 Month Free Trial' : (historyEntry ? '▶ Resume Watching' : '▶ Watch Now')}
      </button>
    </div>

    ${episodesHtml}
  `;

  document.getElementById('detail-main-play').addEventListener('click', () => {
    closeModal('detail-modal');
    handlePlayRequest(item.id);
  });

  body.querySelectorAll('.detail-ep-play').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal('detail-modal');
      handlePlayRequest(item.id, btn.dataset.epId, null);
    });
  });

  openModal('detail-modal');
}

// =========================================================
// CLOUD VIDEO PLAYER (SYNCED DRIVE STREAM + FALLBACK + DOUBLE-TAP SEEK)
// =========================================================
function extractDriveId(url) {
  if (!url) return null;
  const m = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

function buildDriveDirectUrl(driveId) {
  return driveId
    ? `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveId)}&export=download&confirm=t`
    : null;
}

function buildDrivePreviewUrl(driveId, startSeconds = 0) {
  if (!driveId) return '';
  const sec = Math.max(0, Math.floor(startSeconds || 0));
  return sec > 1
    ? `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview?t=${sec}`
    : `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview`;
}

function syncSeekSettingsUI() {
  const settings = getPlaybackSettings();
  const sec = settings.seekSeconds;

  const rewindBtn = document.getElementById('player-rewind');
  const forwardBtn = document.getElementById('player-forward');
  if (rewindBtn) rewindBtn.textContent = `-${sec}s`;
  if (forwardBtn) forwardBtn.textContent = `+${sec}s`;

  const leftLbl = document.getElementById('seek-anim-left-label');
  const rightLbl = document.getElementById('seek-anim-right-label');
  if (leftLbl) leftLbl.textContent = `-${sec}s`;
  if (rightLbl) rightLbl.textContent = `+${sec}s`;

  const hintEl = document.getElementById('player-seek-hint');
  if (hintEl) {
    hintEl.textContent = settings.doubleTapSeek
      ? `Double-tap left/right to seek ${sec}s`
      : 'Double-tap seek disabled (change in Settings)';
  }

  document.querySelectorAll('#modal-seek-pills .pill-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.seekSec) === sec);
  });

  const modalToggle = document.getElementById('modal-doubletap-toggle');
  if (modalToggle) modalToggle.checked = settings.doubleTapSeek;
}

function setPlayerLoader(visible, text = 'Connecting to cloud stream…') {
  const loader = document.getElementById('player-stream-loader');
  const label = document.getElementById('player-stream-loader-text');
  if (label) label.textContent = text;
  if (loader) loader.classList.toggle('hidden', !visible);
}

function seekPlayerTo(targetSec) {
  if (!activePlayerSession) return;
  const clamped = Math.max(0, Math.min(activePlayerSession.durationSec, Math.round(targetSec)));
  activePlayerSession.currentSec = clamped;

  const videoEl = document.getElementById('player-html-video');
  if (activePlayerSession.mode === 'native' && videoEl && videoEl.readyState >= 1) {
    videoEl.currentTime = clamped;
  } else if (activePlayerSession.mode === 'iframe' && activePlayerSession.driveId) {
    const iframe = document.getElementById('player-embed-iframe');
    if (iframe) iframe.src = buildDrivePreviewUrl(activePlayerSession.driveId, clamped);
  }

  syncPlayerUI();
  persistPlayerProgress();
}

function triggerSeek(direction) {
  if (!activePlayerSession) return;
  const { seekSeconds } = getPlaybackSettings();
  const delta = direction === 'left' ? -seekSeconds : seekSeconds;
  const videoEl = document.getElementById('player-html-video');
  const baseSec = activePlayerSession.mode === 'native' && videoEl && videoEl.readyState >= 1
    ? videoEl.currentTime
    : activePlayerSession.currentSec;

  seekPlayerTo(baseSec + delta);

  const animEl = document.getElementById(direction === 'left' ? 'seek-anim-left' : 'seek-anim-right');
  if (animEl) {
    animEl.classList.remove('active');
    void animEl.offsetWidth;
    animEl.classList.add('active');
  }
}

function startPlayerMotionCanvas() {
  if (playerCanvasRaf) {
    cancelAnimationFrame(playerCanvasRaf);
    playerCanvasRaf = null;
  }
  const canvas = document.getElementById('player-motion-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let phase = 0;
  const draw = () => {
    if (!activePlayerSession || activePlayerSession.mode !== 'canvas') return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (activePlayerSession.isPlaying) phase += 0.025;

    const progressRatio = activePlayerSession.currentSec / Math.max(1, activePlayerSession.durationSec);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const yMid = h * (0.35 + i * 0.18);
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) {
        const y = yMid + Math.sin(x * 0.008 + phase + progressRatio * 12 + i * 1.4) * (28 + i * 10);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = i === 0
        ? 'rgba(190, 24, 93, 0.22)'
        : i === 1
          ? 'rgba(126, 34, 206, 0.20)'
          : 'rgba(136, 19, 55, 0.24)';
      ctx.fill();
    }

    playerCanvasRaf = requestAnimationFrame(draw);
  };

  playerCanvasRaf = requestAnimationFrame(draw);
}

function activatePlayerMode(mode, reasonToast = null) {
  if (!activePlayerSession) return;
  const session = activePlayerSession;
  if (session.fallbackTimer) {
    clearTimeout(session.fallbackTimer);
    session.fallbackTimer = null;
  }
  if (nativeAudioCheckTimer) {
    clearTimeout(nativeAudioCheckTimer);
    nativeAudioCheckTimer = null;
  }

  session.mode = mode;

  const videoEl = document.getElementById('player-html-video');
  const iframe = document.getElementById('player-embed-iframe');
  const playPauseBtn = document.getElementById('player-play-pause');
  const qualitySelect = document.getElementById('player-quality-select');
  const iframeNote = document.getElementById('player-iframe-note');
  const ccBtn = document.getElementById('player-cc-btn');

  const isNative = mode === 'native';
  const isIframe = mode === 'iframe';
  const isCanvas = mode === 'canvas';

  // Ensure visual/interactive elements match the single active player cleanly
  document.getElementById('player-motion-canvas')?.classList.toggle('hidden', !isCanvas);
  document.getElementById('player-overlay-art')?.classList.toggle('hidden', isIframe);
  document.getElementById('seek-zone-left')?.classList.toggle('hidden', isIframe);
  document.getElementById('seek-zone-right')?.classList.toggle('hidden', isIframe);
  document.getElementById('player-center-status')?.classList.toggle('hidden', isIframe);
  document.querySelector('.player-telemetry')?.classList.toggle('hidden', isIframe);

  if (playPauseBtn) playPauseBtn.classList.toggle('hidden', isIframe);
  if (ccBtn) ccBtn.classList.toggle('hidden', isIframe);
  document.getElementById('player-quality-wrap')?.classList.toggle('hidden', isIframe);
  if (iframeNote) iframeNote.classList.toggle('hidden', !isIframe);

  if (isNative && session.directUrl && videoEl) {
    if (iframe) {
      iframe.src = '';
      iframe.classList.add('hidden');
    }
    session.appliedInitialSeek = false;
    videoEl.classList.remove('hidden');
    videoEl.pause();
    videoEl.src = session.directUrl;
    videoEl.load();
    setPlayerLoader(
      true,
      session.currentSec > 1
        ? `Resuming from ${formatClockTime(session.currentSec)}…`
        : 'Connecting direct synced stream…'
    );
    if (qualitySelect) qualitySelect.value = 'native';
    document.getElementById('player-quality-badge').textContent = 'Direct Sync (HD)';

    // Guard if Drive direct endpoint cannot buffer/decode within 10s
    session.fallbackTimer = setTimeout(() => {
      if (activePlayerSession === session && session.mode === 'native' && videoEl.readyState < 1) {
        activatePlayerMode('iframe', 'Direct container unsupported here — switched to Drive Adaptive Player.');
      }
    }, 10000);
  } else if (isIframe && iframe) {
    if (videoEl) {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
      videoEl.classList.add('hidden');
    }
    setPlayerLoader(false);
    iframe.classList.remove('hidden');
    iframe.src = session.driveId
      ? buildDrivePreviewUrl(session.driveId, session.currentSec)
      : (session.embedUrl || '');
    if (qualitySelect) qualitySelect.value = 'drive-adaptive';
    document.getElementById('player-quality-badge').textContent = 'Drive Adaptive';
  }

  if (reasonToast) showToast(reasonToast, 'info');
  syncPlayerUI();
}

function startCloudPlayer(session) {
  stopPlayerLoop();
  activePlayerSession = session;

  document.getElementById('player-title').textContent = session.title;
  document.getElementById('player-subtitle').textContent = session.episodeLabel;
  document.getElementById('player-visual').style.backgroundImage = session.poster;
  document.getElementById('player-total-time').textContent = formatClockTime(session.durationSec);
  document.getElementById('player-scrubber').max = String(session.durationSec);
  document.getElementById('player-subtitles-bar').classList.add('hidden');
  document.getElementById('player-cc-btn').textContent = 'CC Off';

  const driveLink = document.getElementById('player-drive-link');
  if (driveLink) {
    driveLink.classList.toggle('hidden', !session.viewUrl);
    if (session.viewUrl) driveLink.href = session.viewUrl;
  }

  syncSeekSettingsUI();
  openModal('player-modal');
  activatePlayerMode(session.mode);
  persistPlayerProgress();

  if (session.mode === 'canvas') {
    startPlayerMotionCanvas();
    playerInterval = setInterval(() => {
      if (!activePlayerSession || !activePlayerSession.isPlaying) return;
      activePlayerSession.currentSec = Math.min(
        activePlayerSession.durationSec,
        activePlayerSession.currentSec + 1
      );
      syncPlayerUI();
      if (activePlayerSession.currentSec % 5 === 0) {
        persistPlayerProgress();
      }
      if (activePlayerSession.currentSec >= activePlayerSession.durationSec) {
        activePlayerSession.isPlaying = false;
        syncPlayerUI();
        persistPlayerProgress();
      }
    }, 1000);
  }
}

function parseClockTime(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return NaN;
  if (/^\d+$/.test(txt)) return Number(txt);
  const parts = txt.split(':').map(p => Number(p.trim()));
  if (parts.some(n => !Number.isFinite(n) || n < 0)) return NaN;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return NaN;
}

function buildDriveViewUrl(driveId, startSeconds = 0) {
  if (!driveId) return '';
  const sec = Math.max(0, Math.floor(startSeconds || 0));
  return sec > 1
    ? `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/view?t=${sec}`
    : `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/view`;
}

function syncPlayerUI() {
  if (!activePlayerSession) return;
  const { currentSec, durationSec, isPlaying, mode, driveId } = activePlayerSession;
  const clockStr = formatClockTime(currentSec);
  document.getElementById('player-current-time').textContent = clockStr;
  document.getElementById('player-scrubber').value = String(Math.round(currentSec));
  document.getElementById('player-remaining-pill').textContent = formatRemainingHuman(durationSec - currentSec);
  document.getElementById('player-play-pause').textContent = isPlaying ? '⏸ Pause' : '▶ Play';

  const bookmarkInput = document.getElementById('player-bookmark-input');
  if (bookmarkInput && document.activeElement !== bookmarkInput) {
    bookmarkInput.value = clockStr;
  }

  const driveLink = document.getElementById('player-drive-link');
  if (driveLink && driveId) {
    driveLink.href = buildDriveViewUrl(driveId, currentSec);
  }

  const bigPlay = document.getElementById('player-big-play');
  if (bigPlay) {
    bigPlay.textContent = isPlaying ? '❚❚' : '▶';
    bigPlay.classList.toggle('playing-hidden', mode === 'native' && isPlaying);
  }
}

function persistPlayerProgress() {
  const profile = getCurrentProfile();
  if (!profile || !activePlayerSession) return;
  const idx = profile.watchHistory.findIndex(h => h.titleId === activePlayerSession.titleId);
  const savedSec = Math.round(activePlayerSession.currentSec);
  activePlayerSession.lastPersistSec = savedSec;

  const record = {
    titleId: activePlayerSession.titleId,
    episodeId: activePlayerSession.episodeId,
    episodeLabel: activePlayerSession.episodeLabel,
    leftOffSeconds: savedSec,
    durationSeconds: activePlayerSession.durationSec,
    updatedAt: Date.now()
  };
  if (idx >= 0) {
    profile.watchHistory[idx] = record;
  } else {
    profile.watchHistory.unshift(record);
  }
  saveState();
}

function stopPlayerLoop() {
  if (playerInterval) {
    clearInterval(playerInterval);
    playerInterval = null;
  }
  if (nativeAudioCheckTimer) {
    clearTimeout(nativeAudioCheckTimer);
    nativeAudioCheckTimer = null;
  }
  if (activePlayerSession?.fallbackTimer) {
    clearTimeout(activePlayerSession.fallbackTimer);
    activePlayerSession.fallbackTimer = null;
  }
  if (playerCanvasRaf) {
    cancelAnimationFrame(playerCanvasRaf);
    playerCanvasRaf = null;
  }
  setPlayerLoader(false);

  const videoEl = document.getElementById('player-html-video');
  if (videoEl) {
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.load();
    videoEl.classList.add('hidden');
  }
  const iframe = document.getElementById('player-embed-iframe');
  if (iframe) {
    iframe.src = '';
    iframe.classList.add('hidden');
  }
}

function closeCloudPlayer() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  document.getElementById('player-modal')?.classList.remove('player-fullscreen');
  const fsBtnReset = document.getElementById('player-fullscreen-btn');
  if (fsBtnReset) fsBtnReset.textContent = '⛶ Fullscreen';
  if (activePlayerSession) {
    persistPlayerProgress();
    const leftAt = formatClockTime(activePlayerSession.currentSec);
    const leftRem = formatRemainingHuman(activePlayerSession.durationSec - activePlayerSession.currentSec);
    showToast(`Cloud progress saved: left off at ${leftAt} (${leftRem}).`, 'success');
  }
  stopPlayerLoop();
  activePlayerSession = null;
  closeModal('player-modal');
  renderMainApp();
}

// =========================================================
// SUBSCRIPTION & FIRST-TIME USER OFFER (1 MONTH FREE -> AUTOPAY)
// =========================================================
function openSubscriptionModal(lockedTitleName = null) {
  const user = getCurrentUser();
  const profile = getCurrentProfile();
  if (!user || !profile) return;

  if (profile.isChild && profile.blockPaidUpgrades) {
    showToast('Subscriptions and autopay changes are disabled on Child Accounts.', 'warn');
    return;
  }

  const body = document.getElementById('subscription-modal-body');
  const sub = user.subscription;
  const nextChargeDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });

  if (hasPremiumAccess(user)) {
    const activeRupees = formatRupees(sub.planPrice);
    body.innerHTML = `
      <div class="modal-header-block">
        <span class="section-eyebrow">Nexora+ Cloud Billing</span>
        <h3>${sub.tier === 'trial' ? '1-Month Free Trial Active' : 'Nexora+ Membership Active'}</h3>
        <p>Plan: <strong>${escapeHtml(sub.planName)}</strong> (${activeRupees}/month)</p>
      </div>

      <div class="autopay-box">
        <div class="autopay-summary-row">
          <span>Billing Status</span>
          <strong>${sub.tier === 'trial' ? '30-Day Free Trial (₹0 paid)' : 'Active Nexora+ Plan'}</strong>
        </div>
        <div class="autopay-summary-row">
          <span>Autopay Mandate</span>
          <strong style="color:${sub.autopayEnabled ? '#6ee7b7' : '#fda4af'};">
            ${sub.autopayEnabled ? 'Enabled (Auto-renews)' : 'Cancelled'}
          </strong>
        </div>
        <div class="autopay-summary-row">
          <span>Payment Method</span>
          <strong>${escapeHtml(sub.paymentMethod)}</strong>
        </div>
      </div>

      <div class="modal-footer-actions" style="justify-content:space-between;">
        ${sub.autopayEnabled
          ? `<button type="button" id="cancel-autopay-btn" class="btn btn-danger">Cancel Autopay</button>`
          : `<button type="button" id="resume-autopay-btn" class="btn btn-primary">Re-enable Autopay</button>`
        }
        <button type="button" id="downgrade-free-btn" class="btn btn-ghost">Switch to Free Tier</button>
      </div>
    `;

    const cancelBtn = document.getElementById('cancel-autopay-btn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        sub.autopayEnabled = false;
        saveState();
        showToast('Autopay cancelled. You will not be charged next cycle.', 'info');
        openSubscriptionModal();
        renderMainApp();
      });
    }

    const resumeBtn = document.getElementById('resume-autopay-btn');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => {
        sub.autopayEnabled = true;
        saveState();
        showToast('Autopay re-enabled.', 'success');
        openSubscriptionModal();
        renderMainApp();
      });
    }

    document.getElementById('downgrade-free-btn').addEventListener('click', () => {
      sub.tier = 'free';
      sub.planName = 'Free Tier';
      sub.planPrice = 0;
      sub.autopayEnabled = false;
      saveState();
      closeModal('subscription-modal');
      showToast('Switched back to Free Tier.', 'info');
      renderMainApp();
    });

    openModal('subscription-modal');
    return;
  }

  let selectedPlan = { name: 'Nexora+ Cloud HD', price: 199 };
  const isFirstTime = sub.trialEligible;

  body.innerHTML = `
    <div class="modal-header-block">
      <span class="section-eyebrow">${isFirstTime ? 'First-Time User Offer' : 'Upgrade to Nexora+'}</span>
      <h3>${lockedTitleName ? `Unlock "${escapeHtml(lockedTitleName)}" & All Nexora+ Originals` : '1 Month FREE Trial, Then Seamless Autopay'}</h3>
      <p>${isFirstTime
        ? 'Enjoy 30 days completely free. Autopay begins automatically on Day 31 unless cancelled.'
        : 'Choose a Nexora+ Cloud plan to stream all Nexora+ Series & Movies.'}</p>
    </div>

    <div class="plan-cards-grid">
      <div class="plan-card selected" data-plan-name="Nexora+ Cloud HD" data-plan-price="199">
        <span class="badge badge-free">Popular</span>
        <h4 style="margin-top:8px;">Nexora+ Cloud HD</h4>
        <div class="plan-price">₹199 <span style="font-size:0.8rem;color:var(--text-secondary);">/mo</span></div>
        <ul class="plan-features">
          <li>All Nexora+ Series &amp; Movies</li>
          <li>1080p Full HD Cloud Stream</li>
          <li>Up to 3 Profiles</li>
        </ul>
      </div>
      <div class="plan-card" data-plan-name="Nexora+ 4K AI Ultra" data-plan-price="399">
        <span class="badge badge-paid">4K HDR</span>
        <h4 style="margin-top:8px;">Nexora+ 4K AI Ultra</h4>
        <div class="plan-price">₹399 <span style="font-size:0.8rem;color:var(--text-secondary);">/mo</span></div>
        <ul class="plan-features">
          <li>4K HDR + AI Upscaling</li>
          <li>Dolby Spatial Cloud Audio</li>
          <li>Up to 5 Profiles + Kids Guard</li>
        </ul>
      </div>
    </div>

    <div class="field-group">
      <label for="sub-payment-method">Autopay Mandate Method</label>
      <select id="sub-payment-method">
        <option value="UPI Autopay (@nexora)">UPI Autopay Mandate</option>
        <option value="RuPay / Visa •••• 4242">Credit / Debit Card (•••• 4242)</option>
        <option value="Nexora Cloud Wallet">Nexora Cloud Wallet</option>
      </select>
    </div>

    <div class="autopay-box">
      <div class="autopay-summary-row">
        <span>Due Today</span>
        <strong style="color:#6ee7b7;">${isFirstTime ? '₹0 (30-Day Free Trial)' : `₹${selectedPlan.price}`}</strong>
      </div>
      <div class="autopay-summary-row">
        <span>Autopay Schedule</span>
        <strong id="sub-autopay-schedule">${isFirstTime ? `₹${selectedPlan.price}/mo starting ${nextChargeDate}` : `₹${selectedPlan.price}/mo recurring`}</strong>
      </div>
      <label class="checkbox-label" style="margin-top:10px;font-size:0.8rem;">
        <input type="checkbox" id="sub-autopay-consent" checked />
        <span>I authorize automatic recurring autopay after my ${isFirstTime ? '1-month free trial' : 'billing cycle'} (cancel anytime).</span>
      </label>
    </div>

    <div id="sub-error" class="form-error" style="margin-top:8px;"></div>

    <div class="modal-footer-actions">
      <button type="button" class="btn btn-subtle" data-close-modal="subscription-modal">Not Now</button>
      <button type="button" id="activate-sub-btn" class="btn btn-primary">
        ${isFirstTime ? 'Start 1-Month Free Trial' : 'Continue to Payment'}
      </button>
    </div>
  `;

  body.querySelectorAll('.plan-card').forEach(card => {
    card.addEventListener('click', () => {
      body.querySelectorAll('.plan-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedPlan = {
        name: card.dataset.planName,
        price: parseInt(card.dataset.planPrice, 10)
      };
      document.getElementById('sub-autopay-schedule').textContent = isFirstTime
        ? `₹${selectedPlan.price}/mo starting ${nextChargeDate}`
        : `₹${selectedPlan.price}/mo recurring`;
      if (!isFirstTime) {
        body.querySelector('.autopay-summary-row strong').textContent = `₹${selectedPlan.price}`;
      }
    });
  });

  body.querySelector('[data-close-modal="subscription-modal"]').addEventListener('click', () => closeModal('subscription-modal'));

  document.getElementById('activate-sub-btn').addEventListener('click', () => {
    const consent = document.getElementById('sub-autopay-consent').checked;
    if (!consent) {
      document.getElementById('sub-error').textContent = 'Please authorize autopay terms to continue.';
      return;
    }

    const chosenMethod = document.getElementById('sub-payment-method').value;

    // Trial already used -> show random payment checkout page without activating Nexora+
    if (!isFirstTime) {
      const orderId = `NXR-PAY-${Math.floor(100000 + Math.random() * 900000)}`;
      body.innerHTML = `
        <div class="modal-header-block">
          <span class="section-eyebrow">Payment Checkout</span>
          <h3>Complete Your Nexora+ Payment</h3>
          <p>Your 1-month free trial has already been used. Review the checkout details below.</p>
        </div>

        <div class="payment-gateway-card">
          <div class="payment-gateway-top">
            <div>
              <div class="payment-merchant">NEXORA STREAMING INDIA</div>
              <div class="payment-order-id">Order ID: ${orderId}</div>
            </div>
            <strong style="font-size:1.2rem;color:#fbcfe8;">₹${selectedPlan.price}/mo</strong>
          </div>

          <div class="autopay-summary-row">
            <span>Selected Plan</span>
            <strong>${escapeHtml(selectedPlan.name)}</strong>
          </div>
          <div class="autopay-summary-row">
            <span>Payment Method</span>
            <strong>${escapeHtml(chosenMethod)}</strong>
          </div>

          <div class="payment-qr-row">
            <div class="payment-qr-box" aria-hidden="true"></div>
            <div>
              <div style="font-weight:700;font-size:0.9rem;">Scan UPI QR or Authorize Mandate</div>
              <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px;">
                Payable now: <strong>₹${selectedPlan.price}.00</strong> · Auto-renews monthly
              </div>
            </div>
          </div>

          <div class="payment-notice">
            External payment gateway preview only — subscription remains on <strong>Free Tier</strong> until paid checkout completes.
          </div>
        </div>

        <div class="modal-footer-actions">
          <button type="button" id="exit-payment-screen-btn" class="btn btn-primary">Exit Payment Screen</button>
        </div>
      `;

      document.getElementById('exit-payment-screen-btn').addEventListener('click', () => {
        closeModal('subscription-modal');
        showToast('Exited payment screen. You remain on the Free Tier.', 'info');
      });
      return;
    }

    user.subscription.tier = 'trial';
    user.subscription.planName = selectedPlan.name;
    user.subscription.planPrice = selectedPlan.price;
    user.subscription.trialEligible = false;
    user.subscription.trialEndsAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
    user.subscription.autopayEnabled = true;
    user.subscription.paymentMethod = chosenMethod;

    saveState();
    closeModal('subscription-modal');
    showToast(
      `1-Month Free Trial activated on ${selectedPlan.name}! Autopay starts Day 31.`,
      'success'
    );
    renderMainApp();
  });

  openModal('subscription-modal');
}

// =========================================================
// PROFILES, CHILD ACCOUNT & PARENTAL CONTROLS MODAL
// =========================================================
function openParentalManager(mode = 'manage') {
  const user = getCurrentUser();
  const profile = getCurrentProfile();
  if (!user) return;

  // Require PIN if currently inside a Child Account
  if (profile && profile.isChild) {
    requestParentalPin(
      'Parental Control Access',
      `Enter your 4-digit Parental PIN to edit profiles or parental controls. (Demo PIN: ${user.parentalPin})`,
      () => renderParentalModalBody(mode)
    );
    return;
  }

  renderParentalModalBody(mode);
}

function renderParentalModalBody(mode = 'manage') {
  const user = getCurrentUser();
  const body = document.getElementById('parental-modal-body');

  const avatars = [
    'linear-gradient(135deg, #9f1239, #7e22ce)',
    'linear-gradient(135deg, #6b21a8, #be185d)',
    'linear-gradient(135deg, #9333ea, #ec4899)',
    'linear-gradient(135deg, #881337, #a855f7)'
  ];

  body.innerHTML = `
    <div class="modal-header-block">
      <span class="section-eyebrow">Multi-Profile &amp; Child Safety</span>
      <h3>Profiles &amp; Parental Controls</h3>
      <p>Create adult or child accounts, lock mature ratings, and configure your 4-digit Parental PIN.</p>
    </div>

    <div style="margin-bottom:18px;">
      <h4 style="margin-bottom:10px;font-size:0.95rem;">Active Profiles (${user.profiles.length}/5)</h4>
      ${user.profiles.map(p => `
        <div class="profile-manage-row">
          <div style="display:flex;align-items:center;gap:12px;">
            <span class="avatar-chip" style="background:${p.avatarColor};width:36px;height:36px;">${escapeHtml(p.name.charAt(0).toUpperCase())}</span>
            <div>
              <div style="font-weight:700;font-size:0.95rem;">
                ${escapeHtml(p.name)}
                <span class="profile-role-badge ${p.isChild ? 'role-kids' : 'role-adult'}" style="margin-left:6px;">
                  ${p.isChild ? 'Child Account' : 'Adult'}
                </span>
              </div>
              <div style="font-size:0.78rem;color:var(--text-secondary);">
                Max Rating: ${escapeHtml(p.maxRatingCode)}
                ${p.isChild ? ` • Screen Time: ${p.screenTimeLimitMin}m/day • Purchases ${p.blockPaidUpgrades ? 'Locked' : 'Allowed'}` : ''}
              </div>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-outline btn-xs toggle-child-btn" data-pid="${p.id}">
              ${p.isChild ? 'Set Adult' : 'Make Child'}
            </button>
            ${user.profiles.length > 1
              ? `<button type="button" class="btn btn-danger btn-xs delete-prof-btn" data-pid="${p.id}">Remove</button>`
              : ''}
          </div>
        </div>
      `).join('')}
    </div>

    <form id="add-profile-form" class="autopay-box" style="margin-bottom:16px;">
      <h4 style="margin-bottom:10px;font-size:0.95rem;">+ Add New Profile</h4>
      <div class="field-row-2">
        <div class="field-group">
          <label for="new-prof-name">Profile Name</label>
          <input type="text" id="new-prof-name" placeholder="e.g., Maya (Kids)" required />
        </div>
        <div class="field-group">
          <label for="new-prof-rating">Max Maturity Rating</label>
          <select id="new-prof-rating">
            ${MATURITY_LEVELS.map(m => `<option value="${m.code}" ${mode === 'add-child' && m.code === 'UA 7+' ? 'selected' : ''}>${m.label}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field-row-2" style="align-items:center;">
        <label class="checkbox-label">
          <input type="checkbox" id="new-prof-is-child" ${mode === 'add-child' ? 'checked' : ''} />
          <span>Child Account (Parental Control + PIN exit)</span>
        </label>
        <div class="field-group" style="margin-bottom:0;">
          <label for="new-prof-screentime">Kids Daily Limit (mins)</label>
          <input type="number" id="new-prof-screentime" value="90" min="15" max="360" />
        </div>
      </div>
      <button type="submit" class="btn btn-primary btn-sm" style="margin-top:12px;">Create Profile</button>
    </form>

    <div class="autopay-box" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
      <div>
        <div style="font-weight:700;font-size:0.9rem;">Parental Control PIN</div>
        <div style="font-size:0.78rem;color:var(--text-secondary);">Current 4-digit PIN: <strong>${escapeHtml(user.parentalPin)}</strong></div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <input type="text" id="update-pin-input" maxlength="4" placeholder="New PIN" style="width:92px;padding:7px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:#0a070e;color:var(--text-primary);text-align:center;" />
        <button type="button" id="save-new-pin-btn" class="btn btn-outline btn-sm">Update PIN</button>
      </div>
    </div>
  `;

  // Toggle Child/Adult status
  body.querySelectorAll('.toggle-child-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = user.profiles.find(x => x.id === btn.dataset.pid);
      if (!p) return;
      p.isChild = !p.isChild;
      if (p.isChild) {
        p.maxAge = 7;
        p.maxRatingCode = 'UA 7+';
        p.screenTimeLimitMin = p.screenTimeLimitMin || 90;
        p.blockPaidUpgrades = true;
      } else {
        p.maxAge = 18;
        p.maxRatingCode = 'A 18+';
        p.screenTimeLimitMin = 0;
        p.blockPaidUpgrades = false;
      }
      saveState();
      renderParentalModalBody();
      if (getCurrentProfile()) renderMainApp();
      else renderProfilesHub();
    });
  });

  // Delete profile
  body.querySelectorAll('.delete-prof-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.pid;
      user.profiles = user.profiles.filter(x => x.id !== pid);
      if (appState.session.activeProfileId === pid) {
        appState.session.activeProfileId = user.profiles[0]?.id || null;
      }
      saveState();
      renderParentalModalBody();
      if (getCurrentProfile()) renderMainApp();
      else renderProfilesHub();
    });
  });

  // Auto-adjust rating when Child checkbox toggled
  const childCheckbox = document.getElementById('new-prof-is-child');
  const ratingSelect = document.getElementById('new-prof-rating');
  childCheckbox.addEventListener('change', () => {
    if (childCheckbox.checked) ratingSelect.value = 'UA 7+';
  });

  // Add new profile
  document.getElementById('add-profile-form').addEventListener('submit', e => {
    e.preventDefault();
    if (user.profiles.length >= 5) {
      showToast('Maximum of 5 profiles allowed per account.', 'warn');
      return;
    }
    const name = document.getElementById('new-prof-name').value.trim();
    if (!name) return;
    const isChild = childCheckbox.checked;
    const chosenCode = ratingSelect.value;
    const ratingObj = MATURITY_LEVELS.find(m => m.code === chosenCode) || MATURITY_LEVELS[1];
    const maxAge = isChild ? Math.min(ratingObj.minAge, 13) : ratingObj.minAge;
    const effectiveCode = isChild && ratingObj.minAge > 13 ? 'UA 13+' : ratingObj.code;

    user.profiles.push({
      id: `prof-${Date.now()}`,
      name,
      avatarColor: avatars[user.profiles.length % avatars.length],
      isChild,
      maxAge,
      maxRatingCode: effectiveCode,
      screenTimeLimitMin: isChild ? parseInt(document.getElementById('new-prof-screentime').value || '90', 10) : 0,
      blockPaidUpgrades: isChild,
      preferredGenres: isChild ? ['Animation', 'Family', 'Comedy'] : ['Sci-Fi', 'Drama'],
      watchHistory: []
    });

    saveState();
    showToast(`Profile "${name}" created!`, 'success');
    renderParentalModalBody();
    if (getCurrentProfile()) renderMainApp();
    else renderProfilesHub();
  });

  // Update PIN
  document.getElementById('save-new-pin-btn').addEventListener('click', () => {
    const val = document.getElementById('update-pin-input').value.trim();
    if (!/^\d{4}$/.test(val)) {
      showToast('Parental PIN must be exactly 4 digits.', 'error');
      return;
    }
    user.parentalPin = val;
    saveState();
    showToast(`Parental PIN updated to ${val}.`, 'success');
    renderParentalModalBody();
  });

  openModal('parental-modal');
}

// =========================================================
// AI PREFERENCE TUNER MODAL
// =========================================================
function openPrefsModal() {
  const profile = getCurrentProfile();
  if (!profile) return;
  const grid = document.getElementById('prefs-genre-grid');
  grid.innerHTML = '';

  ALL_GENRES.forEach(genre => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `genre-pill${profile.preferredGenres.includes(genre) ? ' selected' : ''}`;
    btn.dataset.genre = genre;
    btn.textContent = genre;
    btn.addEventListener('click', () => btn.classList.toggle('selected'));
    grid.appendChild(btn);
  });

  openModal('prefs-modal');
}

// =========================================================
// MODAL HELPERS & GLOBAL EVENT WIRING
// =========================================================
function openModal(id) {
  document.getElementById(id)?.classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id)?.classList.add('hidden');
}

function initGlobalListeners() {
  // Close buttons on modals
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  // Backdrop click closes non-player modals
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target !== backdrop) return;
      if (backdrop.id === 'player-modal') closeCloudPlayer();
      else backdrop.classList.add('hidden');
    });
  });

  // Profiles Hub buttons
  document.getElementById('profiles-signout-btn').addEventListener('click', logoutUser);
  document.getElementById('open-add-profile-btn').addEventListener('click', () => openParentalManager('add'));
  document.getElementById('open-parental-settings-from-hub').addEventListener('click', () => openParentalManager('manage'));

  // Navbar filter links
  document.querySelectorAll('.nav-link').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      uiFilters.nav = btn.dataset.navFilter;
      renderMainApp();
    });
  });

  document.getElementById('nav-home-logo').addEventListener('click', e => {
    e.preventDefault();
    resetHomepageFilters();
    renderMainApp();
  });

  // Search bar
  document.getElementById('global-search').addEventListener('input', e => {
    uiFilters.search = e.target.value;
    renderMainApp();
  });

  document.getElementById('clear-filter-btn').addEventListener('click', () => {
    resetHomepageFilters();
    renderMainApp();
  });

  // Access filter pill groups (Trending / Series / Movies)
  const bindPillFilter = (containerId, filterKey) => {
    const wrap = document.getElementById(containerId);
    wrap.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        wrap.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        uiFilters[filterKey] = btn.dataset.access;
        renderMainApp();
      });
    });
  };
  bindPillFilter('trending-access-filter', 'trendingAccess');
  bindPillFilter('series-access-filter', 'seriesAccess');
  bindPillFilter('movies-access-filter', 'moviesAccess');
  bindPillFilter('kids-access-filter', 'kidsAccess');

  // Offer & Subscription CTAs
  document.getElementById('nav-offer-btn').addEventListener('click', () => openSubscriptionModal());
  document.getElementById('claim-offer-cta').addEventListener('click', () => openSubscriptionModal());

  // Profile Dropdown toggle
  const profileBtn = document.getElementById('active-profile-btn');
  const dropdown = document.getElementById('profile-dropdown');
  profileBtn.addEventListener('click', e => {
    e.stopPropagation();
    const isHidden = dropdown.classList.toggle('hidden');
    profileBtn.setAttribute('aria-expanded', String(!isHidden));
  });
  document.addEventListener('click', () => dropdown.classList.add('hidden'));

  // Dropdown actions
  document.getElementById('dd-switch-hub').addEventListener('click', () => {
    const profile = getCurrentProfile();
    const user = getCurrentUser();
    if (profile?.isChild) {
      requestParentalPin(
        'Exit Kids Mode',
        `Enter your 4-digit Parental PIN to access all profiles. (Demo PIN: ${user.parentalPin})`,
        () => {
          appState.session.activeProfileId = null;
          saveState();
          renderView();
        }
      );
      return;
    }
    appState.session.activeProfileId = null;
    saveState();
    renderView();
  });

  document.getElementById('kids-exit-btn').addEventListener('click', () => {
    const user = getCurrentUser();
    requestParentalPin(
      'Exit Kids Mode',
      `Enter your 4-digit Parental PIN to switch profiles. (Demo PIN: ${user.parentalPin})`,
      () => {
        appState.session.activeProfileId = null;
        saveState();
        renderView();
      }
    );
  });

  document.getElementById('dd-ai-prefs').addEventListener('click', openPrefsModal);
  document.getElementById('tune-prefs-btn').addEventListener('click', openPrefsModal);
  document.getElementById('dd-playback-settings').addEventListener('click', () => {
    syncSeekSettingsUI();
    openModal('settings-modal');
  });
  document.getElementById('dd-parental-btn').addEventListener('click', () => openParentalManager('manage'));
  document.getElementById('dd-subscription-btn').addEventListener('click', () => openSubscriptionModal());
  document.getElementById('dd-logout-btn').addEventListener('click', logoutUser);

  // Save AI Preferences
  document.getElementById('save-prefs-btn').addEventListener('click', () => {
    const profile = getCurrentProfile();
    if (!profile) return;
    const selected = Array.from(document.querySelectorAll('#prefs-genre-grid .genre-pill.selected'))
      .map(el => el.dataset.genre);
    if (selected.length === 0) {
      showToast('Pick at least one genre for AI recommendations.', 'warn');
      return;
    }
    profile.preferredGenres = selected;
    saveState();
    closeModal('prefs-modal');
    showToast('AI Preferences updated! Recommendations refreshed.', 'success');
    renderMainApp();
  });

  // Parental PIN Form
  document.getElementById('pin-form').addEventListener('submit', e => {
    e.preventDefault();
    const user = getCurrentUser();
    const entered = document.getElementById('pin-input').value.trim();
    if (!user || entered !== user.parentalPin) {
      document.getElementById('pin-error').textContent = `Incorrect PIN. (Demo PIN: ${user?.parentalPin || '1234'})`;
      return;
    }
    closeModal('pin-modal');
    if (typeof pendingPinCallback === 'function') {
      const cb = pendingPinCallback;
      pendingPinCallback = null;
      cb();
    }
  });

  // Cloud Player Controls
  document.getElementById('close-player-btn').addEventListener('click', closeCloudPlayer);

  const videoEl = document.getElementById('player-html-video');
  if (videoEl) {
    videoEl.addEventListener('loadedmetadata', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      if (activePlayerSession.fallbackTimer) {
        clearTimeout(activePlayerSession.fallbackTimer);
        activePlayerSession.fallbackTimer = null;
      }

      if (!videoEl.videoWidth || !isFinite(videoEl.duration)) {
        activatePlayerMode('iframe', 'Video codec requires Drive Adaptive Player — switched cleanly.');
        return;
      }

      activePlayerSession.durationSec = Math.floor(videoEl.duration);
      document.getElementById('player-total-time').textContent = formatClockTime(activePlayerSession.durationSec);
      document.getElementById('player-scrubber').max = String(activePlayerSession.durationSec);

      const startSec = Math.min(activePlayerSession.currentSec, Math.max(0, activePlayerSession.durationSec - 2));
      if (startSec > 0.5 && !activePlayerSession.appliedInitialSeek) {
        activePlayerSession.appliedInitialSeek = true;
        videoEl.currentTime = startSec;
      } else {
        setPlayerLoader(false);
      }

      videoEl.play().catch(() => {
        activePlayerSession.isPlaying = false;
        setPlayerLoader(false);
        syncPlayerUI();
      });

      // Verify audio track decodes (catches silent DDP5.1/AC3 .mkv in Chromium)
      if (nativeAudioCheckTimer) clearTimeout(nativeAudioCheckTimer);
      nativeAudioCheckTimer = setTimeout(() => {
        if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
        if (
          typeof videoEl.webkitAudioDecodedByteCount === 'number' &&
          videoEl.webkitAudioDecodedByteCount === 0 &&
          !videoEl.paused &&
          !videoEl.muted &&
          videoEl.currentTime > 1
        ) {
          activatePlayerMode('iframe', 'Audio codec requires Drive Adaptive transcoding — switched cleanly.');
        }
      }, 3000);
    });

    videoEl.addEventListener('canplay', () => {
      if (activePlayerSession?.mode === 'native') setPlayerLoader(false);
    });

    videoEl.addEventListener('playing', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      activePlayerSession.isPlaying = true;
      setPlayerLoader(false);
      syncPlayerUI();
    });

    videoEl.addEventListener('pause', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      activePlayerSession.isPlaying = false;
      activePlayerSession.currentSec = Math.floor(videoEl.currentTime || 0);
      syncPlayerUI();
      persistPlayerProgress();
    });

    videoEl.addEventListener('seeking', () => {
      if (activePlayerSession?.mode === 'native') setPlayerLoader(true, 'Seeking…');
    });

    videoEl.addEventListener('seeked', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      setPlayerLoader(false);
      activePlayerSession.currentSec = Math.floor(videoEl.currentTime || 0);
      syncPlayerUI();
      persistPlayerProgress();
    });

    videoEl.addEventListener('timeupdate', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      const cur = Math.floor(videoEl.currentTime || 0);
      activePlayerSession.currentSec = cur;
      syncPlayerUI();
      if (Math.abs(cur - (activePlayerSession.lastPersistSec || 0)) >= 2) {
        persistPlayerProgress();
      }
    });

    videoEl.addEventListener('ended', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      activePlayerSession.isPlaying = false;
      activePlayerSession.currentSec = activePlayerSession.durationSec;
      syncPlayerUI();
      persistPlayerProgress();
      showToast(`Finished watching ${activePlayerSession.title}!`, 'success');
    });

    videoEl.addEventListener('error', () => {
      if (!activePlayerSession || activePlayerSession.mode !== 'native') return;
      activatePlayerMode('iframe', 'Switched to Google Drive Adaptive Player for this file format.');
    });
  }

  const togglePlay = () => {
    if (!activePlayerSession) return;
    if (activePlayerSession.mode === 'native' && videoEl) {
      if (videoEl.paused) {
        videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
      return;
    }
    activePlayerSession.isPlaying = !activePlayerSession.isPlaying;
    syncPlayerUI();
    persistPlayerProgress();
  };
  document.getElementById('player-play-pause').addEventListener('click', togglePlay);
  document.getElementById('player-big-play').addEventListener('click', togglePlay);

  document.getElementById('player-rewind').addEventListener('click', () => triggerSeek('left'));
  document.getElementById('player-forward').addEventListener('click', () => triggerSeek('right'));

  // Double-tap / double-click screen to seek on left/right zones; single tap toggles Play/Pause
  const bindSeekZone = (elementId, direction) => {
    const zone = document.getElementById(elementId);
    let lastTapTime = 0;
    let singleTapTimer = null;

    zone.addEventListener('click', e => {
      if (e.pointerType === 'touch') return;
      if (singleTapTimer) {
        clearTimeout(singleTapTimer);
        singleTapTimer = null;
        return;
      }
      singleTapTimer = setTimeout(() => {
        singleTapTimer = null;
        if (activePlayerSession?.mode === 'native') togglePlay();
      }, 240);
    });

    zone.addEventListener('dblclick', e => {
      e.preventDefault();
      if (singleTapTimer) {
        clearTimeout(singleTapTimer);
        singleTapTimer = null;
      }
      if (!getPlaybackSettings().doubleTapSeek) return;
      triggerSeek(direction);
    });

    zone.addEventListener('touchend', e => {
      const now = Date.now();
      if (now - lastTapTime < 320) {
        e.preventDefault();
        lastTapTime = 0;
        if (singleTapTimer) {
          clearTimeout(singleTapTimer);
          singleTapTimer = null;
        }
        if (getPlaybackSettings().doubleTapSeek) triggerSeek(direction);
      } else {
        lastTapTime = now;
        if (singleTapTimer) clearTimeout(singleTapTimer);
        singleTapTimer = setTimeout(() => {
          singleTapTimer = null;
          if (activePlayerSession?.mode === 'native') togglePlay();
        }, 330);
      }
    });
  };
  bindSeekZone('seek-zone-left', 'left');
  bindSeekZone('seek-zone-right', 'right');

  // Main Playback Settings Modal Controls ONLY (removed from player!)
  document.querySelectorAll('#modal-seek-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.seekSec);
      const settings = getPlaybackSettings();
      settings.seekSeconds = sec;
      saveState();
      syncSeekSettingsUI();
      showToast(`Seek duration set to ${sec} seconds.`, 'info');
    });
  });

  const modalDoubleTapToggle = document.getElementById('modal-doubletap-toggle');
  if (modalDoubleTapToggle) {
    modalDoubleTapToggle.addEventListener('change', () => {
      const settings = getPlaybackSettings();
      settings.doubleTapSeek = modalDoubleTapToggle.checked;
      saveState();
      syncSeekSettingsUI();
    });
  }

  document.getElementById('player-scrubber').addEventListener('change', e => {
    seekPlayerTo(Number(e.target.value));
  });
  document.getElementById('player-scrubber').addEventListener('input', e => {
    if (!activePlayerSession) return;
    const val = Number(e.target.value);
    document.getElementById('player-current-time').textContent = formatClockTime(val);
    document.getElementById('player-remaining-pill').textContent = formatRemainingHuman(activePlayerSession.durationSec - val);
  });

  const applyBookmarkTimestamp = () => {
    if (!activePlayerSession) return;
    const input = document.getElementById('player-bookmark-input');
    const sec = parseClockTime(input?.value);
    if (!Number.isFinite(sec)) {
      showToast('Enter time as MM:SS or H:MM:SS (e.g. 12:30).', 'warn');
      return;
    }
    seekPlayerTo(sec);
    showToast(`Saved & jumped to ${formatClockTime(activePlayerSession.currentSec)}.`, 'success');
  };
  document.getElementById('player-bookmark-save')?.addEventListener('click', applyBookmarkTimestamp);
  document.getElementById('player-bookmark-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyBookmarkTimestamp();
    }
  });

  document.getElementById('player-quality-select').addEventListener('change', e => {
    const val = e.target.value;
    if (!activePlayerSession) return;
    if (val === 'drive-adaptive') {
      activatePlayerMode('iframe', 'Switched to Drive Adaptive Player (use ⚙ in video for 360p/720p/1080p).');
    } else if (activePlayerSession.directUrl) {
      activatePlayerMode('native', 'Connecting Direct Sync player…');
    }
  });

  document.addEventListener('keydown', e => {
    if (!activePlayerSession) return;
    if (e.target && e.target.closest('input, select, textarea')) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      triggerSeek('left');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      triggerSeek('right');
    }
  });

  document.getElementById('player-cc-btn').addEventListener('click', e => {
    if (!activePlayerSession) return;
    activePlayerSession.subtitlesOn = !activePlayerSession.subtitlesOn;
    e.target.textContent = activePlayerSession.subtitlesOn ? 'CC On' : 'CC Off';
    document.getElementById('player-subtitles-bar').classList.toggle('hidden', !activePlayerSession.subtitlesOn);
  });

  const fsBtn = document.getElementById('player-fullscreen-btn');
  const playerModal = document.getElementById('player-modal');
  if (fsBtn && playerModal) {
    const setFullscreenState = active => {
      playerModal.classList.toggle('player-fullscreen', active);
      fsBtn.textContent = active ? '✕ Exit Fullscreen' : '⛶ Fullscreen';
    };

    fsBtn.addEventListener('click', () => {
      const currentlyFs = playerModal.classList.contains('player-fullscreen') || Boolean(document.fullscreenElement);
      if (currentlyFs) {
        setFullscreenState(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      } else {
        setFullscreenState(true);
        if (document.fullscreenEnabled && playerModal.requestFullscreen) {
          playerModal.requestFullscreen().catch(() => {});
        }
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && playerModal.classList.contains('player-fullscreen')) {
        setFullscreenState(false);
      }
    });

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && playerModal.classList.contains('player-fullscreen')) {
        // Keep viewport fullscreen only if user clicked button directly in a webview without native FS;
        // if exiting native FS via browser Esc, sync off cleanly:
        if (!document.fullscreenEnabled) return;
      }
    });
  }
}

function logoutUser() {
  stopHeroAnimations();
  stopPlayerLoop();
  appState.session.loggedInUserId = null;
  appState.session.activeProfileId = null;
  saveState();
  showToast('Logged out of Nexora.', 'info');
  renderView();
}

// =========================================================
// WEBPAGE ENTRY INTRO OVERLAY (OPENS WITH SOUND, NO SKIP / NO MUTE CONTROLS)
// =========================================================
function initPageIntro() {
  const overlay = document.getElementById('intro-overlay');
  const video = document.getElementById('intro-video-el');
  if (!overlay || !video) return;

  let dismissed = false;
  const finishIntro = () => {
    if (dismissed) return;
    dismissed = true;
    try {
      video.pause();
    } catch {}
    overlay.classList.add('fade-out');
    setTimeout(() => {
      overlay.classList.add('hidden');
    }, 450);
  };

  video.addEventListener('ended', finishIntro);
  video.addEventListener('error', finishIntro);

  const attemptDirectUnmutedPlay = () => {
    if (dismissed) return;
    video.muted = false;
    video.volume = 1;
    video.play().catch(() => {
      // Browser autoplay policy blocked unmuted playback before first interaction on this tab:
      // play directly without blocking behind a prompt and unlock audio immediately on interaction.
      if (dismissed) return;
      video.muted = true;
      video.play().catch(() => finishIntro());

      const unlockSound = () => {
        if (dismissed) return;
        video.muted = false;
        video.volume = 1;
        video.play().catch(() => {});
      };
      window.addEventListener('pointerdown', unlockSound, { once: true });
      window.addEventListener('keydown', unlockSound, { once: true });
    });
  };

  if (video.readyState >= 2) {
    attemptDirectUnmutedPlay();
  } else {
    video.addEventListener('loadeddata', attemptDirectUnmutedPlay, { once: true });
  }

  // Safety fallback if video stalls completely
  setTimeout(() => {
    if (!dismissed && video.paused && video.currentTime === 0) {
      finishIntro();
    }
  }, 15000);
}

// =========================================================
// BOOTSTRAP
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
  initAuthUI();
  initGlobalListeners();
  renderView();
  initPageIntro();
});
