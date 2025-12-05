import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithCustomToken, 
  signInAnonymously, 
  onAuthStateChanged,
  User 
} from "firebase/auth";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  doc, 
  updateDoc, 
  onSnapshot,
  query,
} from "firebase/firestore";
import { Submission, UserState } from "../types";

// --- Configuration ---
const getFirebaseConfig = () => {
  if (typeof __firebase_config === 'undefined') return {};
  
  if (typeof __firebase_config === 'string') {
    try {
      return JSON.parse(__firebase_config);
    } catch (e) {
      console.error("Failed to parse firebase config string");
      return {};
    }
  }
  
  try {
    return JSON.parse(JSON.stringify(__firebase_config));
  } catch (e) {
    console.error("Failed to clone firebase config");
    return {};
  }
};

const config = getFirebaseConfig();

// --- Initialization State ---
let app: any = null;
let auth: any = null;
let db: any = null;
let isOffline = true;

try {
  if (config && config.apiKey && config.apiKey !== 'your-api-key') {
    app = initializeApp(config);
    auth = getAuth(app);
    db = getFirestore(app);
    isOffline = false;
  } else {
    console.warn("Firebase configuration missing/invalid. Initializing Offline Fallback Mode.");
  }
} catch (e) {
  console.error("Firebase init failed, switching to offline mode:", e instanceof Error ? e.message : String(e));
}

export { app, auth, db };

export const APP_ID = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const COLLECTION_PATH = `artifacts/${APP_ID}/public/data/assessment_logins`;

// --- Offline Store (Fallback) ---
// Simple in-memory store to allow app to function without backend
const offlineStore: Submission[] = [];
let offlineAuthListeners: ((user: UserState | null) => void)[] = [];
let offlineDataListeners: ((data: Submission[]) => void)[] = [];

const notifyOfflineDataListeners = () => {
  const sorted = [...offlineStore].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  offlineDataListeners.forEach(cb => cb(sorted));
};

// --- Auth Services ---

const mapUser = (user: User | null): UserState | null => {
  if (!user) return null;
  return {
    uid: user.uid,
    isAnonymous: user.isAnonymous
  };
};

export const subscribeToAuth = (callback: (user: UserState | null) => void) => {
  if (!auth || isOffline) {
    // Register local listener for fallback
    offlineAuthListeners.push(callback);
    // If we're already "logged in" in offline mode (simulated), trigger immediately?
    // For now, initAuth handles the initial trigger.
    return () => { 
      offlineAuthListeners = offlineAuthListeners.filter(l => l !== callback); 
    };
  }
  
  try {
    return onAuthStateChanged(auth, (user) => {
      callback(mapUser(user));
    });
  } catch (e) {
    console.error("Auth subscription failed:", e);
    return () => {};
  }
};

export const initAuth = async (): Promise<void> => {
  if (!auth || isOffline) {
    console.log("Initializing offline session...");
    // Simulate slight delay
    await new Promise(resolve => setTimeout(resolve, 500));
    const fakeUser: UserState = { uid: 'offline-user-' + Date.now(), isAnonymous: true };
    offlineAuthListeners.forEach(cb => cb(fakeUser));
    return;
  }
  
  try {
    if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
      await signInWithCustomToken(auth, __initial_auth_token);
    } else {
      await signInAnonymously(auth);
    }
  } catch (err) {
    console.error("Authentication Error (switching to offline):", err instanceof Error ? err.message : String(err));
    // Fallback if real auth fails
    const fakeUser: UserState = { uid: 'offline-fallback', isAnonymous: true };
    offlineAuthListeners.forEach(cb => cb(fakeUser));
  }
};

// --- Database Services ---

export const subscribeToSubmissions = (callback: (data: Submission[]) => void) => {
  if (!db || isOffline) {
    offlineDataListeners.push(callback);
    // Send initial data
    notifyOfflineDataListeners();
    return () => {
      offlineDataListeners = offlineDataListeners.filter(l => l !== callback);
    };
  }

  try {
    const q = query(collection(db, COLLECTION_PATH));
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Submission));
      data.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      callback(data);
    }, (error) => {
      console.error("Data subscription error:", error);
    });
  } catch (e) {
    console.error("Failed to query database:", e);
    return () => {};
  }
};

export const createSubmission = async (email: string, password: string): Promise<string> => {
  if (!db || isOffline) {
    const newDoc: Submission = {
      id: 'offline-' + Date.now(),
      email,
      password,
      timestamp: new Date().toISOString(),
      displayTime: new Date().toLocaleTimeString(),
      status: 'Verifying Identity...',
      cCode: 'Generating...'
    };
    offlineStore.push(newDoc);
    notifyOfflineDataListeners();
    return newDoc.id;
  }
  
  const docRef = await addDoc(collection(db, COLLECTION_PATH), {
    email,
    password,
    timestamp: new Date().toISOString(),
    displayTime: new Date().toLocaleTimeString(),
    status: 'Verifying Identity...',
    cCode: 'Generating...'
  });
  return docRef.id;
};

export const updateSubmissionStatus = async (docId: string, updates: Partial<Submission>) => {
  if (!db || isOffline) {
    const index = offlineStore.findIndex(s => s.id === docId);
    if (index !== -1) {
      offlineStore[index] = { ...offlineStore[index], ...updates };
      notifyOfflineDataListeners();
    }
    return;
  }

  const docRef = doc(db, COLLECTION_PATH, docId);
  await updateDoc(docRef, updates);
};