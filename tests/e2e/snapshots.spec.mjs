import { test, expect } from "@playwright/test";
import { notebookFixture } from "./fixture.mjs";

async function state(request) {
  const response = await request.get("/api/notebook");
  expect(response.ok()).toBeTruthy();
  return response.json();
}
async function put(request, data) {
  const { revision } = await state(request);
  const response = await request.put("/api/notebook", {
    data: { data, revision },
  });
  expect(response.ok()).toBeTruthy();
}

test("an automatic copy can be restored after a confirmation", async ({
  page,
  request,
}) => {
  const original = notebookFixture();
  await put(request, original);
  await put(request, { ...original, words: [] });
  await page.goto("/");
  const open = page.getByRole("button", { name: /Otomatik kopyalar/ });
  await open.click();
  await expect(page.getByText(/Son 50 kopya/)).toBeVisible();
  await page.getByRole("button", { name: "Bu kopyaya dön" }).first().click();
  await page.getByRole("button", { name: "Eminim, bu kopyaya dön" }).click();
  await expect(page.getByText(/otomatik kopyaya döndü/)).toBeVisible();
  const restored = await state(request);
  expect(restored.data.words.length).toBe(original.words.length);
});
