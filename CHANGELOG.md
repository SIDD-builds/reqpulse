# Changelog

All notable changes to this project are documented here.
This project follows [Semantic Versioning](https://semver.org/) and the [Keep a Changelog](https://keepachangelog.com/) format.

## [Unreleased]

## [1.0.0] - 2026-12-08

### Added
- `reqpulse(options)` middleware for Express and plain Node.js `http`
- Built-in `dev`, `tiny` and `json` log formats, plus custom format functions
- `X-Response-Time` header (`responseTimeHeader` option)
- Slow-request detection (`slowThreshold` option)
- `request`, `slow` and `serverError` events on `logger.events`
- `logger.stats()` and `logger.reset()` for live metrics
- `skip`, `stream`, `color` and `silent` options
- CommonJS and ES module entry points
- TypeScript type definitions
- `reqpulse` CLI demo server
- Test suite using `node:test` (Express + plain http)

[Unreleased]: https://github.com/YOUR_GITHUB_USERNAME/reqpulse/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/YOUR_GITHUB_USERNAME/reqpulse/releases/tag/v1.0.0
