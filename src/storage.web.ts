import {
  emptyDesk,
  englishLibrary,
  mergeLibraries,
  validateLibrary,
  type Library,
} from "./library.ts";
let revision: string | null = null;
const status = (error: unknown) => (error as { status?: number })?.status;
async function request(method: string, body?: unknown, path = "") {
  let response: Response;
  try {
    response = await fetch("/api/notebook" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Kayıt sunucusuna ulaşılamadı. Sunucunun açık olduğunu ve bağlantını kontrol et.",
    );
  }
  if (
    !(response.headers.get("content-type") ?? "").includes("application/json")
  )
    throw new Error("Dosya kaydı için uygulamayı yerel başlatıcıyla aç.");
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(result.error ?? "Dosyaya kaydedilemedi."), {
      status: response.status,
    });
  return result;
}
export async function loadLibrary(): Promise<Library> {
  const saved = await request("GET");
  revision = saved.revision;
  if (saved.data !== null) return validateLibrary(saved.data);
  const raw = localStorage.getItem("english-desk-native-v1");
  const data =
    raw === null
      ? englishLibrary(emptyDesk())
      : validateLibrary(JSON.parse(raw));
  const result = await request("PUT", { data, revision });
  revision = result.revision;
  return validateLibrary(result.data);
}
// Saves `data`, which was made by changing `base`. When another device or
// window saved in between, the change is moved onto that newer notebook and
// saved again; the merged notebook is returned. Without a `base` there is no
// telling what was changed here, so the save is refused instead. `keepCopy`
// asks for an automatic copy of what is about to be replaced.
export async function saveLibrary(
  data: Library,
  base?: Library,
  { keepCopy = false } = {},
): Promise<Library> {
  let mine = data;
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await request("PUT", {
        data: validateLibrary(mine),
        revision,
        ...(keepCopy ? { keepCopy } : {}),
      });
      revision = result.revision;
      return mine;
    } catch (error) {
      if (status(error) !== 409 || !base || attempt === 3) throw error;
    }
    const latest = await request("GET");
    if (latest.data === null) throw new Error("Sunucudaki defter boşalmış.");
    const theirs = validateLibrary(latest.data);
    mine = validateLibrary(mergeLibraries(base, mine, theirs));
    base = theirs;
    revision = latest.revision;
  }
}

// Another device may have saved. Returns null when this copy is the newest,
// otherwise a function that switches to the newer notebook, unless something
// was saved from here while it was being fetched.
async function newerLibrary(): Promise<(() => Library | null) | null> {
  const known = revision;
  if (known === null) return null;
  const current = await request("GET", undefined, "/revision");
  if (!current.revision || current.revision === known) return null;
  const saved = await request("GET");
  if (saved.data === null) return null;
  const checked = validateLibrary(saved.data);
  return () => {
    if (revision !== known) return null;
    revision = saved.revision;
    return checked;
  };
}

const CHECK_EVERY = 15_000;
// Looks for changes made elsewhere when the page is opened again, and now and
// then while it is on screen. Being offline is not an error here.
export function watchLibrary(onNewer: (accept: () => Library | null) => void): {
  check: () => Promise<void>;
  stop: () => void;
} {
  let checking = false;
  async function check() {
    if (checking || document.visibilityState !== "visible") return;
    checking = true;
    try {
      const accept = await newerLibrary();
      if (accept) onNewer(accept);
    } catch {
    } finally {
      checking = false;
    }
  }
  const run = () => void check();
  const timer = setInterval(run, CHECK_EVERY);
  document.addEventListener("visibilitychange", run);
  window.addEventListener("focus", run);
  window.addEventListener("online", run);
  return {
    check,
    stop() {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
    },
  };
}

export const notebookRevision = () => revision;
export function acceptSavedLibrary(result: {
  data: unknown;
  revision: string;
}): Library {
  const checked = validateLibrary(result.data);
  revision = result.revision;
  return checked;
}

export type NotebookSnapshot = { id: string; createdAt: string; size: number };
export const snapshotsSupported = true;
export async function listSnapshots(): Promise<NotebookSnapshot[]> {
  let response: Response;
  try {
    response = await fetch("/api/notebook/snapshots", { cache: "no-store" });
  } catch {
    throw new Error("Yerel kayıt sunucusuna ulaşılamadı.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(result.error ?? "Otomatik kopyalar okunamadı.");
  return result.snapshots ?? [];
}
export async function restoreSnapshot(id: string): Promise<Library> {
  let response: Response;
  try {
    response = await fetch("/api/notebook/snapshots/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, revision }),
      cache: "no-store",
    });
  } catch {
    throw new Error("Yerel kayıt sunucusuna ulaşılamadı.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "Kopya geri yüklenemedi.");
  return acceptSavedLibrary(result);
}
