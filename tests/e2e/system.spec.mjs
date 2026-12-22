import { test, expect } from "@playwright/test";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readBackupArchive } from "../../scripts/backup-archive.mjs";
import { notebookFixture, savedNotebook } from "./fixture.mjs";

const AUTO = /^english-desk-auto-\d{8}-\d{6}\.zip$/;

async function stored(request) {
  const response = await request.get("/api/system/settings");
  expect(response.ok()).toBeTruthy();
  return response.json();
}
async function seed(request) {
  const { revision } = await savedNotebook(request);
  const response = await request.put("/api/notebook", {
    data: { data: notebookFixture(), revision },
  });
  expect(response.ok()).toBeTruthy();
}
async function openPanel(page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Sistem ve gizlilik/ }).click();
  await expect(
    page.getByRole("heading", { name: "Sistem ve gizlilik", exact: true }),
  ).toBeVisible();
}

// The e2e server keeps its settings for the whole run; leave them as found so
// offline mode or a backup folder never leaks into another spec.
test.afterEach(async ({ request }) => {
  const response = await request.put("/api/system/settings", {
    data: {
      offlineMode: false,
      autoBackup: { enabled: false, folder: "" },
    },
  });
  expect(response.ok()).toBeTruthy();
});

test("offline mode is switched in the panel and kept by the server", async ({
  page,
  request,
}) => {
  await openPanel(page);
  const offline = page.getByRole("checkbox", {
    name: "İnternete hiç bağlanma",
  });
  await expect(offline).not.toBeChecked();
  // This server listens on this computer only, so no password is expected.
  await expect(
    page.getByText(/yalnızca bu bilgisayardan erişilebilir/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Oturumu kapat" })).toHaveCount(
    0,
  );

  await offline.click();
  await expect(offline).toBeChecked();
  expect((await stored(request)).offlineMode).toBe(true);
  const status = await (await request.get("/api/words/status")).json();
  expect(status.offline).toBe(true);

  await page.reload();
  await page.getByRole("button", { name: /Sistem ve gizlilik/ }).click();
  await expect(
    page.getByRole("checkbox", { name: "İnternete hiç bağlanma" }),
  ).toBeChecked();
  await page.getByRole("checkbox", { name: "İnternete hiç bağlanma" }).click();
  await expect(
    page.getByRole("checkbox", { name: "İnternete hiç bağlanma" }),
  ).not.toBeChecked();
  expect((await stored(request)).offlineMode).toBe(false);
});

test("automatic backups are scheduled and taken into a chosen folder", async ({
  page,
  request,
}) => {
  await seed(request);
  const folder = await mkdtemp(join(tmpdir(), "english-desk-auto-e2e-"));
  const list = async () =>
    (await readdir(folder)).filter((name) => AUTO.test(name));
  try {
    await openPanel(page);
    const save = page.getByRole("button", { name: "Ayarları kaydet" });
    const now = page.getByRole("button", { name: "Şimdi yedekle" });
    await expect(save).toBeDisabled();
    await expect(now).toBeDisabled();

    await page
      .getByRole("checkbox", { name: "Düzenli olarak yedek al" })
      .click();
    // A folder is required before the schedule can be saved.
    await expect(save).toBeDisabled();
    await page.getByLabel("Yedek klasörü").fill(folder);
    await page.getByRole("radio", { name: "6 saatte bir" }).click();
    await page.getByRole("radio", { name: "Son 3 yedek" }).click();
    await expect(save).toBeEnabled();
    await expect(now).toBeDisabled();
    await save.click();
    await expect(save).toBeDisabled();
    await expect(
      page.getByText("Henüz otomatik yedek alınmadı."),
    ).toBeVisible();
    expect((await stored(request)).autoBackup).toMatchObject({
      enabled: true,
      folder,
      everyHours: 6,
      keep: 3,
      includeAudio: true,
    });

    // Saving a schedule makes the server look right away; let that finish so
    // the manual backup below is not turned away as "already running".
    await expect.poll(list, { timeout: 15_000 }).toHaveLength(1);
    await expect
      .poll(async () => (await stored(request)).autoBackupStatus.running)
      .toBe(false);

    await expect(now).toBeEnabled();
    await now.click();
    await expect(
      page.getByText(/Son yedek:.*english-desk-auto-/),
    ).toBeVisible();
    const files = await list();
    expect(files.length).toBeGreaterThanOrEqual(1);
    const shown = (await stored(request)).autoBackupStatus.lastFile;
    expect(files).toContain(shown);

    // The file is an ordinary backup that holds the notebook.
    const opened = await readBackupArchive(
      join(folder, shown),
      join(folder, "unpacked"),
    );
    expect(opened.bundle.desks.en.data.stories[0].title).toBe(
      "A quiet morning",
    );
    await expect(page.getByText(/şifresiz ZIP/)).toBeVisible();
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("a folder that cannot be used is explained and nothing is saved", async ({
  page,
  request,
}) => {
  const folder = await mkdtemp(join(tmpdir(), "english-desk-auto-e2e-"));
  const file = join(folder, "not-a-folder.txt");
  await writeFile(file, "x");
  try {
    await openPanel(page);
    await page
      .getByRole("checkbox", { name: "Düzenli olarak yedek al" })
      .click();
    const save = page.getByRole("button", { name: "Ayarları kaydet" });

    await page.getByLabel("Yedek klasörü").fill("relative/folder");
    await save.click();
    await expect(page.getByRole("alert")).toContainText("tam yol olmalı");

    // A path that is a file can never be a backup folder.
    await page.getByLabel("Yedek klasörü").fill(file);
    await save.click();
    await expect(page.getByRole("alert")).toContainText("bir klasör değil");

    const after = await stored(request);
    expect(after.autoBackup.enabled).toBe(false);
    expect(after.autoBackup.folder).toBe("");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("the support report downloads without any notebook text", async ({
  page,
  request,
}) => {
  await seed(request);
  await openPanel(page);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Sorun raporunu indir" }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(
    /^english-desk-diagnostics-\d{4}-\d{2}-\d{2}\.json$/,
  );
  const text = await readFile(await file.path(), "utf8");
  const report = JSON.parse(text);
  expect(report).toBeTruthy();
  for (const secret of ["A quiet morning", "The garden is quiet", "Emma"])
    expect(text).not.toContain(secret);
});
