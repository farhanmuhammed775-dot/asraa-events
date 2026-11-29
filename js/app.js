import { isFirebaseConfigured } from './config.js';
import {
  escapeHtml,
  optimizeCloudinaryUrl,
  getPlaceholderImage,
  uploadToCloudinary,
  spamGuard,
  sanitizePhone,
  buildWhatsAppUrl,
  buildUpiLink,
  showToast,
} from './utils.js';
import {
  getCompanySettings,
  getDishes,
  getTeamMembers,
  getServiceStaff,
  subscribePublicMarquee,
  submitFoodRating,
  submitServiceRating,
  submitStaffRating,
  adminSignIn,
  adminSignOut,
  isAdminAuthenticated,
  saveCompanySettings,
  saveTeamMember,
  deleteTeamMember,
  saveDish,
  deleteDish,
  saveServiceStaff,
  deleteServiceStaff,
  getAllRatingsForAdmin,
  deleteRating,
} from './data-service.js';

// ============================================================================
// APPLICATION STATE
// ============================================================================
const state = {
  view: 'home',
  currentCategory: 'Main Course',
  currentDish: null,
  settings: null,
  dishes: [],
  teamMembers: [],
  serviceStaff: [],
  selectedStaffId: null,
  adminTab: 'company',
  adminRatingTab: 'food',
  adminRatingsCache: { food: [], service: [], staff: [] },
};

const VIEW_IDS = {
  home: 'view-home',
  category: 'view-category',
  dish: 'view-dish',
  team: 'view-team',
  admin: 'view-admin',
};

// ============================================================================
// INITIALIZATION
// ============================================================================
document.addEventListener('DOMContentLoaded', async () => {
  if (!isFirebaseConfigured()) {
    document.getElementById('demo-mode-banner')?.classList.remove('hidden');
  }

  bindNavbarSecretTrigger();
  bindNavigationButtons();
  bindDishRatingControls();
  bindAdminModalAndControls();
  bindTickerTouchPause();

  // Load brand/settings & initial data with minimal reads (sessionStorage cached)
  try {
    const [settings, dishes] = await Promise.all([
      getCompanySettings(),
      getDishes(),
    ]);
    state.settings = settings;
    state.dishes = dishes;
    renderNavbarBrand(settings);
  } catch (err) {
    console.error('Initialization error:', err);
    showToast('Could not load menu data. Please refresh.', true);
  }

  // Subscribe to real-time Food & Overall Service ratings for top ticker
  subscribePublicMarquee(renderMarquee);

  // Handle browser back/forward button cleanly
  window.addEventListener('popstate', (event) => {
    const target = event.state;
    if (!target || !target.view) {
      showView('home', false);
      return;
    }
    if (target.view === 'category' && target.category) {
      openCategory(target.category, false);
    } else if (target.view === 'dish' && target.dishId) {
      const found = state.dishes.find((d) => d.id === target.dishId);
      if (found) openDishDetail(found, false);
      else showView('home', false);
    } else if (target.view === 'team') {
      openTeamView(false);
    } else {
      showView('home', false);
    }
  });
});

// ============================================================================
// VIEW ROUTING
// ============================================================================
function showView(viewName, pushHistory = true, historyData = {}) {
  state.view = viewName;
  Object.entries(VIEW_IDS).forEach(([key, elId]) => {
    const el = document.getElementById(elId);
    if (!el) return;
    el.classList.toggle('hidden', key !== viewName);
  });

  if (pushHistory) {
    history.pushState({ view: viewName, ...historyData }, '');
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ============================================================================
// 1. NAVBAR BRANDING & SECRET TRIPLE-TAP TRIGGER
// ============================================================================
function renderNavbarBrand(settings) {
  const nameEl = document.getElementById('nav-brand-name');
  const logoWrap = document.getElementById('nav-logo-wrap');
  const eventName = settings?.eventName || 'asraa events';

  if (nameEl) {
    nameEl.textContent = eventName;
    document.title = `${eventName} | Today's Menus`;
  }

  if (logoWrap && settings?.logoUrl) {
    const safeUrl = escapeHtml(optimizeCloudinaryUrl(settings.logoUrl, 200, true));
    logoWrap.innerHTML = `<img src="${safeUrl}" alt="${escapeHtml(eventName)} logo" class="w-full h-full object-cover" />`;
  } else if (logoWrap) {
    logoWrap.innerHTML = `
      <svg class="w-6 h-6 text-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l2.2 4.6L19 9l-3.5 3.4.8 4.9L12 15l-4.3 2.3.8-4.9L5 9l4.8-1.4L12 3z" />
      </svg>`;
  }
}

function bindNavbarSecretTrigger() {
  const navbar = document.getElementById('main-navbar');
  if (!navbar) return;

  let tapTimestamps = [];
  navbar.addEventListener('click', async () => {
    const now = Date.now();
    // Keep only taps within the last 1.5 seconds
    tapTimestamps = tapTimestamps.filter((ts) => now - ts <= 1500);
    tapTimestamps.push(now);

    if (tapTimestamps.length >= 3) {
      tapTimestamps = [];
      await openSecretAdminEntry();
    }
  });
}

async function openSecretAdminEntry() {
  const authed = await isAdminAuthenticated();
  if (authed) {
    await openAdminDashboard();
    return;
  }
  document.getElementById('login-error-msg')?.classList.add('hidden');
  document.getElementById('admin-login-modal')?.classList.remove('hidden');
  document.getElementById('login-username')?.focus();
}

// ============================================================================
// 2. LIVE SLIDING FEEDBACK TICKER (FOOD & OVERALL SERVICE ONLY)
// ============================================================================
function bindTickerTouchPause() {
  const wrapper = document.getElementById('ticker-wrapper');
  if (!wrapper) return;

  wrapper.addEventListener('touchstart', () => wrapper.classList.add('is-paused'), { passive: true });
  wrapper.addEventListener('touchend', () => wrapper.classList.remove('is-paused'), { passive: true });
  wrapper.addEventListener('touchcancel', () => wrapper.classList.remove('is-paused'), { passive: true });
}

function renderMarquee(items) {
  const track = document.getElementById('feedback-ticker-track');
  if (!track) return;

  // Defensive filter: strictly allow ONLY food & overall service ratings
  const publicItems = (items || []).filter(
    (item) => item.type === 'food' || item.type === 'service'
  );

  if (!publicItems.length) {
    const emptyBadge = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ivory border border-gold/50 text-xs font-medium text-charcoal whitespace-nowrap">
        <span class="text-gold font-bold">★ 5.0</span>
        <span class="font-bold text-gold uppercase text-[10px]">Food</span>
        <span>Tap any dish below to share your rating!</span>
      </span>`;
    track.innerHTML = `
      <div class="ticker-half flex items-center gap-3 px-2">${emptyBadge}</div>
      <div class="ticker-half flex items-center gap-3 px-2" aria-hidden="true">${emptyBadge}</div>
    `;
    return;
  }

  const pillsHtml = publicItems
    .map((item) => {
      const stars = Number(item.rating || 5).toFixed(1);
      const comment = item.comment ? `“${escapeHtml(item.comment)}”` : 'Delightful experience!';
      const author = item.guestName ? `— ${escapeHtml(item.guestName)}` : '';

      if (item.type === 'food') {
        // Primary Highlight: Overall Food Ratings with Gold Star & Accent Badge
        return `
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ivory border border-gold text-xs text-charcoal whitespace-nowrap">
            <span class="px-1.5 py-0.5 rounded-full bg-gold text-white font-bold text-[10px] tracking-wide">★ ${stars}</span>
            <span class="font-bold text-gold uppercase text-[10px] tracking-wider">Food</span>
            <span class="font-bold text-charcoal">${escapeHtml(item.dishTitle || 'Menu Dish')}:</span>
            <span class="text-charcoal/85">${comment}</span>
            <span class="text-charcoal/55 text-[11px]">${author}</span>
          </span>`;
      }

      // Overall Service Rating
      return `
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-gold/50 text-xs text-charcoal whitespace-nowrap">
          <span class="text-gold font-bold">★ ${stars}</span>
          <span class="px-1.5 py-0.5 rounded-full bg-emerald-brand/10 text-emerald-brand font-bold uppercase text-[10px] tracking-wider">Service</span>
          <span class="text-charcoal/85">${comment}</span>
          <span class="text-charcoal/55 text-[11px]">${author}</span>
        </span>`;
    })
    .join('');

  const durationSec = Math.max(20, publicItems.length * 6);
  track.style.setProperty('--ticker-duration', `${durationSec}s`);
  track.innerHTML = `
    <div class="ticker-half flex items-center gap-3 px-2">${pillsHtml}</div>
    <div class="ticker-half flex items-center gap-3 px-2" aria-hidden="true">${pillsHtml}</div>
  `;
}

// ============================================================================
// 3. LANDING PAGE & CATEGORY 2-COLUMN GRID
// ============================================================================
function bindNavigationButtons() {
  document.querySelectorAll('.cat-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const category = btn.getAttribute('data-category');
      if (category) openCategory(category);
    });
  });

  document.getElementById('btn-connect-team')?.addEventListener('click', () => {
    openTeamView();
  });

  document.getElementById('btn-back-to-menu')?.addEventListener('click', () => {
    showView('home');
  });

  document.getElementById('btn-back-to-category')?.addEventListener('click', () => {
    openCategory(state.currentCategory);
  });

  document.getElementById('btn-back-from-team')?.addEventListener('click', () => {
    showView('home');
  });
}

async function openCategory(category, pushHistory = true) {
  state.currentCategory = category;

  if (!state.dishes.length) {
    state.dishes = await getDishes();
  }

  const filtered = state.dishes.filter((d) => d.category === category);
  const titleEl = document.getElementById('category-view-title');
  const countEl = document.getElementById('category-dish-count');
  const gridEl = document.getElementById('category-dishes-grid');
  const emptyEl = document.getElementById('category-empty-state');

  if (titleEl) titleEl.textContent = category;
  if (countEl) countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'Dish' : 'Dishes'}`;

  if (gridEl && emptyEl) {
    if (!filtered.length) {
      gridEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
    } else {
      emptyEl.classList.add('hidden');
      gridEl.innerHTML = filtered
        .map((dish) => {
          const thumbUrl = escapeHtml(optimizeCloudinaryUrl(dish.photoUrl, 400, true));
          return `
            <button type="button" data-dish-id="${escapeHtml(dish.id)}"
              class="dish-card-btn bg-white border border-gold/50 rounded-2xl overflow-hidden text-left flex flex-col tap-scale">
              <div class="w-full aspect-square bg-ivory overflow-hidden border-b border-gold/30">
                <img src="${thumbUrl}" alt="${escapeHtml(dish.title)}" loading="lazy" decoding="async"
                  class="w-full h-full object-cover" />
              </div>
              <div class="p-2.5 sm:p-3 flex-1 flex items-center">
                <h3 class="text-xs sm:text-sm font-bold text-charcoal leading-snug line-clamp-2">${escapeHtml(dish.title)}</h3>
              </div>
            </button>`;
        })
        .join('');

      gridEl.querySelectorAll('.dish-card-btn').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.getAttribute('data-dish-id');
          const dish = state.dishes.find((d) => d.id === id);
          if (dish) openDishDetail(dish);
        });
      });
    }
  }

  showView('category', pushHistory, { category });
}

// ============================================================================
// 4. DISH DETAIL VIEW + RATE FOOD + RATE SERVICE & GPAY TIPPING
// ============================================================================
async function openDishDetail(dish, pushHistory = true) {
  state.currentDish = dish;
  state.currentCategory = dish.category;

  const imgEl = document.getElementById('dish-detail-image');
  const titleEl = document.getElementById('dish-detail-title');
  const descEl = document.getElementById('dish-detail-description');
  const badgeEl = document.getElementById('dish-detail-category-badge');
  const backLabelEl = document.getElementById('dish-back-label');

  if (imgEl) {
    imgEl.src = optimizeCloudinaryUrl(dish.photoUrl, 800, false);
    imgEl.alt = dish.title;
  }
  if (titleEl) titleEl.textContent = dish.title;
  if (descEl) descEl.textContent = dish.description || '';
  if (badgeEl) badgeEl.textContent = dish.category;
  if (backLabelEl) backLabelEl.textContent = `Back to ${dish.category}`;

  // Reset drawers & forms cleanly
  closeDrawer('food');
  closeDrawer('service');
  resetStarGroup('food-stars', 'food-star-label');
  resetStarGroup('service-stars', 'service-star-label');
  resetStarGroup('staff-stars', 'staff-star-label');
  document.getElementById('form-rate-food')?.reset();
  document.getElementById('form-rate-service')?.reset();
  document.getElementById('form-rate-staff')?.reset();

  showView('dish', pushHistory, { dishId: dish.id });

  // Preload service staff in background (cached in sessionStorage)
  if (!state.serviceStaff.length) {
    state.serviceStaff = await getServiceStaff();
  }
  renderServiceStaffSelector();
}

function toggleDrawer(type) {
  const panel = document.getElementById(type === 'food' ? 'panel-rate-food' : 'panel-rate-service');
  const icon = document.getElementById(type === 'food' ? 'icon-food-drawer' : 'icon-service-drawer');
  if (!panel) return;
  const willOpen = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !willOpen);
  if (icon) icon.textContent = willOpen ? 'Close ▴' : 'Open ▾';
  if (willOpen) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function closeDrawer(type) {
  const panel = document.getElementById(type === 'food' ? 'panel-rate-food' : 'panel-rate-service');
  const icon = document.getElementById(type === 'food' ? 'icon-food-drawer' : 'icon-service-drawer');
  panel?.classList.add('hidden');
  if (icon) icon.textContent = 'Open ▾';
}

function setupStarGroup(containerId, labelId) {
  const container = document.getElementById(containerId);
  const label = document.getElementById(labelId);
  if (!container) return;

  const labels = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Exceptional!'];
  container.querySelectorAll('.star-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.getAttribute('data-star'));
      container.setAttribute('data-rating', String(val));
      container.querySelectorAll('.star-btn').forEach((b) => {
        const bVal = Number(b.getAttribute('data-star'));
        b.classList.toggle('is-active', bVal <= val);
      });
      if (label) label.textContent = `${val}/5 · ${labels[val]}`;
    });
  });
}

function resetStarGroup(containerId, labelId) {
  const container = document.getElementById(containerId);
  const label = document.getElementById(labelId);
  if (!container) return;
  container.setAttribute('data-rating', '0');
  container.querySelectorAll('.star-btn').forEach((b) => b.classList.remove('is-active'));
  if (label) label.textContent = 'Tap stars';
}

function renderServiceStaffSelector() {
  const container = document.getElementById('service-staff-selector');
  const emptyEl = document.getElementById('service-staff-empty');
  const selectedBox = document.getElementById('selected-staff-box');
  if (!container || !emptyEl) return;

  state.selectedStaffId = null;
  selectedBox?.classList.add('hidden');

  if (!state.serviceStaff.length) {
    container.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  container.innerHTML = state.serviceStaff
    .map((staff) => {
      const photo = escapeHtml(
        staff.photoUrl ? optimizeCloudinaryUrl(staff.photoUrl, 200, true) : getPlaceholderImage(200)
      );
      return `
        <button type="button" data-staff-id="${escapeHtml(staff.id)}"
          class="staff-select-btn flex items-center gap-2.5 p-2.5 rounded-xl bg-ivory border border-gold/40 text-left tap-scale">
          <img src="${photo}" alt="${escapeHtml(staff.name)}" loading="lazy"
            class="w-10 h-10 rounded-full object-cover border border-gold/50 shrink-0 bg-white" />
          <div class="min-w-0">
            <p class="text-xs font-bold text-charcoal truncate">${escapeHtml(staff.name)}</p>
            <p class="text-[11px] text-gold font-semibold truncate">${escapeHtml(staff.role)}</p>
          </div>
        </button>`;
    })
    .join('');

  container.querySelectorAll('.staff-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const staffId = btn.getAttribute('data-staff-id');
      selectServiceStaff(staffId);
    });
  });
}

function selectServiceStaff(staffId) {
  const staff = state.serviceStaff.find((s) => s.id === staffId);
  if (!staff) return;
  state.selectedStaffId = staffId;

  document.querySelectorAll('.staff-select-btn').forEach((btn) => {
    const active = btn.getAttribute('data-staff-id') === staffId;
    btn.classList.toggle('border-emerald-brand', active);
    btn.classList.toggle('bg-white', active);
    btn.classList.toggle('bg-ivory', !active);
  });

  const box = document.getElementById('selected-staff-box');
  const photoEl = document.getElementById('selected-staff-photo');
  const nameEl = document.getElementById('selected-staff-name');
  const roleEl = document.getElementById('selected-staff-role');
  const gpayEl = document.getElementById('selected-staff-gpay');
  const gpayCard = document.getElementById('staff-gpay-card');
  const upiLink = document.getElementById('btn-upi-pay');

  if (photoEl) {
    photoEl.src = staff.photoUrl ? optimizeCloudinaryUrl(staff.photoUrl, 200, true) : getPlaceholderImage(200);
    photoEl.alt = staff.name;
  }
  if (nameEl) nameEl.textContent = staff.name;
  if (roleEl) roleEl.textContent = staff.role;

  if (staff.gpayNumber) {
    gpayCard?.classList.remove('hidden');
    if (gpayEl) gpayEl.textContent = staff.gpayNumber;
    if (upiLink) upiLink.href = buildUpiLink(staff.gpayNumber, staff.name);
  } else {
    gpayCard?.classList.add('hidden');
  }

  resetStarGroup('staff-stars', 'staff-star-label');
  box?.classList.remove('hidden');
}

function bindDishRatingControls() {
  document.getElementById('btn-toggle-food-rate')?.addEventListener('click', () => toggleDrawer('food'));
  document.getElementById('btn-toggle-service-rate')?.addEventListener('click', () => toggleDrawer('service'));

  setupStarGroup('food-stars', 'food-star-label');
  setupStarGroup('service-stars', 'service-star-label');
  setupStarGroup('staff-stars', 'staff-star-label');

  // 1. Submit Food Rating -> Public Marquee
  document.getElementById('form-rate-food')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.currentDish) return;

    const rating = Number(document.getElementById('food-stars')?.getAttribute('data-rating') || 0);
    if (!rating) {
      showToast('Please tap 1 to 5 stars to rate this dish.', true);
      return;
    }

    const guardKey = `food_${state.currentDish.id}`;
    const check = spamGuard.canSubmit(guardKey);
    if (!check.allowed) {
      showToast(check.reason, true);
      return;
    }

    const btn = document.getElementById('btn-submit-food-rating');
    btn.disabled = true;
    try {
      await submitFoodRating({
        dishId: state.currentDish.id,
        dishTitle: state.currentDish.title,
        rating,
        guestName: document.getElementById('food-guest-name')?.value,
        comment: document.getElementById('food-review-text')?.value,
      });
      spamGuard.record(guardKey);
      showToast('Thank you! Your dish rating is now live on the ticker.');
      e.target.reset();
      resetStarGroup('food-stars', 'food-star-label');
      closeDrawer('food');
    } catch (err) {
      showToast(err.message || 'Failed to save rating.', true);
    } finally {
      btn.disabled = false;
    }
  });

  // 2. Submit Overall Service Rating -> Public Marquee
  document.getElementById('form-rate-service')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rating = Number(document.getElementById('service-stars')?.getAttribute('data-rating') || 0);
    if (!rating) {
      showToast('Please tap 1 to 5 stars for overall service.', true);
      return;
    }

    const check = spamGuard.canSubmit('overall_service');
    if (!check.allowed) {
      showToast(check.reason, true);
      return;
    }

    const btn = document.getElementById('btn-submit-service-rating');
    btn.disabled = true;
    try {
      await submitServiceRating({
        rating,
        guestName: document.getElementById('service-guest-name')?.value,
        comment: document.getElementById('service-review-text')?.value,
      });
      spamGuard.record('overall_service');
      showToast('Thank you! Your service feedback is live on the ticker.');
      e.target.reset();
      resetStarGroup('service-stars', 'service-star-label');
    } catch (err) {
      showToast(err.message || 'Failed to save service rating.', true);
    } finally {
      btn.disabled = false;
    }
  });

  // 3. Copy GPay Number Button
  document.getElementById('btn-copy-gpay')?.addEventListener('click', async () => {
    const gpay = document.getElementById('selected-staff-gpay')?.textContent?.trim();
    if (!gpay) return;
    try {
      await navigator.clipboard.writeText(gpay);
      showToast(`Copied GPay number: ${gpay}`);
    } catch {
      showToast(`GPay Number: ${gpay}`);
    }
  });

  // 4. Submit Private Staff Rating -> Admin Only
  document.getElementById('form-rate-staff')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const staff = state.serviceStaff.find((s) => s.id === state.selectedStaffId);
    if (!staff) {
      showToast('Please select a staff member first.', true);
      return;
    }

    const rating = Number(document.getElementById('staff-stars')?.getAttribute('data-rating') || 0);
    if (!rating) {
      showToast('Please tap 1 to 5 stars for your server.', true);
      return;
    }

    const guardKey = `staff_${staff.id}`;
    const check = spamGuard.canSubmit(guardKey);
    if (!check.allowed) {
      showToast(check.reason, true);
      return;
    }

    const btn = document.getElementById('btn-submit-staff-rating');
    btn.disabled = true;
    try {
      await submitStaffRating({
        staffId: staff.id,
        staffName: staff.name,
        staffRole: staff.role,
        rating,
        comment: document.getElementById('staff-review-text')?.value,
      });
      spamGuard.record(guardKey);
      showToast(`Private rating sent for ${staff.name}. Thank you!`);
      e.target.reset();
      resetStarGroup('staff-stars', 'staff-star-label');
    } catch (err) {
      showToast(err.message || 'Failed to submit staff rating.', true);
    } finally {
      btn.disabled = false;
    }
  });
}

// ============================================================================
// 5. CONNECT OUR TEAM VIEW
// ============================================================================
async function openTeamView(pushHistory = true) {
  showView('team', pushHistory);

  const [settings, team] = await Promise.all([
    getCompanySettings(),
    getTeamMembers(),
  ]);
  state.settings = settings;
  state.teamMembers = team;

  // Render Organizers & Supervisors Directory
  const listEl = document.getElementById('team-directory-list');
  const emptyEl = document.getElementById('team-empty-state');
  if (listEl && emptyEl) {
    if (!team.length) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
    } else {
      emptyEl.classList.add('hidden');
      listEl.innerHTML = team
        .map((member) => {
          const photo = escapeHtml(
            member.photoUrl ? optimizeCloudinaryUrl(member.photoUrl, 300, true) : getPlaceholderImage(300)
          );
          const tel = sanitizePhone(member.phone);
          const wa = buildWhatsAppUrl(member.phone);
          return `
            <div class="bg-white border border-gold/50 rounded-2xl p-4 flex items-center gap-3.5">
              <img src="${photo}" alt="${escapeHtml(member.name)}" loading="lazy"
                class="w-16 h-16 rounded-full object-cover border border-gold/60 shrink-0 bg-ivory" />
              <div class="min-w-0 flex-1">
                <h3 class="font-bold text-base text-charcoal truncate">${escapeHtml(member.name)}</h3>
                <p class="text-xs font-semibold text-gold uppercase tracking-wider truncate">${escapeHtml(member.role)}</p>
                <p class="text-xs text-charcoal/80 mt-0.5 font-mono">${escapeHtml(member.phone)}</p>
                <div class="flex items-center gap-2 mt-2.5">
                  <a href="tel:${escapeHtml(tel)}" class="px-3 py-1.5 rounded-lg bg-charcoal text-white text-xs font-bold tap-scale">
                    Call
                  </a>
                  <a href="${escapeHtml(wa)}" target="_blank" rel="noopener noreferrer"
                    class="px-3 py-1.5 rounded-lg bg-emerald-brand text-white text-xs font-bold tap-scale">
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>`;
        })
        .join('');
    }
  }

  // Render Event Management Company Profile Card
  document.getElementById('company-profile-name').textContent = settings.companyName || settings.eventName;
  document.getElementById('company-profile-address').textContent = settings.address || 'Available on request';

  const phonesWrap = document.getElementById('company-profile-phones');
  if (phonesWrap) {
    const phoneList = String(settings.phones || '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    phonesWrap.innerHTML = phoneList.length
      ? phoneList
          .map(
            (p) =>
              `<a href="tel:${escapeHtml(sanitizePhone(p))}" class="px-3 py-1.5 rounded-xl bg-ivory border border-gold/50 text-xs font-bold text-charcoal">${escapeHtml(p)}</a>`
          )
          .join('')
      : '<span class="text-xs text-charcoal/60">No contact numbers configured.</span>';
  }

  const linksWrap = document.getElementById('company-profile-links');
  const linksContainer = document.getElementById('company-profile-links-wrap');
  if (linksWrap && linksContainer) {
    const links = [];
    if (settings.email) {
      links.push(
        `<a href="mailto:${escapeHtml(settings.email)}" class="px-3 py-1.5 rounded-xl bg-ivory border border-gold/50 text-xs font-semibold text-charcoal">✉ ${escapeHtml(settings.email)}</a>`
      );
    }
    if (settings.instagram) {
      links.push(
        `<a href="${escapeHtml(settings.instagram)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-ivory border border-gold/50 text-xs font-semibold text-charcoal">Instagram ↗</a>`
      );
    }
    if (settings.website) {
      links.push(
        `<a href="${escapeHtml(settings.website)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-ivory border border-gold/50 text-xs font-semibold text-charcoal">Website ↗</a>`
      );
    }
    linksWrap.innerHTML = links.join('');
    linksContainer.classList.toggle('hidden', links.length === 0);
  }
}

// ============================================================================
// 6. SECRET ADMIN PANEL (AUTH + 4 MANAGEMENT TABS)
// ============================================================================
function bindAdminModalAndControls() {
  // Login modal close
  document.getElementById('btn-close-login-modal')?.addEventListener('click', () => {
    document.getElementById('admin-login-modal')?.classList.add('hidden');
  });

  // Login submit
  document.getElementById('form-admin-login')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error-msg');
    const btn = document.getElementById('btn-login-submit');

    errEl?.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Signing in...';

    try {
      await adminSignIn(username, password);
      document.getElementById('admin-login-modal')?.classList.add('hidden');
      e.target.reset();
      await openAdminDashboard();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || 'Invalid credentials.';
        errEl.classList.remove('hidden');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In to Admin Panel';
    }
  });

  // Admin Exit & Logout
  document.getElementById('btn-admin-exit')?.addEventListener('click', () => {
    showView('home');
  });
  document.getElementById('btn-admin-logout')?.addEventListener('click', async () => {
    await adminSignOut();
    showToast('Signed out of Admin Panel.');
    showView('home');
  });

  // Admin 4-tab switching
  document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-admin-tab');
      switchAdminTab(tab);
    });
  });

  // Cloudinary direct file upload bindings (with live preview, progress & submit lock)
  bindCloudinaryUpload('admin-logo-file', 'admin-logo-url', 'admin-logo-preview', 'admin-logo-status', 'btn-save-company');
  bindCloudinaryUpload('admin-team-file', 'admin-team-photo', 'admin-team-preview', 'admin-team-status', 'btn-save-team');
  bindCloudinaryUpload('admin-dish-file', 'admin-dish-photo', 'admin-dish-preview', 'admin-dish-status', 'btn-save-dish');
  bindCloudinaryUpload('admin-staff-file', 'admin-staff-photo', 'admin-staff-preview', 'admin-staff-status', 'btn-save-staff');

  // Tab 1: Save Event & Company Settings
  document.getElementById('form-admin-company')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const updated = await saveCompanySettings({
        logoUrl: document.getElementById('admin-logo-url').value.trim(),
        eventName: document.getElementById('admin-event-name').value.trim() || 'asraa events',
        companyName: document.getElementById('admin-company-name').value.trim(),
        address: document.getElementById('admin-company-address').value.trim(),
        phones: document.getElementById('admin-company-phones').value.trim(),
        email: document.getElementById('admin-company-email').value.trim(),
        instagram: document.getElementById('admin-company-instagram').value.trim(),
        website: document.getElementById('admin-company-website').value.trim(),
      });
      state.settings = updated;
      renderNavbarBrand(updated);
      showToast('Event & Company details saved!');
    } catch (err) {
      showToast(err.message || 'Failed to save settings.', true);
    }
  });

  // Tab 1: Save Team Member (Organizer / Supervisor)
  document.getElementById('form-admin-team')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('admin-team-id').value;
    try {
      await saveTeamMember(
        {
          name: document.getElementById('admin-team-name').value.trim(),
          role: document.getElementById('admin-team-role').value.trim(),
          phone: document.getElementById('admin-team-phone').value.trim(),
          photoUrl: document.getElementById('admin-team-photo').value.trim(),
        },
        id
      );
      resetAdminTeamForm();
      state.teamMembers = await getTeamMembers(true);
      renderAdminTeamList();
      showToast(id ? 'Team member updated!' : 'Team member added!');
    } catch (err) {
      showToast(err.message || 'Failed to save team member.', true);
    }
  });

  document.getElementById('btn-cancel-team-edit')?.addEventListener('click', resetAdminTeamForm);

  // Tab 2: Save Dish
  document.getElementById('form-admin-dish')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('admin-dish-id').value;
    const photoUrl = document.getElementById('admin-dish-photo').value.trim();
    if (!photoUrl) {
      showToast('Please upload a dish photo or paste a Cloudinary URL.', true);
      return;
    }

    try {
      await saveDish(
        {
          category: document.getElementById('admin-dish-category').value,
          title: document.getElementById('admin-dish-title').value.trim(),
          description: document.getElementById('admin-dish-desc').value.trim(),
          photoUrl,
        },
        id
      );
      resetAdminDishForm();
      state.dishes = await getDishes(true);
      renderAdminDishesList();
      showToast(id ? 'Dish updated!' : 'Dish published!');
    } catch (err) {
      showToast(err.message || 'Failed to save dish.', true);
    }
  });

  document.getElementById('btn-cancel-dish-edit')?.addEventListener('click', resetAdminDishForm);
  document.getElementById('admin-dish-filter')?.addEventListener('change', renderAdminDishesList);

  // Tab 3: Save Service Staff
  document.getElementById('form-admin-staff')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('admin-staff-id').value;
    try {
      await saveServiceStaff(
        {
          name: document.getElementById('admin-staff-name').value.trim(),
          role: document.getElementById('admin-staff-role').value.trim(),
          gpayNumber: document.getElementById('admin-staff-gpay').value.trim(),
          photoUrl: document.getElementById('admin-staff-photo').value.trim(),
        },
        id
      );
      resetAdminStaffForm();
      state.serviceStaff = await getServiceStaff(true);
      renderAdminStaffList();
      showToast(id ? 'Staff updated!' : 'Service staff added!');
    } catch (err) {
      showToast(err.message || 'Failed to save staff.', true);
    }
  });

  document.getElementById('btn-cancel-staff-edit')?.addEventListener('click', resetAdminStaffForm);

  // Tab 4: Feedback & Ratings Subtabs + Refresh
  document.querySelectorAll('.rating-subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.adminRatingTab = btn.getAttribute('data-rating-subtab');
      document.querySelectorAll('.rating-subtab-btn').forEach((b) => {
        const active = b.getAttribute('data-rating-subtab') === state.adminRatingTab;
        b.classList.toggle('bg-gold', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('border-gold', active);
        b.classList.toggle('bg-ivory', !active);
        b.classList.toggle('text-charcoal', !active);
      });
      renderAdminRatingsList();
    });
  });

  document.getElementById('btn-refresh-ratings')?.addEventListener('click', loadAndRenderAdminRatings);
}

function setAdminPreview(previewId, statusId, url) {
  const previewEl = document.getElementById(previewId);
  const statusEl = document.getElementById(statusId);
  if (previewEl) {
    previewEl.src = url ? optimizeCloudinaryUrl(url, 200, true) : getPlaceholderImage(200);
  }
  if (statusEl) statusEl.textContent = '';
}

function bindCloudinaryUpload(fileInputId, urlInputId, previewImgId, statusId, submitBtnId) {
  const fileEl = document.getElementById(fileInputId);
  const urlEl = document.getElementById(urlInputId);
  const previewEl = document.getElementById(previewImgId);
  const statusEl = document.getElementById(statusId);
  const submitBtn = document.getElementById(submitBtnId);
  if (!fileEl || !urlEl) return;

  if (previewEl && !previewEl.getAttribute('src')) {
    previewEl.src = getPlaceholderImage(200);
  }

  urlEl.addEventListener('input', () => {
    const val = urlEl.value.trim();
    if (previewEl) {
      previewEl.src = val ? optimizeCloudinaryUrl(val, 200, true) : getPlaceholderImage(200);
    }
  });

  fileEl.addEventListener('change', async () => {
    const file = fileEl.files?.[0];
    if (!file) return;

    const prevBtnText = submitBtn ? submitBtn.textContent : '';
    const tempObjectUrl = URL.createObjectURL(file);
    if (previewEl) previewEl.src = tempObjectUrl;
    if (statusEl) statusEl.textContent = 'Preparing...';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Uploading Photo...';
    }

    try {
      const { url, isPreview } = await uploadToCloudinary(file, (pct) => {
        if (statusEl) statusEl.textContent = `Uploading ${pct}%`;
      });
      urlEl.value = url;
      if (previewEl) previewEl.src = optimizeCloudinaryUrl(url, 200, true);
      if (statusEl) statusEl.textContent = isPreview ? '✓ Preview Ready' : '✓ Uploaded';
      showToast(
        isPreview
          ? 'Photo ready in Preview Mode! Add Cloudinary keys in js/config.js for cloud hosting.'
          : 'Photo uploaded to Cloudinary!'
      );
    } catch (err) {
      if (statusEl) statusEl.textContent = 'Upload failed';
      if (previewEl) {
        const existing = urlEl.value.trim();
        previewEl.src = existing ? optimizeCloudinaryUrl(existing, 200, true) : getPlaceholderImage(200);
      }
      showToast(err.message || 'Upload failed.', true);
    } finally {
      URL.revokeObjectURL(tempObjectUrl);
      fileEl.value = '';
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = prevBtnText;
      }
    }
  });
}

async function openAdminDashboard() {
  showView('admin');
  switchAdminTab('company');

  const [settings, team, dishes, staff] = await Promise.all([
    getCompanySettings(true),
    getTeamMembers(true),
    getDishes(true),
    getServiceStaff(true),
  ]);

  state.settings = settings;
  state.teamMembers = team;
  state.dishes = dishes;
  state.serviceStaff = staff;

  populateAdminCompanyForm(settings);
  resetAdminTeamForm();
  resetAdminDishForm();
  resetAdminStaffForm();
  renderAdminTeamList();
  renderAdminDishesList();
  renderAdminStaffList();
  await loadAndRenderAdminRatings();
}

function switchAdminTab(tabName) {
  state.adminTab = tabName;
  ['company', 'dishes', 'staff', 'ratings'].forEach((t) => {
    document.getElementById(`admin-tab-${t}`)?.classList.toggle('hidden', t !== tabName);
  });
  document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
    const active = btn.getAttribute('data-admin-tab') === tabName;
    btn.classList.toggle('bg-gold', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('border-gold', active);
    btn.classList.toggle('bg-white', !active);
    btn.classList.toggle('text-charcoal', !active);
  });
}

function populateAdminCompanyForm(s) {
  document.getElementById('admin-logo-url').value = s.logoUrl || '';
  document.getElementById('admin-logo-preview').src = s.logoUrl
    ? optimizeCloudinaryUrl(s.logoUrl, 200, true)
    : getPlaceholderImage(200);
  document.getElementById('admin-event-name').value = s.eventName || 'asraa events';
  document.getElementById('admin-company-name').value = s.companyName || '';
  document.getElementById('admin-company-address').value = s.address || '';
  document.getElementById('admin-company-phones').value = s.phones || '';
  document.getElementById('admin-company-email').value = s.email || '';
  document.getElementById('admin-company-instagram').value = s.instagram || '';
  document.getElementById('admin-company-website').value = s.website || '';
}

function renderAdminTeamList() {
  const container = document.getElementById('admin-team-list');
  if (!container) return;
  if (!state.teamMembers.length) {
    container.innerHTML = '<p class="text-xs text-charcoal/60">No organizers or supervisors added yet.</p>';
    return;
  }

  container.innerHTML = state.teamMembers
    .map(
      (m) => `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-ivory border border-gold/30">
        <div class="flex items-center gap-2.5 min-w-0">
          <img src="${escapeHtml(m.photoUrl ? optimizeCloudinaryUrl(m.photoUrl, 120, true) : getPlaceholderImage(120))}"
            class="w-10 h-10 rounded-full object-cover border border-gold/40 shrink-0" alt="" />
          <div class="min-w-0">
            <p class="text-xs font-bold text-charcoal truncate">${escapeHtml(m.name)}</p>
            <p class="text-[11px] text-gold font-semibold truncate">${escapeHtml(m.role)} · ${escapeHtml(m.phone)}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-edit-team="${escapeHtml(m.id)}" class="px-2.5 py-1 rounded-lg bg-white border border-gold/50 text-[11px] font-bold">Edit</button>
          <button type="button" data-del-team="${escapeHtml(m.id)}" class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold">Del</button>
        </div>
      </div>`
    )
    .join('');

  container.querySelectorAll('[data-edit-team]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.teamMembers.find((x) => x.id === btn.getAttribute('data-edit-team'));
      if (!m) return;
      document.getElementById('admin-team-id').value = m.id;
      document.getElementById('admin-team-name').value = m.name;
      document.getElementById('admin-team-role').value = m.role;
      document.getElementById('admin-team-phone').value = m.phone;
      document.getElementById('admin-team-photo').value = m.photoUrl || '';
      setAdminPreview('admin-team-preview', 'admin-team-status', m.photoUrl || '');
      document.getElementById('btn-save-team').textContent = 'Update Team Member';
      document.getElementById('btn-cancel-team-edit').classList.remove('hidden');
    });
  });

  container.querySelectorAll('[data-del-team]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteTeamMember(btn.getAttribute('data-del-team'));
      state.teamMembers = await getTeamMembers(true);
      renderAdminTeamList();
      showToast('Team member deleted.');
    });
  });
}

function resetAdminTeamForm() {
  document.getElementById('form-admin-team')?.reset();
  document.getElementById('admin-team-id').value = '';
  setAdminPreview('admin-team-preview', 'admin-team-status', '');
  document.getElementById('btn-save-team').textContent = 'Save Team Member';
  document.getElementById('btn-cancel-team-edit')?.classList.add('hidden');
}

function renderAdminDishesList() {
  const container = document.getElementById('admin-dishes-list');
  const filter = document.getElementById('admin-dish-filter')?.value || 'ALL';
  if (!container) return;

  const list = filter === 'ALL' ? state.dishes : state.dishes.filter((d) => d.category === filter);
  if (!list.length) {
    container.innerHTML = '<p class="text-xs text-charcoal/60">No dishes found in this view.</p>';
    return;
  }

  container.innerHTML = list
    .map(
      (d) => `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-ivory border border-gold/30">
        <div class="flex items-center gap-2.5 min-w-0">
          <img src="${escapeHtml(optimizeCloudinaryUrl(d.photoUrl, 120, true))}"
            class="w-11 h-11 rounded-lg object-cover border border-gold/40 shrink-0" alt="" />
          <div class="min-w-0">
            <p class="text-xs font-bold text-charcoal truncate">${escapeHtml(d.title)}</p>
            <p class="text-[11px] text-gold font-semibold">${escapeHtml(d.category)}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-edit-dish="${escapeHtml(d.id)}" class="px-2.5 py-1 rounded-lg bg-white border border-gold/50 text-[11px] font-bold">Edit</button>
          <button type="button" data-del-dish="${escapeHtml(d.id)}" class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold">Del</button>
        </div>
      </div>`
    )
    .join('');

  container.querySelectorAll('[data-edit-dish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = state.dishes.find((x) => x.id === btn.getAttribute('data-edit-dish'));
      if (!d) return;
      document.getElementById('admin-dish-id').value = d.id;
      document.getElementById('admin-dish-category').value = d.category;
      document.getElementById('admin-dish-title').value = d.title;
      document.getElementById('admin-dish-desc').value = d.description || '';
      document.getElementById('admin-dish-photo').value = d.photoUrl || '';
      setAdminPreview('admin-dish-preview', 'admin-dish-status', d.photoUrl || '');
      document.getElementById('admin-dish-form-title').textContent = 'Edit Dish';
      document.getElementById('btn-save-dish').textContent = 'Update Dish';
      document.getElementById('btn-cancel-dish-edit').classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  container.querySelectorAll('[data-del-dish]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteDish(btn.getAttribute('data-del-dish'));
      state.dishes = await getDishes(true);
      renderAdminDishesList();
      showToast('Dish deleted.');
    });
  });
}

function resetAdminDishForm() {
  document.getElementById('form-admin-dish')?.reset();
  document.getElementById('admin-dish-id').value = '';
  setAdminPreview('admin-dish-preview', 'admin-dish-status', '');
  document.getElementById('admin-dish-form-title').textContent = 'Add New Dish';
  document.getElementById('btn-save-dish').textContent = 'Publish Dish';
  document.getElementById('btn-cancel-dish-edit')?.classList.add('hidden');
}

function renderAdminStaffList() {
  const container = document.getElementById('admin-staff-list');
  if (!container) return;
  if (!state.serviceStaff.length) {
    container.innerHTML = '<p class="text-xs text-charcoal/60">No service staff added yet.</p>';
    return;
  }

  container.innerHTML = state.serviceStaff
    .map(
      (s) => `
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-ivory border border-gold/30">
        <div class="flex items-center gap-2.5 min-w-0">
          <img src="${escapeHtml(s.photoUrl ? optimizeCloudinaryUrl(s.photoUrl, 120, true) : getPlaceholderImage(120))}"
            class="w-10 h-10 rounded-full object-cover border border-gold/40 shrink-0" alt="" />
          <div class="min-w-0">
            <p class="text-xs font-bold text-charcoal truncate">${escapeHtml(s.name)}</p>
            <p class="text-[11px] text-gold font-semibold truncate">${escapeHtml(s.role)} · GPay: ${escapeHtml(s.gpayNumber)}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-edit-staff="${escapeHtml(s.id)}" class="px-2.5 py-1 rounded-lg bg-white border border-gold/50 text-[11px] font-bold">Edit</button>
          <button type="button" data-del-staff="${escapeHtml(s.id)}" class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold">Del</button>
        </div>
      </div>`
    )
    .join('');

  container.querySelectorAll('[data-edit-staff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = state.serviceStaff.find((x) => x.id === btn.getAttribute('data-edit-staff'));
      if (!s) return;
      document.getElementById('admin-staff-id').value = s.id;
      document.getElementById('admin-staff-name').value = s.name;
      document.getElementById('admin-staff-role').value = s.role;
      document.getElementById('admin-staff-gpay').value = s.gpayNumber || '';
      document.getElementById('admin-staff-photo').value = s.photoUrl || '';
      setAdminPreview('admin-staff-preview', 'admin-staff-status', s.photoUrl || '');
      document.getElementById('btn-save-staff').textContent = 'Update Staff Member';
      document.getElementById('btn-cancel-staff-edit').classList.remove('hidden');
    });
  });

  container.querySelectorAll('[data-del-staff]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteServiceStaff(btn.getAttribute('data-del-staff'));
      state.serviceStaff = await getServiceStaff(true);
      renderAdminStaffList();
      showToast('Staff member removed.');
    });
  });
}

function resetAdminStaffForm() {
  document.getElementById('form-admin-staff')?.reset();
  document.getElementById('admin-staff-id').value = '';
  setAdminPreview('admin-staff-preview', 'admin-staff-status', '');
  document.getElementById('btn-save-staff').textContent = 'Save Staff Member';
  document.getElementById('btn-cancel-staff-edit')?.classList.add('hidden');
}

async function loadAndRenderAdminRatings() {
  try {
    state.adminRatingsCache = await getAllRatingsForAdmin();
    renderAdminRatingsList();
  } catch (err) {
    showToast(err.message || 'Could not load ratings.', true);
  }
}

function renderAdminRatingsList() {
  const container = document.getElementById('admin-ratings-list');
  if (!container) return;

  const type = state.adminRatingTab;
  const items = state.adminRatingsCache[type] || [];

  if (!items.length) {
    container.innerHTML = '<p class="text-xs text-charcoal/60 py-3 text-center">No feedback entries in this category yet.</p>';
    return;
  }

  container.innerHTML = items
    .map((item) => {
      let header = '';
      if (type === 'food') {
        header = `<span class="font-bold text-charcoal">${escapeHtml(item.dishTitle || 'Dish')}</span> <span class="text-charcoal/60">by ${escapeHtml(item.guestName || 'Guest')}</span>`;
      } else if (type === 'service') {
        header = `<span class="font-bold text-charcoal">Overall Service</span> <span class="text-charcoal/60">by ${escapeHtml(item.guestName || 'Guest')}</span>`;
      } else {
        header = `<span class="font-bold text-emerald-brand">${escapeHtml(item.staffName || 'Staff')}</span> <span class="text-charcoal/60">(${escapeHtml(item.staffRole || '')})</span>`;
      }

      const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleString() : '';
      return `
        <div class="p-3 rounded-xl bg-ivory border border-gold/40 flex items-start justify-between gap-2">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="px-2 py-0.5 rounded-full bg-gold text-white font-bold">★ ${escapeHtml(item.rating)}/5</span>
              ${header}
            </div>
            <p class="text-xs text-charcoal/85">${escapeHtml(item.comment || 'No written comment.')}</p>
            <p class="text-[10px] text-charcoal/50">${escapeHtml(dateStr)}</p>
          </div>
          <button type="button" data-del-rating-type="${type}" data-del-rating-id="${escapeHtml(item.id)}"
            class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold shrink-0">
            Delete
          </button>
        </div>`;
    })
    .join('');

  container.querySelectorAll('[data-del-rating-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const rType = btn.getAttribute('data-del-rating-type');
      const rId = btn.getAttribute('data-del-rating-id');
      await deleteRating(rType, rId);
      await loadAndRenderAdminRatings();
      showToast('Feedback deleted.');
    });
  });
}
