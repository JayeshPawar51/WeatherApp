// tests/steps/ui.steps.ts

import { Given, When, Then, BeforeAll, AfterAll, setDefaultTimeout } from "@cucumber/cucumber";
import { chromium, Browser, Page, Request } from "@playwright";
import assert from "assert";

setDefaultTimeout(60 * 1000); // allow up to 60s per scenario for UI interactions

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

// Module-scoped Playwright objects reused across steps in a scenario
let browser: Browser;
let page: Page;
let rankingRequest: Request | null = null;

// Launch browser once before all UI scenarios
BeforeAll(async function () {
  browser = await chromium.launch({ headless: true });
});

// Close browser after all UI scenarios
AfterAll(async function () {
  if (browser) await browser.close();
});

// Helper to ensure page is created per scenario
async function ensurePage() {
  if (!page || page.isClosed()) {
    const context = await browser.newContext();
    page = await context.newPage();
    rankingRequest = null;
  }
}

/*
  Step: Given the user focuses the search input and types "Par"
  - Sets up request route intercepts for /suggestions and /activity-ranking
  - Navigates to BASE_URL and types into search input
  - Keeps the responses mocked and captures the ranking request when fired
*/
Given('the user focuses the search input and types {string}', async function (query: string) {
  await ensurePage();

  // Intercept suggestions and return mocked list based on query string
  await page.route('**/suggestions**', async (route) => {
    const url = new URL(route.request().url());
    const q = url.searchParams.get('q') || '';
    const suggestions = q.length > 0 ? [
      { id: 'paris-fr', label: 'Paris, FR', lat: 48.8566, lon: 2.3522 },
      { id: 'paris-tx', label: 'Paris, TX', lat: 33.6609, lon: -95.5555 },
    ] : [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(suggestions),
    });
  });

  // Capture the activity-ranking request (but still fulfill with a mock)
  await page.route('**/activity-ranking**', async (route, request) => {
    rankingRequest = request;
    // respond with minimal ranking so UI can render if necessary
    const mockRanking = [
      { date: '2025-11-21', activity: 'Outdoor Sightseeing', rank: 2, reasoning: 'Clear and warm' },
      { date: '2025-11-22', activity: 'Indoor Sightseeing', rank: 7, reasoning: 'Light rain expected' }
    ];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockRanking),
    });
  });

  // Navigate to app and interact with search input
  await page.goto(BASE_URL);
  // TODO: update selector to match your app's search input
  const SEARCH_INPUT_SELECTOR = '#search-input';
  await page.waitForSelector(SEARCH_INPUT_SELECTOR, { timeout: 5000 });
  await page.fill(SEARCH_INPUT_SELECTOR, query);
});

/*
  Step: When suggestions appear and the user clicks "Paris, FR"
  - Waits for a suggestion element containing the text and clicks it
*/
When('suggestions appear and the user clicks {string}', async function (label: string) {
  // TODO: update selector to match your app's suggestion items
  const SUGGESTION_ITEM_SELECTOR = '.suggestion-item';

  // Find suggestion and click it
  const suggestion = page.locator(SUGGESTION_ITEM_SELECTOR, { hasText: label }).first();
  await suggestion.waitFor({ state: 'visible', timeout: 5000 });
  await suggestion.click();

  // small delay to let frontend fire the ranking request
  await page.waitForTimeout(200);
});

/*
  Step: Then the frontend should call the ranking endpoint with the lat/lon for "Paris, FR"
  - Asserts that the captured ranking request exists and contains expected lat/lon params
*/
Then('the frontend should call the ranking endpoint with the lat/lon for {string}', async function (label: string) {
  // verify ranking request captured
  assert(rankingRequest, "Expected frontend to call /activity-ranking but no request was captured");

  const url = new URL(rankingRequest!.url());
  const latParam = url.searchParams.get('lat');
  const lonParam = url.searchParams.get('lon');
  assert(latParam && lonParam, "Expected lat and lon query params in /activity-ranking request");

  const lat = parseFloat(latParam);
  const lon = parseFloat(lonParam);
  

  // Expected coordinates for Paris, FR
  const expectedLat = 48.8566;
  const expectedLon = 2.3522;

  assert(Math.abs(lat - expectedLat) < 0.0005, `Latitude mismatch: expected ~${expectedLat}, got ${lat}`);
  assert(Math.abs(lon - expectedLon) < 0.0005, `Longitude mismatch: expected ~${expectedLon}, got ${lon}`);
});
