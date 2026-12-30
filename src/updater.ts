import { getVersion } from "@tauri-apps/api/app";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { isDesktop } from "./storage";

export type UpdateInfo = { version: string; notes: string; date?: string; handle: Update };

export async function appVersion() {
  if (!isDesktop()) return "dev";
  return await getVersion();
}

export async function findUpdate(): Promise<UpdateInfo | null> {
  if (!isDesktop()) return null;
  const update = await check();
  if (!update) return null;
  return { version: update.version, notes: update.body || "", date: update.date, handle: update };
}

export async function installUpdate(info: UpdateInfo, onProgress?: (percent: number) => void) {
  let total = 0;
  let received = 0;
  await info.handle.downloadAndInstall(event => {
    if (event.event === "Started") total = event.data.contentLength || 0;
    if (event.event === "Progress") { received += event.data.chunkLength; if (total) onProgress?.(Math.round(received / total * 100)); }
    if (event.event === "Finished") onProgress?.(100);
  });
  await relaunch();
}
