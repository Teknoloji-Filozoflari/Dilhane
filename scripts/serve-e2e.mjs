import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDictionaryService } from "./dictionary.mjs";
import { createNotebookServer } from "./serve.mjs";
import { createStore } from "./notebook-store.mjs";
import { notebookFixture } from "../tests/e2e/fixture.mjs";

// Each run owns a new temporary directory, independent of data/notebook.json.
const directory = await mkdtemp(join(tmpdir(), "english-desk-e2e-"));
const port = Number(process.env.E2E_PORT) || 8082;
await createStore(directory).save(notebookFixture(), null);
const server = createNotebookServer({
  directory,
  port,
  // An answer from the internet would change cards while a test looks at them.
  lookup: createDictionaryService({
    directory: join(directory, "dictionary-cache"),
    allowNetwork: () => false,
  }),
});
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await new Promise((resolve) => server.close(resolve));
  await rm(directory, { recursive: true, force: true });
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    void close();
  });
server.once("error", async (error) => {
  console.error(error.message);
  await rm(directory, { recursive: true, force: true });
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () =>
  console.log(`E2E: http://127.0.0.1:${port}`),
);
