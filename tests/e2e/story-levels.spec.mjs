import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

test("all stories are grouped under level headings", async ({
  page,
  request,
}) => {
  const data = notebookFixture();
  const story = data.stories[0];
  data.stories = [
    ["Harbour", "B1"],
    ["Apple", "A1"],
    ["No level", ""],
    ["Bridge", "A1"],
    ["Castle", "A2"],
  ].map(([title, level]) => ({ ...story, id: title, title, level }));
  const { revision } = await (await request.get("/api/notebook")).json();
  await request.put("/api/notebook", { data: { data, revision } });
  await page.goto("/");
  await page.getByRole("tab", { name: /01.*Hikâyeler/ }).click();
  await expect(
    page.getByRole("button", { name: "Son eklenen", exact: true }),
  ).toBeVisible();

  // Reading order of the headings and the titles below them.
  const heading = (name) => page.getByRole("heading", { name, exact: true });
  const title = (name) => page.getByRole("button", { name, exact: true });
  const top = async (locator) => (await locator.boundingBox()).y;
  let previous = 0;
  for (const [level, titles] of [
    ["A1", ["Bridge", "Apple"]],
    ["A2", ["Castle"]],
    ["B1", ["Harbour"]],
    ["Seviye bekliyor", ["No level"]],
  ]) {
    const y = await top(heading(level));
    expect(y).toBeGreaterThan(previous);
    for (const name of titles) {
      previous = await top(title(name));
      expect(previous).toBeGreaterThan(y);
    }
  }
  await page.getByRole("button", { name: "A2 · 1", exact: true }).click();
  await expect(title("Castle")).toBeVisible();
  await expect(title("Apple")).toHaveCount(0);
});
