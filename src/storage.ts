// DrawLog Desktop storage layer.
// Desktop (Tauri): records are JSON files and images are real files in the app data folder.
// Browser (vite dev only): IndexedDB fallback so the UI can be developed without Tauri.

import { convertFileSrc } from "@tauri-apps/api/core";
import { appDataDir, join } from "@tauri-apps/api/path";
import { BaseDirectory, exists, mkdir, readFile, readTextFile, remove as fsRemove, rename, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";

export type ImageRef = { file: string; size: number; type: string };
export type StoreName = "projects" | "versions" | "daily" | "collections" | "tags" | "reviews";

const STORE_KEYS: Record<StoreName, string> = { projects: "id", versions: "id", daily: "date", collections: "id", tags: "id", reviews: "month" };
const STORE_NAMES = Object.keys(STORE_KEYS) as StoreName[];

export const isDesktop = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const extensionFor = (type: string, nameHint = "") => {
  const fromName = nameHint.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
  if (fromName && fromName.length <= 5) return fromName;
  return ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" } as Record<string, string>)[type] || "bin";
};

interface Backend {
  all<T>(store: StoreName): Promise<T[]>;
  put<T>(store: StoreName, value: T): Promise<void>;
  remove(store: StoreName, key: string): Promise<void>;
  saveImage(blob: Blob, nameHint?: string): Promise<ImageRef>;
  readImage(ref: ImageRef): Promise<Blob>;
  deleteImage(ref: ImageRef): Promise<void>;
  imageUrl(ref: ImageRef): Promise<{ url: string; revoke?: () => void }>;
  dataLocation(): Promise<string>;
  openDataLocation(): Promise<void>;
  saveAs(content: Blob | string, defaultName: string, filterName: string, extensions: string[]): Promise<boolean>;
}

/* ---------------- Desktop backend ---------------- */

function createDesktopBackend(): Backend {
  const base = { baseDir: BaseDirectory.AppData };
  const cache = new Map<StoreName, Promise<Map<string, unknown>>>();
  const queues = new Map<StoreName, Promise<void>>();
  let ready: Promise<void> | null = null;
  let imagesDir = "";

  const ensureReady = () => {
    if (!ready) ready = (async () => {
      for (const dir of ["", "stores", "images"]) {
        if (!(await exists(dir, base))) await mkdir(dir, { ...base, recursive: true });
      }
      imagesDir = await join(await appDataDir(), "images");
    })();
    return ready;
  };

  // Cache the loading promise (not the finished map) so concurrent first reads of the same
  // store share one file read instead of creating two maps that overwrite each other.
  const load = (store: StoreName) => {
    const existing = cache.get(store);
    if (existing) return existing;
    const loading = (async () => {
      await ensureReady();
      const map = new Map<string, unknown>();
      const path = `stores/${store}.json`;
      if (await exists(path, base)) {
        const parsed = JSON.parse(await readTextFile(path, base)) as Record<string, unknown>[];
        for (const item of parsed) map.set(String(item[STORE_KEYS[store]]), item);
      }
      return map;
    })();
    cache.set(store, loading);
    loading.catch(() => cache.delete(store));
    return loading;
  };

  const persist = (store: StoreName) => {
    const previous = queues.get(store) || Promise.resolve();
    const next = previous.then(async () => {
      const map = await load(store);
      const tmp = `stores/${store}.json.tmp`;
      await writeTextFile(tmp, JSON.stringify([...map.values()]), base);
      await rename(tmp, `stores/${store}.json`, { oldPathBaseDir: BaseDirectory.AppData, newPathBaseDir: BaseDirectory.AppData });
    });
    queues.set(store, next.catch(() => undefined));
    return next;
  };

  return {
    async all<T>(store: StoreName) { return [...(await load(store)).values()] as T[]; },
    async put<T>(store: StoreName, value: T) {
      const map = await load(store);
      map.set(String((value as Record<string, unknown>)[STORE_KEYS[store]]), structuredClone(value));
      await persist(store);
    },
    async remove(store: StoreName, key: string) {
      const map = await load(store);
      map.delete(key);
      await persist(store);
    },
    async saveImage(blob: Blob, nameHint = "") {
      await ensureReady();
      const type = blob.type || "image/png";
      const file = `${uid()}.${extensionFor(type, nameHint)}`;
      await writeFile(`images/${file}`, new Uint8Array(await blob.arrayBuffer()), base);
      return { file, size: blob.size, type };
    },
    async readImage(ref: ImageRef) {
      await ensureReady();
      const bytes = await readFile(`images/${ref.file}`, base);
      return new Blob([bytes], { type: ref.type });
    },
    async deleteImage(ref: ImageRef) {
      await ensureReady();
      const path = `images/${ref.file}`;
      if (await exists(path, base)) await fsRemove(path, base);
    },
    async imageUrl(ref: ImageRef) {
      await ensureReady();
      return { url: convertFileSrc(await join(imagesDir, ref.file)) };
    },
    async dataLocation() { await ensureReady(); return await appDataDir(); },
    async openDataLocation() { await ensureReady(); await openPath(await appDataDir()); },
    async saveAs(content: Blob | string, defaultName: string, filterName: string, extensions: string[]) {
      const path = await saveDialog({ defaultPath: defaultName, filters: [{ name: filterName, extensions }] });
      if (!path) return false;
      if (typeof content === "string") await writeTextFile(path, content);
      else await writeFile(path, new Uint8Array(await content.arrayBuffer()));
      return true;
    },
  };
}

/* ---------------- Browser (dev) backend ---------------- */

function createWebBackend(): Backend {
  const DB_NAME = "drawlog-desktop-dev";
  let dbPromise: Promise<IDBDatabase> | null = null;
  const open = () => {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of STORE_NAMES) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: STORE_KEYS[name] });
        if (!db.objectStoreNames.contains("images")) db.createObjectStore("images");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  };
  const run = async <R>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<R>) => {
    const db = await open();
    return new Promise<R>((resolve, reject) => {
      const request = fn(db.transaction(store, mode).objectStore(store));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  };
  const download = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return {
    async all<T>(store: StoreName) { return (await run(store, "readonly", s => s.getAll())) as T[]; },
    async put<T>(store: StoreName, value: T) { await run(store, "readwrite", s => s.put(value)); },
    async remove(store: StoreName, key: string) { await run(store, "readwrite", s => s.delete(key)); },
    async saveImage(blob: Blob, nameHint = "") {
      const type = blob.type || "image/png";
      const file = `${uid()}.${extensionFor(type, nameHint)}`;
      await run("images", "readwrite", s => s.put(blob, file));
      return { file, size: blob.size, type };
    },
    async readImage(ref: ImageRef) { return (await run<Blob>("images", "readonly", s => s.get(ref.file) as IDBRequest<Blob>)) || new Blob([], { type: ref.type }); },
    async deleteImage(ref: ImageRef) { await run("images", "readwrite", s => s.delete(ref.file)); },
    async imageUrl(ref: ImageRef) {
      const blob = await this.readImage(ref);
      const url = URL.createObjectURL(blob);
      return { url, revoke: () => URL.revokeObjectURL(url) };
    },
    async dataLocation() { return "브라우저 개발 모드 (IndexedDB)"; },
    async openDataLocation() { /* not available in browser */ },
    async saveAs(content: Blob | string, defaultName: string) {
      download(typeof content === "string" ? new Blob([content], { type: "application/json" }) : content, defaultName);
      return true;
    },
  };
}

export const storage: Backend = isDesktop() ? createDesktopBackend() : createWebBackend();
