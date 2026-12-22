import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import {
  translationFilesPresent,
  translationPaths,
  workerEnvironment,
} from "./translation-paths.mjs";
const paths = translationPaths();
const setupHint =
  "Sol menüdeki “Türkçe çeviriyi kur” bağlantısıyla kurulumu tamamla.";
let child,
  pending,
  sequence = 0,
  queue = Promise.resolve();
export function translationReady() {
  return translationFilesPresent(paths);
}
function stop(reason) {
  const active = pending;
  pending = null;
  const old = child;
  child = null;
  old?.kill();
  active?.reject(new Error(reason));
}
function start() {
  if (child) return;
  if (!existsSync(paths.python))
    throw new Error("Türkçe çeviri kurulmamış. " + setupHint);
  child = spawn(paths.python, ["-u", paths.worker], {
    cwd: paths.cwd,
    windowsHide: true,
    env: workerEnvironment(paths),
    stdio: ["pipe", "pipe", "pipe"],
  });
  const worker = child;
  // Drain diagnostics without including texts or local paths in API responses.
  worker.stderr.on("data", () => {});
  worker.on("error", () => {
    if (child === worker) stop("Çeviri servisi başlatılamadı. " + setupHint);
  });
  worker.on("exit", () => {
    if (child === worker) stop("Çeviri servisi durdu. " + setupHint);
  });
  createInterface({ input: worker.stdout }).on("line", (line) => {
    try {
      const reply = JSON.parse(line);
      if (reply.id !== pending?.id) return;
      const active = pending;
      pending = null;
      if (reply.error) active.reject(new Error(reply.error));
      else active.resolve(reply.translations);
    } catch {
      /* Ignore library diagnostics, never treat them as translations. */
    }
  });
}
// Turkish translations of texts in the given language.
export function translateTexts(texts, language = "en") {
  const operation = queue.then(
    () =>
      new Promise((resolve, reject) => {
        try {
          start();
        } catch (error) {
          reject(error);
          return;
        }
        const timer = setTimeout(
          () =>
            stop(
              "Çeviri zaman aşımına uğradı. Kart korundu; yeniden deneyebilirsin.",
            ),
          120000,
        );
        pending = {
          id: ++sequence,
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        };
        child.stdin.write(
          JSON.stringify({ id: sequence, texts, from: language }) + "\n",
          (error) => {
            if (error) stop("Çeviri servisine ulaşılamadı.");
          },
        );
      }),
  );
  queue = operation.catch(() => {});
  return operation;
}
process.on("exit", () => child?.kill());

export function stopTranslation() {
  stop("Uygulama kapatılıyor.");
}
