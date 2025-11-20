// tests/support/hooks.ts
// Cucumber hooks: set timeouts and cleanup mocks between scenarios.
// Comment: Keeps each scenario isolated.

import { Before, After, AfterAll, setDefaultTimeout } from "@cucumber/cucumber";
import { World } from "./world";

setDefaultTimeout(30 * 1000); // 30s per scenario (adjust for CI)

Before(function (this: World) {
  // Reset world state before each scenario
  this.lastResponse = null;
  this.cleanupNock();
});

After(function (this: World) {
  // Ensure no leaked nock interceptors remain
  this.cleanupNock();
});

AfterAll(() => {
  // Optionally: restore network behavior. No-op here.
});
