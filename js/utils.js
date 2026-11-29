import { cloudinaryConfig, isCloudinaryConfigured } from './config.js';

/**
 * Escapes untrusted text before injecting into HTML templates.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Dynamically injects Cloudinary performance transformations into any
 * https://res.cloudinary.com/.../image/upload/... URL.
 * - Grid Thumbnails: f_auto,q_auto,w_400 (plus 1:1 square crop)
 * - Dish Detail Views: f_auto,q_auto,w_800
 */
export function optimizeCloudinaryUrl(url, width = 400, isSquare = false) {
  if (!url || typeof url !== 'string') {
    return getPlaceholderImage(isSquare ? 400 : 800);
  }
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }

  // Only transform Cloudinary upload URLs
  if (url.includes('res.cloudinary.com') && url.includes('/image/upload/')) {
    const transforms = isSquare
      ? `f_auto,q_auto,w_${width},h_${width},c_fill,g_auto`
      : `f_auto,q_auto,w_${width}`;

    const [prefix, rest] = url.split('/image/upload/');
    // Strip any existing transformation segment (contains comma or transform key like w_, c_, f_, q_, g_)
    const segments = rest.split('/');
    if (segments.length > 1 && !/^v\d+$/.test(segments[0]) && /(?:^|,)(?:f_|q_|w_|h_|c_|g_|dpr_|ar_)/.test(segments[0])) {
      segments.shift();
    }
    return `${prefix}/image/upload/${transforms}/${segments.join('/')}`;
  }

  return url;
}

/**
 * Lightweight inline SVG placeholder when a dish or staff member has no image yet.
 */
export function getPlaceholderImage(size = 400) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FAF8F5"/><circle cx="60" cy="54" r="22" fill="none" stroke="#D4AF37" stroke-width="2"/><path d="M48 54h24M60 42v24" stroke="#C59B27" stroke-width="2" stroke-linecap="round"/><text x="60" y="96" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#C59B27">asraa events</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Resizes and compresses large smartphone photos client-side before upload
 * so 12MP-48MP camera images upload rapidly and stay well under Cloudinary's 10MB limit.
 * Falls back gracefully to the original file if browser decoding fails.
 */
export async function compressImageForUpload(file, maxDimension = 1600, quality = 0.85, asDataUrl = false) {
  const decodeImage = async () => {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file);
      } catch {
        // Fallback to HTMLImageElement below
      }
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Browser could not decode image'));
      };
      img.src = objUrl;
    });
  };

  try {
    const img = await decodeImage();
    const srcW = img.width || img.naturalWidth;
    const srcH = img.height || img.naturalHeight;
    if (!srcW || !srcH) return asDataUrl ? null : file;

    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const targetW = Math.round(srcW * scale);
    const targetH = Math.round(srcH * scale);

    // If already small enough and not needing data URL, skip re-encoding
    if (!asDataUrl && scale === 1 && file.size <= 2 * 1024 * 1024) {
      if (typeof img.close === 'function') img.close();
      return file;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (typeof img.close === 'function') img.close();
      return asDataUrl ? null : file;
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    if (typeof img.close === 'function') img.close();

    if (asDataUrl) {
      return canvas.toDataURL('image/jpeg', quality);
    }

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    const safeName = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], safeName, { type: 'image/jpeg' });
  } catch {
    return asDataUrl ? null : file;
  }
}

/**
 * Uploads an image file directly from the user's device to Cloudinary using an
 * unsigned upload preset, with automatic mobile photo compression and progress callback.
 * In Preview Mode (before Cloudinary keys are set), returns a compact local data URL.
 */
export async function uploadToCloudinary(file, onProgress = null) {
  if (!file) throw new Error('No file selected.');
  const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(file.name || '');
  if (!isImage) {
    throw new Error('Please choose an image file (JPG, PNG, WebP, or HEIC).');
  }

  // Preview Mode fallback so direct device uploads work immediately during local testing
  if (!isCloudinaryConfigured()) {
    if (onProgress) onProgress(50);
    const previewDataUrl = await compressImageForUpload(file, 480, 0.75, true);
    if (!previewDataUrl) {
      throw new Error('Cloudinary is not configured in js/config.js and browser could not preview this image format.');
    }
    if (onProgress) onProgress(100);
    return { url: previewDataUrl, isPreview: true };
  }

  // Compress oversized smartphone camera photos before upload
  const preparedFile = await compressImageForUpload(file, 1600, 0.85, false);
  if (preparedFile.size > 10 * 1024 * 1024) {
    throw new Error('Image exceeds 10 MB even after compression. Please pick a smaller image.');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryConfig.cloudName)}/image/upload`;
  const formData = new FormData();
  formData.append('file', preparedFile);
  formData.append('upload_preset', cloudinaryConfig.uploadPreset);
  if (cloudinaryConfig.folder) {
    formData.append('folder', cloudinaryConfig.folder);
  }

  const secureUrl = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.timeout = 45000;

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let json = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        // Non-JSON response
      }

      if (xhr.status >= 200 && xhr.status < 300 && json?.secure_url) {
        if (onProgress) onProgress(100);
        resolve(json.secure_url);
        return;
      }

      const msg = json?.error?.message || `Cloudinary upload failed (${xhr.status}). Check cloudName & unsigned uploadPreset.`;
      reject(new Error(msg));
    };

    xhr.onerror = () => reject(new Error('Network error while uploading to Cloudinary.'));
    xhr.ontimeout = () => reject(new Error('Upload timed out. Please try again on a stronger connection.'));
    xhr.send(formData);
  });

  return { url: secureUrl, isPreview: false };
}

/**
 * Minimal-read sessionStorage cache with 15-minute TTL.
 */
const CACHE_PREFIX = 'ashara_cache_v1_';
const DEFAULT_TTL_MS = 15 * 60 * 1000;

export const sessionCache = {
  get(key) {
    try {
      const raw = sessionStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts > DEFAULT_TTL_MS) {
        sessionStorage.removeItem(CACHE_PREFIX + key);
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  },
  set(key, data) {
    try {
      sessionStorage.setItem(
        CACHE_PREFIX + key,
        JSON.stringify({ ts: Date.now(), data })
      );
    } catch {
      // Ignore storage quota errors cleanly
    }
  },
  invalidate(key) {
    try {
      sessionStorage.removeItem(CACHE_PREFIX + key);
    } catch {
      // No-op
    }
  },
};

/**
 * localStorage spam protection for guest ratings (no Gmail login required).
 * Enforces a per-target cooldown (2 min) + global burst limit (10 in 10 min).
 */
const SPAM_KEY = 'ashara_rating_limits_v1';
const TARGET_COOLDOWN_MS = 2 * 60 * 1000;
const BURST_WINDOW_MS = 10 * 60 * 1000;
const MAX_BURST_COUNT = 10;

export const spamGuard = {
  canSubmit(targetKey) {
    try {
      const now = Date.now();
      const state = JSON.parse(localStorage.getItem(SPAM_KEY) || '{}');
      const targets = state.targets || {};
      const recent = (state.recent || []).filter((ts) => now - ts < BURST_WINDOW_MS);

      if (recent.length >= MAX_BURST_COUNT) {
        return {
          allowed: false,
          reason: 'Too many reviews submitted quickly. Please wait a few minutes.',
        };
      }

      const lastTargetTs = targets[targetKey] || 0;
      const diff = now - lastTargetTs;
      if (diff < TARGET_COOLDOWN_MS) {
        const waitSec = Math.ceil((TARGET_COOLDOWN_MS - diff) / 1000);
        return {
          allowed: false,
          reason: `Already submitted recently. Please wait ${waitSec}s before rating again.`,
        };
      }

      return { allowed: true };
    } catch {
      return { allowed: true };
    }
  },

  record(targetKey) {
    try {
      const now = Date.now();
      const state = JSON.parse(localStorage.getItem(SPAM_KEY) || '{}');
      const targets = state.targets || {};
      const recent = (state.recent || []).filter((ts) => now - ts < BURST_WINDOW_MS);
      targets[targetKey] = now;
      recent.push(now);
      localStorage.setItem(SPAM_KEY, JSON.stringify({ targets, recent }));
    } catch {
      // Ignore storage errors
    }
  },
};

/**
 * Sanitizes phone numbers for tel: and WhatsApp links.
 */
export function sanitizePhone(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

/**
 * Builds a WhatsApp chat URL from a phone number.
 */
export function buildWhatsAppUrl(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '#';
  // Default country code 91 if 10-digit Indian mobile number
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}

/**
 * Builds a UPI deep link (upi://pay) from either a UPI ID (name@bank)
 * or a 10-digit GPay phone number.
 */
export function buildUpiLink(gpayValue, staffName) {
  const raw = String(gpayValue || '').trim();
  if (!raw) return '#';

  let vpa = raw;
  if (!raw.includes('@')) {
    const digits = raw.replace(/\D/g, '').slice(-10);
    vpa = `${digits}@upi`;
  }

  const params = new URLSearchParams({
    pa: vpa,
    pn: staffName || 'Service Staff',
    tn: `Tip for ${staffName || 'hospitality'}`,
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}

/**
 * Lightweight flat toast notification.
 */
let toastTimer = null;
export function showToast(message, isError = false) {
  const el = document.getElementById('toast');
  if (!el) return;

  el.textContent = message;
  el.classList.remove('hidden', 'bg-charcoal', 'bg-red-700');
  el.classList.add(isError ? 'bg-red-700' : 'bg-charcoal');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add('hidden');
  }, 3000);
}
