import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

const read = async (request) => (await request.get("/api/notebook")).json();
test.beforeEach(async ({ request }) => {
  const { revision } = await read(request);
  const response = await request.put("/api/notebook", {
    data: { data: notebookFixture(), revision },
  });
  expect(response.ok()).toBe(true);
});
async function addWord(page, word) {
  await page.getByRole("tab", { name: /Kelimelerim/ }).click();
  await page
    .getByRole("button", { name: "+ Kelime ekle", exact: true })
    .click();
  await page.getByLabel("İngilizce kelime veya ifade *").fill(word);
  await page.getByLabel("İlk Türkçe anlam / açıklama").fill("anlam");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(
    page.getByRole("button", { name: word, exact: true }),
  ).toBeVisible();
}

test("words added on two open devices are both saved and appear on both", async ({
  page,
  context,
  request,
}) => {
  const phone = await context.newPage();
  await Promise.all([page.goto("/"), phone.goto("/")]);
  await expect(phone.getByRole("tab", { name: /Kelimelerim/ })).toBeVisible();
  await addWord(page, "harbour");
  // The phone still shows the older notebook when it saves.
  await addWord(phone, "lantern");
  const words = (await read(request)).data.words.map((item) => item.word);
  expect(words.sort()).toEqual(["harbour", "lantern"]);
  await expect(
    phone.getByRole("button", { name: "harbour", exact: true }),
  ).toBeVisible();
  // Looking at the computer again brings the phone's word in.
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("button", { name: "lantern", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Başka cihazda yapılan değişiklikler yüklendi."),
  ).toBeVisible();
});

test("an open form survives a change that arrives from another device", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /Kelimelerim/ }).click();
  await page
    .getByRole("button", { name: "+ Kelime ekle", exact: true })
    .click();
  await page.getByLabel("İngilizce kelime veya ifade *").fill("lantern");
  const { data, revision } = await read(request);
  data.grammar.push({ id: "g", title: "Başka cihaz", body: "Not" });
  expect(
    (await request.put("/api/notebook", { data: { data, revision } })).ok(),
  ).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    page.getByText("Başka cihazda yapılan değişiklikler yüklendi."),
  ).toBeVisible();
  await expect(page.getByLabel("İngilizce kelime veya ifade *")).toHaveValue(
    "lantern",
  );
  await page.getByLabel("İlk Türkçe anlam / açıklama").fill("fener");
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect
    .poll(async () => (await read(request)).data.words.length)
    .toBe(1);
  expect((await read(request)).data.grammar).toHaveLength(1);
});
