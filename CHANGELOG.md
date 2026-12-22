# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-07

### Added

- First version of the Komoot integration, created from the Gladys JavaScript template.
- Komoot account device: last recorded tour (name, distance, duration, elevation gain, average speed) and the distance of the week, the month and the year, the tours, elevation gain and time out of the year.
- Configuration with the Komoot email and password, a refresh interval and a "Test the connection" button; the connection status tells a refused password from an unreachable Komoot.
- Scene triggers "New Komoot tour recorded" and "New Komoot tour planned", filtered by activity; the tours already seen are remembered under `/data`, so a restart fires nothing twice and misses nothing.
- Scene actions "Refresh the Komoot tours", "Get the last Komoot tour" and "Get the Komoot statistics".
- "Komoot activity" dashboard widget: totals, latest tours opening on komoot.com, refresh button.
- Manifest texts and documentation in English, French, German and Spanish; cover image drawn for Komoot.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- The template's demo devices, the Open-Meteo example driver and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/prohand/gladys-komoot/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-komoot/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-komoot/releases/tag/v1.1.0
