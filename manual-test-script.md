# Manual Test Script — Activity Ranking (Autocomplete + Weather)
Manual verification for Activity Ranking feature: the UI autocomplete and the API that returns a 7-day activity ranking based on Open-Meteo weather data.

## Preconditions
- Frontend app running at `BASE_URL`.
- Backend ranking service running and reachable by frontend at same host or via configured proxy.

## Test data
- Valid: `Paris, FR` → lat=48.8566, lon=2.3522
- Alternate: `Paris, TX` → lat=33.6609, lon=-95.5555
- Invalid: `XyzNonExistentTown`

---

## Test 1 — Autocomplete suggestions appear as user types
**Steps**
1. Open app frontend.
2. Focus search input and type `Par`.
3. Observe dropdown of suggestions.

**Expected**
- Dropdown appears.
- Suggestions include `Paris, FR` and `Paris, TX`.
- Network: `GET /suggestions?q=Par`.

**Comment:** Verifies frontend calls suggestions endpoint on typing and renders results.

---

## Test 2 — Selecting suggestion triggers ranking request
**Steps**
1. Type `Par` → select `Paris, FR`.
2. Observe network calls.

**Expected**
- Frontend calls `/activity-ranking?lat=48.8566&lon=2.3522` (method may be GET or POST; validate accordingly).
- UI displays 7-day ranking with date, activity, rank (1–10), reasoning.

**Comment:** Confirms selection flows from autocomplete to ranking retrieval.

---

## Test 3 — Successful ranking (API)
**Steps**
1. Call `GET /activity-ranking?lat=48.8566&lon=2.3522` via Postman.
2. Inspect response.

**Expected**
- HTTP 200.
- JSON array of 7 objects.
- Each object: `{ date: "YYYY-MM-DD", activity: string, rank: 1..10, reasoning: string }`.

**Comment:** Validates API contract and data integrity.

---

## Test 4 — Invalid city -> helpful 400
**Steps**
1. Type `XyzNonExistentTown`.
2. Attempt to select or submit.

**Expected**
- No suggestions OR
- API returns 400 with JSON `{ message: "City not found" }`.
- Frontend shows friendly message: "City not found — try another."

**Comment:** Ensures graceful UX for unknown queries.

---

## Test 5 — Upstream Open-Meteo 5xx -> graceful degrade
**Steps**
1. Simulate Open-Meteo returning 502 (mock or dev mode).
2. Request ranking for `Paris, FR`.

**Expected**
- Service responds with 502/503 (or returns 200 with fallback + warning).
- Response contains `message` explaining degraded state.

**Comment:** Ensures service handles upstream failures predictably.

---

## Test 6 — Slow upstream -> timeout handling
**Steps**
1. Simulate slow Open-Meteo (delay > configured timeout).
2. Request ranking.

**Expected**
- Service returns 504 (or 503) with timeout explanation.
- Frontend displays timeout message.

**Comment:** Tests resiliency and UX when upstream is slow.

---

## Test 7 — Malformed/partial Open-Meteo data
**Steps**
1. Mock Open-Meteo missing precipitation or wind arrays.
2. Request ranking.

**Expected**
- Either 502 with explanation OR 200 with best-effort ranking and "partial data" warnings in `reasoning`.

**Comment:** Validate robustness of parsing and explicit warnings for uncertain data.

---

## Test 8 — Duplicate dates in forecast
**Steps**
1. Mock Open-Meteo with duplicate `daily.time` entries.
2. Request ranking.

**Expected**
- Service detects duplicates and returns 422/500 with an integrity error message.

**Comment:** Ensures service validates upstream data correctness.

