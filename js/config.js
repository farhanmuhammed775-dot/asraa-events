/**
 * ============================================================================
 * CONFIGURATION PLACEHOLDERS — FIREBASE & CLOUDINARY
 * ============================================================================
 * Replace the placeholder strings below with your real credentials before
 * deploying to production on Vercel.
 *
 * 1. Firebase Console -> Project Settings -> Your Apps (Web) -> firebaseConfig
 * 2. Cloudinary Console -> Settings -> Upload -> Upload Presets (Unsigned)
 */

export const firebaseConfig = {
  apiKey: 'AIzaSyCldwpGTcm3_tS34VM9SxNXN5WT1DOmdFo',
  authDomain: 'asraa-cb31a.firebaseapp.com',
  projectId: 'asraa-cb31a',
  storageBucket: 'asraa-cb31a.firebasestorage.app',
  messagingSenderId: '223668481250',
  appId: '1:223668481250:web:1793561bfb455a150182bb',
  measurementId: 'G-GTC1KL8ENY',
};

export const cloudinaryConfig = {
  cloudName: 'clxo2zyj',
  uploadPreset: 'asraa_unsigned',
  folder: 'asraa-events',
};

/**
 * Exact menu categories in the required display order.
 */
export const MENU_CATEGORIES = [
  'Main Course',
  'Desserts',
  'Drinks',
  'Special Dishes',
];

/**
 * Default fallback branding & company profile.
 */
export const DEFAULT_COMPANY_SETTINGS = {
  eventName: 'asraa events',
  logoUrl: '',
  companyName: 'Asraa Events & Royal Catering',
  address: '14 Heritage Pavilion, MG Road, Bengaluru 560001',
  phones: '+91 98765 43210, +91 91234 56789',
  email: 'concierge@asraaevents.com',
  instagram: 'https://instagram.com/',
  website: '',
};

/**
 * Checks whether Firebase placeholders have been replaced.
 */
export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    firebaseConfig.apiKey !== 'YOUR_FIREBASE_API_KEY' &&
    Boolean(firebaseConfig.projectId) &&
    firebaseConfig.projectId !== 'YOUR_PROJECT_ID'
  );
}

/**
 * Checks whether Cloudinary placeholders have been replaced.
 */
export function isCloudinaryConfigured() {
  return (
    Boolean(cloudinaryConfig.cloudName) &&
    cloudinaryConfig.cloudName !== 'YOUR_CLOUDINARY_CLOUD_NAME' &&
    Boolean(cloudinaryConfig.uploadPreset) &&
    cloudinaryConfig.uploadPreset !== 'YOUR_UNSIGNED_UPLOAD_PRESET'
  );
}
