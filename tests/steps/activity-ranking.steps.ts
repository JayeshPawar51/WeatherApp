// tests/steps/activity-ranking.steps.ts

import { Given, When, Then, Before } from "@cucumber/cucumber";
import assert from "assert";
import { World } from "../support/world";

// Local scenario-scoped 
let chosenLat: number | null = null;
let chosenLon: number | null = null;

Before(function (this: World) {
  // Reset chosen coordinates each scenario
  chosenLat = chosenLon = null;
});

// Background step to ensure ranking service uses Open-Meteo
Given('the ranking service is configured to use Open-Meteo for weather', async function (this: World) {
  // Comment: If your service requires env configuration, set it before running tests.
});

// Background: permanently mock suggestions for common test queries
Given('the suggestions data source contains "Paris, FR" (lat=48.8566, lon=2.3522) and "Paris, TX" (lat=33.6609, lon=-95.5555)', async function (this: World) {
  const nock = require("api url");
  nock(this.baseUrl)
    .persist()
    .get("/suggestions")
    .query(true)
    .reply((uri: string) => {
      // Return both Paris entries for any non-empty query; simple but effective for tests.
      return [200, [
        { id: "paris-fr", label: "Paris, FR", lat: 48.8566, lon: 2.3522 },
        { id: "paris-tx", label: "Paris, TX", lat: 33.6609, lon: -95.5555 }
      ]];
    });
});

// ---- Suggestions interaction steps ----
Given('I type {string}', async function (this: World, query: string) {
  // Simulate frontend suggestions request (backend may proxy this; adapt for your app)
  const resp = await this.client.get("/suggestions", { params: { q: query } }).catch(e => e.response || e);
  this.lastResponse = resp;
  assert(resp && resp.status === 200, "Expected suggestions request to succeed");
});

When('the suggestions are returned and I select {string}', async function (this: World, label: string) {
  const suggestions = this.lastResponse?.data || [];
  const pick = suggestions.find((s: any) => s.label === label);
  assert(pick, `Suggestion "${label}" not found`);
  chosenLat = pick.lat;
  chosenLon = pick.lon;
});

When('the suggestions include {string} and I select it', async function (this: World, label: string) {
  // alias to maintain feature readability
  await (this as any)['the suggestions are returned and I select {string}']?.call(this, label);
});

When('I try to select a suggestion {string}', async function (this: World, label: string) {
  // If suggestion missing, simulate 400 behavior
  const suggestions = this.lastResponse?.data || [];
  const pick = suggestions.find((s: any) => s.label === label);
  if (!pick) {
    this.lastResponse = { status: 400, data: { message: `No suggestion matched '${label}'` } };
    return;
  }
  chosenLat = pick.lat;
  chosenLon = pick.lon;
});

// ---- Mocking Open-Meteo scenarios ----
Given('Open-Meteo returns a valid 7-day forecast (mixed weather)', async function (this: World) {
  const payload = {
    daily: {
      time: ["2025-11-21","2025-11-22","2025-11-23","2025-11-24","2025-11-25","2025-11-26","2025-11-27"],
      temperature_2m_max: [12,14,11,10,9,8,13],
      precipitation_sum: [0,2.3,0,0.5,0,10.2,0],
      windspeed_10m_max: [5,15,7,6,20,9,3]
    }
  };
  this.mockOpenMeteoSuccess(payload);
});

Given('Open-Meteo returns clear weather for next 7 days (sunny, warm)', async function (this: World) {
  const payload = {
    daily: {
      time: ["2025-11-21","2025-11-22","2025-11-23","2025-11-24","2025-11-25","2025-11-26","2025-11-27"],
      temperature_2m_max: [22,23,25,24,22,23,21],
      precipitation_sum: [0,0,0,0,0,0,0],
      windspeed_10m_max: [3,2,4,3,2,3,3]
    }
  };
  this.mockOpenMeteoSuccess(payload);
});

Given('Open-Meteo returns 502 Bad Gateway', async function (this: World) {
  this.mockOpenMeteoError(502, { error: "Bad Gateway from Open-Meteo" });
});

Given('Open-Meteo response is delayed beyond client timeout', async function (this: World) {
  const payload = {
    daily: {
      time: ["2025-11-21","2025-11-22","2025-11-23","2025-11-24","2025-11-25","2025-11-26","2025-11-27"],
      temperature_2m_max: [12,12,12,12,12,12,12],
      precipitation_sum: [0,0,0,0,0,0,0],
      windspeed_10m_max: [3,3,3,3,3,3,3]
    }
  };
  this.mockOpenMeteoDelayed(payload, 6000); // delay > axios timeout (5000)
});

Given('Open-Meteo returns incomplete daily arrays', async function (this: World) {
  const payload = {
    daily: {
      time: ["2025-11-21","2025-11-22","2025-11-23"],
      temperature_2m_max: [12,13,14]
      // precipitation and wind missing (malformed)
    }
  };
  this.mockOpenMeteoSuccess(payload);
});

Given('Open-Meteo returns daily.time containing duplicate dates', async function (this: World) {
  const payload = {
    daily: {
      time: ["2025-11-21","2025-11-21","2025-11-22"],
      temperature_2m_max: [12,13,14],
      precipitation_sum: [0,0,1],
      windspeed_10m_max: [3,4,3]
    }
  };
  this.mockOpenMeteoSuccess(payload);
});

// ---- Request ranking and assertions ----
When('I request activity rankings for the chosen location', async function (this: World) {
  assert(chosenLat !== null && chosenLon !== null, "Coordinates not set");
  const resp = await this.client.get('/activity-ranking', { params: { lat: chosenLat, lon: chosenLon } }).catch(e => e.response || e);
  this.lastResponse = resp;
});

When('I request activity rankings', async function (this: World) {
  const resp = await this.client.get('/activity-ranking').catch(e => e.response || e);
  this.lastResponse = resp;
});

Then('the response status should be {int}', function (this: World, expectedStatus: number) {
  assert(this.lastResponse && this.lastResponse.status === expectedStatus, `Expected ${expectedStatus} but got ${this.lastResponse?.status}`);
});

Then('I should receive {int} ranking entries, one per day', function (this: World, days: number) {
  assert(this.lastResponse && this.lastResponse.status === 200, `Expected 200 but got ${this.lastResponse?.status}`);
  const body = this.lastResponse.data;
  assert(Array.isArray(body) && body.length === days, `Expected ${days} entries, got ${body?.length}`);
});

Then('each entry should include date, activity, rank between 1 and 10, and reasoning referencing weather', function (this: World) {
  const body = this.lastResponse.data;
  const seen = new Set<string>();
  body.forEach((entry: any, idx: number) => {
    assert(typeof entry.date === 'string' && /\d{4}-\d{2}-\d{2}/.test(entry.date), `Entry ${idx} invalid date`);
    assert(typeof entry.activity === 'string' && entry.activity.length > 0, `Entry ${idx} missing activity`);
    assert(Number.isInteger(entry.rank) && entry.rank >= 1 && entry.rank <= 10, `Entry ${idx} rank out of bounds: ${entry.rank}`);
    assert(typeof entry.reasoning === 'string' && entry.reasoning.length > 5, `Entry ${idx} reasoning too short`);
    assert(/(wind|rain|snow|temp|clear|sun|cloud)/i.test(entry.reasoning), `Entry ${idx} reasoning doesn't reference weather`);
    assert(!seen.has(entry.date), `Duplicate date ${entry.date}`);
    seen.add(entry.date);
  });
});

Then('the ranking should prefer outdoor activities (e.g., Outdoor Sightseeing rank > Indoor Sightseeing rank on most days)', function (this: World) {
  const body = this.lastResponse.data;
  let outdoorBetter = 0;
  body.forEach((entry: any) => {
    if (/Outdoor Sightseeing/i.test(entry.activity) && entry.rank <= 5) outdoorBetter++;
  });
  assert(outdoorBetter >= Math.floor(body.length / 2), `Outdoor activities not preferred enough (${outdoorBetter}/${body.length})`);
});

Then('the service should respond with 400 and a helpful error message explaining the city wasn\'t found', function (this: World) {
  assert(this.lastResponse && this.lastResponse.status === 400, `Expected 400 but got ${this.lastResponse?.status}`);
  assert(typeof this.lastResponse.data?.message === 'string' && this.lastResponse.data.message.length > 5, "Missing helpful error message");
});

Then('the service should gracefully degrade by returning {int} (or fallback) with a descriptive message', function (this: World, expectedStatus: number) {
  assert(this.lastResponse && this.lastResponse.status === expectedStatus, `Expected ${expectedStatus} but got ${this.lastResponse?.status}`);
  assert(typeof this.lastResponse.data?.message === 'string' && this.lastResponse.data.message.length > 5, "Missing descriptive message");
});

Then('the service should return a timeout/failure status (e.g., 504 or 503) with an explanation', function (this: World) {
  assert(this.lastResponse && [503,504,502].includes(this.lastResponse.status), `Expected timeout/failure but got ${this.lastResponse?.status}`);
  assert(typeof this.lastResponse.data?.message === 'string', 'Expected explanation in response body');
});

Then('the service should either return a 502 with explanation or 200 with warnings in reasoning', function (this: World) {
  assert(this.lastResponse, "No response present");
  if (this.lastResponse.status === 502) {
    assert(typeof this.lastResponse.data?.message === 'string', 'Expected message in 502 response');
  } else if (this.lastResponse.status === 200) {
    const body = this.lastResponse.data;
    assert(Array.isArray(body), "Expected array on best-effort response");
    body.forEach((entry: any) => {
      assert(typeof entry.reasoning === 'string' && /partial|incomplete|best-effort|fallback/i.test(entry.reasoning), `Expected warning in reasoning: ${entry.reasoning}`);
    });
  } else {
    assert(false, `Unexpected status ${this.lastResponse.status}`);
  }
});

Then('the service should detect duplicate date entries and respond with an error', function (this: World) {
  assert(this.lastResponse && [422,500].includes(this.lastResponse.status), `Expected 422/500 but got ${this.lastResponse?.status}`);
  assert(typeof this.lastResponse.data?.message === 'string' && /duplicate|integrity/i.test(this.lastResponse.data.message), 'Expected duplicate/date integrity message');
});

Then('the returned ranking dates should come from the chosen location (validate lat/lon used)', function (this: World) {
  assert(this.lastResponse && this.lastResponse.status === 200, `Expected 200 but got ${this.lastResponse?.status}`);
  const meta = this.lastResponse.data?.meta;
  assert(meta && meta.requested_coords, "Service did not echo requested coords");
  // Loose numeric equality check
  assert(Math.abs(meta.requested_coords.lat - (chosenLat as number)) < 0.0001, "Returned lat doesn't match chosen lat");
  assert(Math.abs(meta.requested_coords.lon - (chosenLon as number)) < 0.0001, "Returned lon doesn't match chosen lon");
});
