/**
 * ATRBD Studio Storage Bridge
 * High-performance client-side storage for cutouts using IndexedDB.
 * Allows seamless transfer of high-resolution transparent photos from
 * Standalone Background Remover to Campaign Frame Editor without server roundtrip.
 */

const DB_NAME = 'AtrbdStudioDB';
const DB_VERSION = 1;
const STORE_NAME = 'studio_cutout';
const KEY = 'active_cutout';

export interface StudioCutoutData {
    cutoutDataUrl: string;
    originalDataUrl?: string;
    timestamp: number;
}

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
            reject(new Error('IndexedDB not supported'));
            return;
        }

        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Save processed photo cutout into IndexedDB (with sessionStorage fallback)
 */
export async function saveStudioCutout(data: { cutoutDataUrl: string; originalDataUrl?: string }): Promise<void> {
    const payload: StudioCutoutData = {
        cutoutDataUrl: data.cutoutDataUrl,
        originalDataUrl: data.originalDataUrl,
        timestamp: Date.now(),
    };

    try {
        const db = await openDB();
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.put(payload, KEY);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    } catch {
        // Fallback to sessionStorage if IndexedDB fails or is restricted
        try {
            sessionStorage.setItem(KEY, JSON.stringify(payload));
        } catch {
            // Ignore storage quota limits in fallback
        }
    }
}

/**
 * Retrieve saved photo cutout from IndexedDB (or sessionStorage fallback)
 */
export async function getStudioCutout(): Promise<StudioCutoutData | null> {
    try {
        const db = await openDB();
        const result = await new Promise<StudioCutoutData | null>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });

        if (result && (Date.now() - result.timestamp < 1000 * 60 * 60 * 2)) { // Valid for 2 hours
            return result;
        }
    } catch {
        // Try fallback
        try {
            const raw = sessionStorage.getItem(KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Date.now() - parsed.timestamp < 1000 * 60 * 60 * 2) {
                    return parsed;
                }
            }
        } catch {
            return null;
        }
    }

    return null;
}

/**
 * Clear studio cutout from storage
 */
export async function clearStudioCutout(): Promise<void> {
    try {
        const db = await openDB();
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.delete(KEY);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
        });
    } catch {
        // Fallback cleanup
    }

    try {
        sessionStorage.removeItem(KEY);
    } catch {
        // Ignore
    }
}
