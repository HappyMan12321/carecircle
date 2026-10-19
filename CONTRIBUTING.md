# Contributing

Use Node 24 and `npm ci`. Create a feature branch, use fictional data, and run formatting, lint, types, units, database integration tests, Playwright and the production build before opening a PR. Significant changes go through PR review; never commit `.env` files or test artifacts.

Keep UI, validation, services, database authorization and external providers separate. Add regression tests for permission or business-rule changes, including deny cases. Do not introduce production service-role reads. Add forward-only migrations after the initial migration has been applied; document rollout order and rollback implications.

Require CI and reviews on protected main. Preview deployments should use separate Supabase data. Production deploys follow successful main CI, with reviewed migrations applied beforehand. Do not run the live test suite against production.
