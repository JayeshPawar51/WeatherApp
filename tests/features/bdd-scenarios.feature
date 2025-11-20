# tests/features/bdd-scenarios.feature

Feature: Activity ranking by city with autocomplete suggestions
  As a user
  I want to type a city or town name and receive autocomplete suggestions
  and, after selecting a suggestion, receive a ranked list of activities for the next 7 days
  so I can plan activities based on weather.

  Background:
    Given the ranking service is configured to use Open-Meteo for weather
    And the suggestions data source contains "Paris, FR" and "Paris, TX" 


  Scenario: Successful ranking for a valid city via suggestions
    Given I type "Par"
    When the suggestions are returned and I select "Paris, FR"
    And Open-Meteo returns a valid 7-day forecast (mixed weather)
    When I request activity rankings for the chosen location
    Then the response status should be 200
    And I should receive 7 ranking entries, one per day
    And each entry should include date, activity, rank between 1 and 10, and reasoning referencing weather

  Scenario: Typing full city name returns suggestions and triggers ranking
    Given I type "Paris, FR"
    When the suggestions include "Paris, FR" and I select it
    And Open-Meteo returns clear weather for next 7 days (sunny, warm)
    When I request activity rankings
    Then the ranking should prefer outdoor activities (e.g., Outdoor Sightseeing rank > Indoor Sightseeing rank on most days)

  Scenario: Invalid city name (no suggestions) -> helpful 400
    Given I type "XyzNonExistentTown"
    And the suggestions endpoint returns an empty list
    When I try to select a suggestion "XyzNonExistentTown"
    Then the service should respond with 400 and a helpful error message explaining the city wasn't found

  Scenario: Open-Meteo returns 5xx -> graceful degradation
    Given I type "Paris, FR" and select it
    And Open-Meteo returns 502 Bad Gateway
    When I request activity rankings
    Then the service should gracefully degrade by returning 502 (or fallback) with a descriptive message

  Scenario: Open-Meteo is very slow -> timeout handling
    Given I type "Paris, FR" and select it
    And Open-Meteo response is delayed beyond client timeout
    When I request activity rankings
    Then the service should return a timeout/failure status (e.g., 504 or 503) with an explanation

  Scenario: Partial/malformed Open-Meteo data -> validation handling
    Given I select "Paris, FR"
    And Open-Meteo returns incomplete daily arrays
    When I request activity rankings
    Then the service should either:
      | behavior |
      | return 502 with explanation |
      | OR return 200 with best-effort ranking and warnings in each day's reasoning |

  Scenario: Duplicate dates in forecast -> reject response
    Given I select "Paris, FR"
    And Open-Meteo returns daily.time containing duplicate dates
    When I request activity rankings
    Then the service should detect duplicate date entries and respond with an error

  Scenario Outline: Selecting between identical-named cities uses the chosen coordinates
    Given I type "<partial>"
    When the suggestions include "<label1>" and "<label2>" and I select "<selected>"
    And Open-Meteo returns a valid 7-day forecast (mixed weather)
    When I request activity rankings for the chosen location
    Then the response status should be 200
    And the returned ranking dates should come from the chosen location (validate lat/lon used)

    Examples:
      | partial | label1    | label2    | selected   |
      | Paris   | Paris, FR | Paris, TX | Paris, FR  |
      | Paris   | Paris, FR | Paris, TX | Paris, TX  |


  Scenario: Autocomplete suggestion selection triggers ranking request (UI)
    Given the user focuses the search input and types "Par"
    When suggestions appear and the user clicks "Paris, FR"
    Then the frontend should call the ranking endpoint with the lat/lon for "Paris, FR"
