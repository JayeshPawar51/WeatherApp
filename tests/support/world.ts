// tests/support/world.ts
// Cucumber World: provides test-wide helpers, HTTP client, and nock mocks.
// Comment: Using a World centralizes shared state and mocking helpers.

import axios, { AxiosInstance } from "axios";
import { setWorldConstructor, World as CucumberWorld, IWorldOptions } from "@cucumber/cucumber";
import nock from "nock";

export class World extends CucumberWorld {
  public client: AxiosInstance;
  public lastResponse: any = null;
  public baseUrl: string;

  constructor(options: IWorldOptions) {
    super(options);
    // Default target for the app under test; can be overridden with BASE_URL env var.
    this.baseUrl = process.env.BASE_URL || "http://localhost:3000";
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 5000, // default timeout used in timeout tests
    });

    // Block real network calls to prevent accidental upstream hits during CI,
    // but allow localhost so tests can target a running local app if desired.
    nock.disableNetConnect();
    nock.enableNetConnect('127.0.0.1');
  }

  // Mock helpers for Open-Meteo
  mockOpenMeteoSuccess(payload: any) {
    // Returns a nock scope for a 200 OK response.
    return nock("https://api.open-meteo.com")
      .get(/.*/)
      .query(true)
      .reply(200, payload);
  }

  mockOpenMeteoError(status = 502, body = { error: "Bad Gateway" }) {
    return nock("https://api.open-meteo.com")
      .get(/.*/)
      .query(true)
      .reply(status, body);
  }

  mockOpenMeteoDelayed(payload: any, delayMs = 6000) {
    // Delays body to simulate slow upstream.
    return nock("https://api.open-meteo.com")
      .get(/.*/)
      .query(true)
      .delayBody(delayMs)
      .reply(200, payload);
  }

  // Mock suggestions endpoint on the app under test (if it calls internal /suggestions)
  mockSuggestion(query: string, suggestions: Array<{ id: string; label: string; lat: number; lon: number }>) {
    return nock(this.baseUrl)
      .get("/suggestions")
      .query({ q: query })
      .reply(200, suggestions);
  }

  // Clean all nock interceptors
  cleanupNock() {
    nock.cleanAll();
  }
}

setWorldConstructor(World);
