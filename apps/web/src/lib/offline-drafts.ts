import type {
  ChecklistSeguridadPayload,
  ConvenioInstitucionalPayload,
} from "@/types/api";

export interface FieldDraft {
  id_ruta: string;
  route_name: string;
  updated_at: string;
  saved_by: string;
  checklist?: ChecklistSeguridadPayload;
  convenio?: ConvenioInstitucionalPayload;
  pending_sync: boolean;
}

const DB_NAME = "traxi_preroute_offline_db";
const DB_VERSION = 1;
const STORE_NAME = "field_drafts";
const LS_FALLBACK_KEY = "traxi_field_drafts_fallback_v1";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB no disponible"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id_ruta" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Error abriendo IndexedDB"));
  });
}

function readLocalFallback(): Record<string, FieldDraft> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as Record<string, FieldDraft>) : {};
  } catch {
    return {};
  }
}

function writeLocalFallback(map: Record<string, FieldDraft>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export async function saveFieldDraft(draft: FieldDraft): Promise<void> {
  const current = readLocalFallback();
  current[draft.id_ruta] = draft;
  writeLocalFallback(current);

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(draft);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback localStorage ya actualizado
  }
}

export async function getFieldDraft(idRuta: string): Promise<FieldDraft | null> {
  try {
    const db = await openDb();
    const record = await new Promise<FieldDraft | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(idRuta);
      req.onsuccess = () => resolve(req.result as FieldDraft | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record) return record;
  } catch {
    // Usar fallback
  }
  const map = readLocalFallback();
  return map[idRuta] ?? null;
}

export async function listPendingDrafts(): Promise<FieldDraft[]> {
  try {
    const db = await openDb();
    const all = await new Promise<FieldDraft[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as FieldDraft[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all.filter((d) => d.pending_sync);
  } catch {
    return Object.values(readLocalFallback()).filter((d) => d.pending_sync);
  }
}

export async function removeFieldDraft(idRuta: string): Promise<void> {
  const current = readLocalFallback();
  delete current[idRuta];
  writeLocalFallback(current);

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(idRuta);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
