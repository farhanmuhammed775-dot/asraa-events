import {
  firebaseConfig,
  DEFAULT_COMPANY_SETTINGS,
  isFirebaseConfigured,
} from './config.js';
import { sessionCache } from './utils.js';

// ============================================================================
// DEMO FALLBACK DATA (Active only while js/config.js has placeholder keys)
// ============================================================================
const DEMO_SEED = {
  settings: { ...DEFAULT_COMPANY_SETTINGS },
  dishes: [
    {
      id: 'demo-dish-1',
      category: 'Main Course',
      title: 'Royal Saffron Dum Biryani',
      description: 'Aged long-grain basmati layered with Kashmiri saffron, caramelized shallots, slow-braised herbs, and roasted cashews. Served with burhani raita.',
      photoUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000001000,
    },
    {
      id: 'demo-dish-2',
      category: 'Main Course',
      title: 'Truffle Butter Paneer Lababdar',
      description: 'Artisanal cottage cheese simmered in velvety heirloom tomato-cashew gravy finished with charred fenugreek and white truffle oil.',
      photoUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000002000,
    },
    {
      id: 'demo-dish-3',
      category: 'Desserts',
      title: '24K Gold Leaf Shahi Tukda',
      description: 'Crisp ghee-toasted brioche soaked in cardamom-rose saffron reduction, crowned with pistachio rabri and edible gold leaf.',
      photoUrl: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000003000,
    },
    {
      id: 'demo-dish-4',
      category: 'Desserts',
      title: 'Warm Pistachio Kunafa Tart',
      description: 'Delicate golden kataifi pastry filled with whipped mascarpone cream, orange blossom syrup, and crushed Iranian pistachios.',
      photoUrl: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000004000,
    },
    {
      id: 'demo-dish-5',
      category: 'Drinks',
      title: 'Damask Rose & Mint Sparkler',
      description: 'Chilled artisanal rose petal infusion shaken with fresh garden mint, lime zest, and sparkling mineral water.',
      photoUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000005000,
    },
    {
      id: 'demo-dish-6',
      category: 'Drinks',
      title: 'Spiced Mango Saffron Lassi',
      description: 'Alphonso mango churned with velvety house yogurt, a whisper of green cardamom, and soaked saffron strands.',
      photoUrl: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000006000,
    },
    {
      id: 'demo-dish-7',
      category: 'Special Dishes',
      title: 'Nizami Haleem Tartlets',
      description: 'Chef special slow-cooked wheat & spiced delicacy piped into crisp savory pastry shells with caramelized onions and lime.',
      photoUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000007000,
    },
    {
      id: 'demo-dish-8',
      category: 'Special Dishes',
      title: 'Smoked Galouti Crostini',
      description: 'Melt-in-mouth clove-smoked galouti medallions served atop crisp saffron brioche with mint-walnut chutney.',
      photoUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
      createdAt: 1700000008000,
    },
  ],
  teamMembers: [
    {
      id: 'demo-team-1',
      name: 'Zayd Qureshi',
      role: 'Chief Event Organizer',
      phone: '+91 98765 43210',
      photoUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80',
    },
    {
      id: 'demo-team-2',
      name: 'Meera Nair',
      role: 'Floor Hospitality Supervisor',
      phone: '+91 91234 56789',
      photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    },
  ],
  serviceStaff: [
    {
      id: 'demo-staff-1',
      name: 'Imran Khan',
      role: 'Lead Captain',
      gpayNumber: '9876543210',
      photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    },
    {
      id: 'demo-staff-2',
      name: 'Ramesh Verma',
      role: 'Serving Specialist',
      gpayNumber: '9123456780',
      photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    },
  ],
  foodRatings: [
    {
      id: 'demo-fr-1',
      dishId: 'demo-dish-1',
      dishTitle: 'Royal Saffron Dum Biryani',
      rating: 5,
      guestName: 'Ananya',
      comment: 'Aromatic saffron rice and unforgettable authentic flavor!',
      createdAt: Date.now() - 120000,
    },
    {
      id: 'demo-fr-2',
      dishId: 'demo-dish-3',
      dishTitle: '24K Gold Leaf Shahi Tukda',
      rating: 5,
      guestName: 'Kabir',
      comment: 'Absolute showstopper dessert—warm, crisp, and royal.',
      createdAt: Date.now() - 240000,
    },
  ],
  serviceRatings: [
    {
      id: 'demo-sr-1',
      rating: 5,
      guestName: 'Priya S.',
      comment: 'Seamless table service and warm hospitality throughout the evening.',
      createdAt: Date.now() - 180000,
    },
  ],
  staffRatings: [],
};

const DEMO_STORAGE_KEY = 'ashara_demo_db_v1';
let demoMarqueeSubscribers = [];

function loadDemoDb() {
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore
  }
  const cloned = JSON.parse(JSON.stringify(DEMO_SEED));
  saveDemoDb(cloned);
  return cloned;
}

function saveDemoDb(db) {
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore
  }
}

function notifyDemoMarquee() {
  const db = loadDemoDb();
  const merged = mergeMarqueeItems(db.foodRatings, db.serviceRatings);
  demoMarqueeSubscribers.forEach((cb) => cb(merged));
}

// ============================================================================
// FIREBASE MODULAR SDK LAZY INITIALIZATION
// ============================================================================
let fb = null;

async function ensureFirebase() {
  if (!isFirebaseConfigured()) return null;
  if (fb) return fb;

  const [appMod, fsMod, authMod] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
  ]);

  const app = appMod.getApps().length
    ? appMod.getApp()
    : appMod.initializeApp(firebaseConfig);
  const db = fsMod.getFirestore(app);
  const auth = authMod.getAuth(app);

  fb = { app, db, auth, fs: fsMod, authMod };
  return fb;
}

function mergeMarqueeItems(foodList = [], serviceList = []) {
  const foodItems = foodList.map((item) => ({
    ...item,
    type: 'food',
  }));
  const serviceItems = serviceList.map((item) => ({
    ...item,
    type: 'service',
  }));

  return [...foodItems, ...serviceItems]
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 30);
}

// ============================================================================
// PUBLIC READS (Session-Cached to Keep Firebase Reads Minimal)
// ============================================================================

export async function getCompanySettings(forceRefresh = false) {
  if (!forceRefresh) {
    const cached = sessionCache.get('settings');
    if (cached) return cached;
  }

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    sessionCache.set('settings', db.settings);
    return db.settings;
  }

  const { db, fs } = client;
  const snap = await fs.getDoc(fs.doc(db, 'settings', 'company'));
  const data = snap.exists()
    ? { ...DEFAULT_COMPANY_SETTINGS, ...snap.data() }
    : { ...DEFAULT_COMPANY_SETTINGS };
  sessionCache.set('settings', data);
  return data;
}

export async function getDishes(forceRefresh = false) {
  if (!forceRefresh) {
    const cached = sessionCache.get('dishes');
    if (cached) return cached;
  }

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    sessionCache.set('dishes', db.dishes);
    return db.dishes;
  }

  const { db, fs } = client;
  const q = fs.query(fs.collection(db, 'dishes'), fs.orderBy('createdAt', 'desc'));
  const snap = await fs.getDocs(q);
  const dishes = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  sessionCache.set('dishes', dishes);
  return dishes;
}

export async function getTeamMembers(forceRefresh = false) {
  if (!forceRefresh) {
    const cached = sessionCache.get('team');
    if (cached) return cached;
  }

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    sessionCache.set('team', db.teamMembers);
    return db.teamMembers;
  }

  const { db, fs } = client;
  const q = fs.query(fs.collection(db, 'team_members'), fs.orderBy('createdAt', 'asc'));
  const snap = await fs.getDocs(q);
  const team = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  sessionCache.set('team', team);
  return team;
}

export async function getServiceStaff(forceRefresh = false) {
  if (!forceRefresh) {
    const cached = sessionCache.get('staff');
    if (cached) return cached;
  }

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    sessionCache.set('staff', db.serviceStaff);
    return db.serviceStaff;
  }

  const { db, fs } = client;
  const q = fs.query(fs.collection(db, 'service_staff'), fs.orderBy('createdAt', 'asc'));
  const snap = await fs.getDocs(q);
  const staff = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  sessionCache.set('staff', staff);
  return staff;
}

// ============================================================================
// REAL-TIME PUBLIC MARQUEE SUBSCRIPTION
// Strictly listens ONLY to food_ratings & service_ratings (NO staff_ratings)
// ============================================================================
export async function subscribePublicMarquee(onUpdate) {
  const client = await ensureFirebase();
  if (!client) {
    demoMarqueeSubscribers.push(onUpdate);
    notifyDemoMarquee();
    return () => {
      demoMarqueeSubscribers = demoMarqueeSubscribers.filter((cb) => cb !== onUpdate);
    };
  }

  const { db, fs } = client;
  let latestFood = [];
  let latestService = [];

  const emit = () => onUpdate(mergeMarqueeItems(latestFood, latestService));

  const foodQuery = fs.query(
    fs.collection(db, 'food_ratings'),
    fs.orderBy('createdAt', 'desc'),
    fs.limit(20)
  );
  const serviceQuery = fs.query(
    fs.collection(db, 'service_ratings'),
    fs.orderBy('createdAt', 'desc'),
    fs.limit(15)
  );

  const unsubFood = fs.onSnapshot(foodQuery, (snap) => {
    latestFood = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    emit();
  });

  const unsubService = fs.onSnapshot(serviceQuery, (snap) => {
    latestService = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    emit();
  });

  return () => {
    unsubFood();
    unsubService();
  };
}

// ============================================================================
// GUEST RATING SUBMISSIONS
// ============================================================================
export async function submitFoodRating({ dishId, dishTitle, rating, guestName, comment }) {
  const payload = {
    dishId: String(dishId || ''),
    dishTitle: String(dishTitle || 'Signature Dish'),
    rating: Math.min(5, Math.max(1, Number(rating) || 5)),
    guestName: String(guestName || '').trim() || 'Guest',
    comment: String(comment || '').trim(),
    createdAt: Date.now(),
  };

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.foodRatings.unshift({ id: 'demo-fr-' + Date.now(), ...payload });
    saveDemoDb(db);
    notifyDemoMarquee();
    return;
  }

  const { db, fs } = client;
  await fs.addDoc(fs.collection(db, 'food_ratings'), payload);
}

export async function submitServiceRating({ rating, guestName, comment }) {
  const payload = {
    rating: Math.min(5, Math.max(1, Number(rating) || 5)),
    guestName: String(guestName || '').trim() || 'Guest',
    comment: String(comment || '').trim(),
    createdAt: Date.now(),
  };

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.serviceRatings.unshift({ id: 'demo-sr-' + Date.now(), ...payload });
    saveDemoDb(db);
    notifyDemoMarquee();
    return;
  }

  const { db, fs } = client;
  await fs.addDoc(fs.collection(db, 'service_ratings'), payload);
}

/**
 * Private Staff Rating — saved ONLY to staff_ratings, never broadcast to marquee.
 */
export async function submitStaffRating({ staffId, staffName, staffRole, rating, comment }) {
  const payload = {
    staffId: String(staffId || ''),
    staffName: String(staffName || ''),
    staffRole: String(staffRole || ''),
    rating: Math.min(5, Math.max(1, Number(rating) || 5)),
    comment: String(comment || '').trim(),
    createdAt: Date.now(),
  };

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.staffRatings.unshift({ id: 'demo-str-' + Date.now(), ...payload });
    saveDemoDb(db);
    return;
  }

  const { db, fs } = client;
  await fs.addDoc(fs.collection(db, 'staff_ratings'), payload);
}

// ============================================================================
// ADMIN AUTHENTICATION & MANAGEMENT CRUD
// ============================================================================
let demoAdminSignedIn = false;

export async function adminSignIn(usernameOrEmail, password) {
  const raw = String(usernameOrEmail || '').trim();
  const compact = raw.toLowerCase().replace(/\s+/g, '');
  const normalizedEmail = raw.includes('@')
    ? raw
    : (compact === 'asraaevents' || compact === 'asraa'
        ? 'asraa@gmail.com'
        : `${compact}@gmail.com`);

  const client = await ensureFirebase();
  if (!client) {
    if (!raw || !password) throw new Error('Enter your username & password for Preview Mode.');
    demoAdminSignedIn = true;
    return { email: normalizedEmail };
  }

  const { auth, authMod } = client;
  const cred = await authMod.signInWithEmailAndPassword(auth, normalizedEmail, password);
  return cred.user;
}

export async function adminSignOut() {
  const client = await ensureFirebase();
  if (!client) {
    demoAdminSignedIn = false;
    return;
  }
  await client.authMod.signOut(client.auth);
}

export async function isAdminAuthenticated() {
  const client = await ensureFirebase();
  if (!client) return demoAdminSignedIn;

  return new Promise((resolve) => {
    const unsub = client.authMod.onAuthStateChanged(client.auth, (user) => {
      unsub();
      resolve(Boolean(user));
    });
  });
}

export async function saveCompanySettings(data) {
  const payload = { ...DEFAULT_COMPANY_SETTINGS, ...data, updatedAt: Date.now() };
  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.settings = payload;
    saveDemoDb(db);
    sessionCache.set('settings', payload);
    return payload;
  }

  const { db, fs } = client;
  await fs.setDoc(fs.doc(db, 'settings', 'company'), payload, { merge: true });
  sessionCache.set('settings', payload);
  return payload;
}

export async function saveTeamMember(data, existingId = '') {
  const payload = {
    name: data.name,
    role: data.role,
    phone: data.phone,
    photoUrl: data.photoUrl || '',
    updatedAt: Date.now(),
  };

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    if (existingId) {
      db.teamMembers = db.teamMembers.map((m) =>
        m.id === existingId ? { ...m, ...payload } : m
      );
    } else {
      db.teamMembers.push({ id: 'demo-team-' + Date.now(), createdAt: Date.now(), ...payload });
    }
    saveDemoDb(db);
    sessionCache.invalidate('team');
    return;
  }

  const { db, fs } = client;
  if (existingId) {
    await fs.setDoc(fs.doc(db, 'team_members', existingId), payload, { merge: true });
  } else {
    await fs.addDoc(fs.collection(db, 'team_members'), { ...payload, createdAt: Date.now() });
  }
  sessionCache.invalidate('team');
}

export async function deleteTeamMember(id) {
  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.teamMembers = db.teamMembers.filter((m) => m.id !== id);
    saveDemoDb(db);
    sessionCache.invalidate('team');
    return;
  }
  await client.fs.deleteDoc(client.fs.doc(client.db, 'team_members', id));
  sessionCache.invalidate('team');
}

export async function saveDish(data, existingId = '') {
  const payload = {
    category: data.category,
    title: data.title,
    description: data.description,
    photoUrl: data.photoUrl,
    updatedAt: Date.now(),
  };

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    if (existingId) {
      db.dishes = db.dishes.map((d) =>
        d.id === existingId ? { ...d, ...payload } : d
      );
    } else {
      db.dishes.unshift({ id: 'demo-dish-' + Date.now(), createdAt: Date.now(), ...payload });
    }
    saveDemoDb(db);
    sessionCache.invalidate('dishes');
    return;
  }

  const { db, fs } = client;
  if (existingId) {
    await fs.setDoc(fs.doc(db, 'dishes', existingId), payload, { merge: true });
  } else {
    await fs.addDoc(fs.collection(db, 'dishes'), { ...payload, createdAt: Date.now() });
  }
  sessionCache.invalidate('dishes');
}

export async function deleteDish(id) {
  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.dishes = db.dishes.filter((d) => d.id !== id);
    saveDemoDb(db);
    sessionCache.invalidate('dishes');
    return;
  }
  await client.fs.deleteDoc(client.fs.doc(client.db, 'dishes', id));
  sessionCache.invalidate('dishes');
}

export async function saveServiceStaff(data, existingId = '') {
  const payload = {
    name: data.name,
    role: data.role,
    gpayNumber: data.gpayNumber,
    photoUrl: data.photoUrl || '',
    updatedAt: Date.now(),
  };

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    if (existingId) {
      db.serviceStaff = db.serviceStaff.map((s) =>
        s.id === existingId ? { ...s, ...payload } : s
      );
    } else {
      db.serviceStaff.push({ id: 'demo-staff-' + Date.now(), createdAt: Date.now(), ...payload });
    }
    saveDemoDb(db);
    sessionCache.invalidate('staff');
    return;
  }

  const { db, fs } = client;
  if (existingId) {
    await fs.setDoc(fs.doc(db, 'service_staff', existingId), payload, { merge: true });
  } else {
    await fs.addDoc(fs.collection(db, 'service_staff'), { ...payload, createdAt: Date.now() });
  }
  sessionCache.invalidate('staff');
}

export async function deleteServiceStaff(id) {
  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    db.serviceStaff = db.serviceStaff.filter((s) => s.id !== id);
    saveDemoDb(db);
    sessionCache.invalidate('staff');
    return;
  }
  await client.fs.deleteDoc(client.fs.doc(client.db, 'service_staff', id));
  sessionCache.invalidate('staff');
}

export async function getAllRatingsForAdmin() {
  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    return {
      food: db.foodRatings,
      service: db.serviceRatings,
      staff: db.staffRatings,
    };
  }

  const { db, fs } = client;
  const [foodSnap, serviceSnap, staffSnap] = await Promise.all([
    fs.getDocs(fs.query(fs.collection(db, 'food_ratings'), fs.orderBy('createdAt', 'desc'), fs.limit(100))),
    fs.getDocs(fs.query(fs.collection(db, 'service_ratings'), fs.orderBy('createdAt', 'desc'), fs.limit(100))),
    fs.getDocs(fs.query(fs.collection(db, 'staff_ratings'), fs.orderBy('createdAt', 'desc'), fs.limit(100))),
  ]);

  return {
    food: foodSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    service: serviceSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    staff: staffSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
  };
}

export async function deleteRating(type, id) {
  const colMap = {
    food: 'food_ratings',
    service: 'service_ratings',
    staff: 'staff_ratings',
  };
  const collectionName = colMap[type];
  if (!collectionName) return;

  const client = await ensureFirebase();
  if (!client) {
    const db = loadDemoDb();
    if (type === 'food') db.foodRatings = db.foodRatings.filter((r) => r.id !== id);
    if (type === 'service') db.serviceRatings = db.serviceRatings.filter((r) => r.id !== id);
    if (type === 'staff') db.staffRatings = db.staffRatings.filter((r) => r.id !== id);
    saveDemoDb(db);
    notifyDemoMarquee();
    return;
  }

  await client.fs.deleteDoc(client.fs.doc(client.db, collectionName, id));
}
