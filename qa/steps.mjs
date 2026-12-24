import assert from "node:assert/strict";
/** Opens the header group that holds the tools, on desktop or in the phone menu. */
export async function openTools(page) {
  const menu = page.locator(".menu");
  await page.locator(".lang").waitFor();
  if (await menu.isVisible()) await menu.click();
  else await page.locator(".labs > button").click();
}
/** Confirms the demo checkout. An empty form must not get through first. */
export async function checkout(page) {
  const form = page.locator(".checkoutForm"),
    confirm = page.locator(".basketTotals button.btn");
  await form.waitFor();
  if (!(await form.locator("[name=name]").inputValue())) {
    await confirm.click();
    assert.equal(await form.locator(".fieldError").count(), 3);
    assert.ok(page.url().endsWith("/checkout"));
  }
  await form.locator("[name=name]").fill("Demo Person");
  await form.locator("[name=tel]").fill("٠٥٠٠٠٠٠٠٠٠");
  await form.locator("[name=city]").selectOption("1");
  await form.locator("[name=delivery]").last().check();
  await confirm.click();
  await page.locator(".receiptTo").waitFor();
  const stored = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  assert.ok(!/Demo Person|0500000000|٠٥٠٠٠٠٠٠٠٠/.test(stored));
}
