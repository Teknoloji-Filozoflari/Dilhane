import { test, expect } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNotebookServer } from "../../scripts/serve.mjs";
import { createStore } from "../../scripts/notebook-store.mjs";
import { notebookFixture } from "./fixture.mjs";

const TOKEN = "open sesame 2026";

// A second, password-protected copy of the app on its own port and folder.
async function startProtected() {
  const directory = await mkdtemp(join(tmpdir(), "english-desk-e2e-access-"));
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  const store = createStore(directory);
  await store.save(notebookFixture(), null);
  store.close();
  const server = createNotebookServer({
    directory,
    port,
    origins: [origin],
    accessToken: TOKEN,
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    origin,
    async stop() {
      // The browser may hold a connection it has not used yet.
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
      await rm(directory, { recursive: true, force: true });
    },
  };
}

let app;
test.beforeEach(async () => {
  app = await startProtected();
});
test.afterEach(async () => {
  await app.stop();
});

test("a protected app shows only a password page until the right password is typed", async ({
  page,
  context,
}) => {
  await page.goto(app.origin + "/");
  await expect(
    page.getByRole("heading", { name: "English Desk" }),
  ).toBeVisible();
  await expect(page.getByText("Bu defter parolayla korunuyor.")).toBeVisible();
  // Nothing of the notebook is in the page before signing in.
  await expect(page.getByText("A quiet morning")).toHaveCount(0);
  expect((await page.request.get(app.origin + "/api/notebook")).status()).toBe(
    401,
  );

  await page.getByLabel("Erişim parolası").fill("wrong password");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("alert")).toHaveText("Parola yanlış.");

  await page.getByLabel("Erişim parolası").fill(TOKEN);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("tab", { name: /01.*Hikâyeler/ })).toBeVisible();
  await page.getByRole("tab", { name: /01.*Hikâyeler/ }).click();
  await expect(
    page.getByRole("button", { name: "A quiet morning", exact: true }),
  ).toBeVisible();

  // The cookie is invisible to scripts and the session survives a reload.
  expect(await page.evaluate(() => document.cookie)).toBe("");
  const [cookie] = (await context.cookies(app.origin)).filter((item) =>
    item.name.startsWith("english_desk_session_"),
  );
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict" });
  await page.reload();
  await expect(page.getByRole("tab", { name: /01.*Hikâyeler/ })).toBeVisible();
});

test("an expired session sends the page back to the password page", async ({
  page,
  context,
}) => {
  await page.goto(app.origin + "/");
  await page.getByLabel("Erişim parolası").fill(TOKEN);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await expect(page.getByRole("tab", { name: /01.*Hikâyeler/ })).toBeVisible();

  await context.clearCookies();
  // Any request the app makes now meets a 401, and the page reloads itself.
  // The reload may come before evaluate() has answered.
  await page
    .evaluate(() => void fetch("/api/words/status"))
    .catch((error) => expect(String(error)).toMatch(/navigation/));
  await expect(page.getByLabel("Erişim parolası")).toBeVisible();
});
