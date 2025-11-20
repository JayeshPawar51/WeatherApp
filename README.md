# Activity Ranking — Deliverables

## Overview of the approach
I implemented a small, pragmatic test suite to validate the **Activity Ranking** feature end-to-end:
- **BDD Gherkin** (`tests/features/bdd-scenarios.feature`) describes happy paths, edge cases, and UI behaviour.
- **Cucumber + TypeScript** step definitions (`tests/steps/...`) exercise the API flows and assert business rules (date format, rank 1–10, reasoning content).
- **Playwright UI test** demonstrates the autocomplete selection flow — types into the input, clicks suggestion, asserts `/activity-ranking` call.

## How AI assisted
- Copilot helped into creating the project structure along with the code snippets and refactoring helped in correcting edge case.
- Assisted with structuring test .
- I reviewed and adapted the AI output to ensure consistent step text and added comments clarifying intent, assumptions, and areas to adapt.

## Omissions & trade-offs
- **Selectors** in Playwright (`#search-input`, `.suggestion-item`) are placeholders — update to match app DOM.
- **HTTP contract assumptions**: tests expect `/suggestions` and `/activity-ranking` endpoints; will need to adapt for POST/JSON body variants or header-based auth.
- **Error code semantics**: test asserts reasonable defaults (400 for invalid city, 502/503/504 for upstream issues). 

