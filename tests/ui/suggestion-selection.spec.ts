// tests/ui/suggestion-selection.spec.ts
// Playwright test: types into search, clicks suggestion, asserts frontend called /activity-ranking with expected lat/lon.
// Comment: Adjust selectors to match your app.

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

test('typing and selecting a suggestion triggers /activity-ranking with lat/lon', async ({ page }) => {
  // Intercept suggestions and respond with mocked list based on query
  await page.route('**/suggestions**', async (route) => {
    const url = new URL(route.request().url());
    const q = url.searchParams.get('q') || '';
    const suggestions = q.length > 0 ? [
      { id: 'paris-fr', label: 'Paris, FR', lat: 48.8566, lon: 2.3522 },
      { id: 'paris-tx', label: 'Paris, TX', lat: 33.6609, lon: -95.5555 },
    ] : [];
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(suggestions) });
  });

  // Capture activity-ranking request
  let rankingRequest: any = null;
  await page.route('**/activity-ranking**', async (route, request) => {
    rankingRequest = request;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
  });

  await page.goto(BASE_URL);

  // TODO: Update selector values to match your app's DOM
  const SEARCH_INPUT_SELECTOR = '#search-input';         // change as needed
  const SUGGESTION_ITEM_SELECTOR = '.suggestion-item';   // change as needed

  // Ensure input visible, then type partial query to trigger suggestions
  await page.waitForSelector(SEARCH_INPUT_SELECTOR, { timeout: 5000 });
  await page.fill(SEARCH_INPUT_SELECTOR, 'Par');

  // Wait for suggestion and click it
  const parisSuggestion = page.locator(SUGGESTION_ITEM_SELECTOR, { hasText: 'Paris, FR' }).first();
  await expect(parisSuggestion).toBeVisible({ timeout: 5000 });
  await parisSuggestion.click();

  // small wait for network request to fire
  await page.waitForTimeout(200);

  // Assertions: ranking request fired and contains expected lat/lon
  expect(rankingRequest).not.toBeNull();
  const url = new URL(rankingRequest.url());
  const lat = parseFloat(url.searchParams.get('lat') || '0');
  const lon = parseFloat(url.searchParams.get('lon') || '0');

  expect(Math.abs(lat - 48.8566)).toBeLessThan(0.0002);
  expect(Math.abs(lon - 2.3522)).toBeLessThan(0.0002);
});
