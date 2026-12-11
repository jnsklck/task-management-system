---
status: accepted
---

# Pause writes for PostgreSQL migrations

ProductivityPad deploys the portable app image from `main` after CI passes.
When a release needs a PostgreSQL migration, it briefly puts the service in maintenance mode, drains in-flight writes, and verifies a fresh encrypted off-platform backup before changing the schema.
This trade-off fits a single Owner who accepts brief downtime and gives us a recovery point with all committed changes before the migration.

## Consequences

- Owner, Agent, and background writes share the maintenance gate.
  The old version stays fenced until the new version is active and ready against the migrated database.
- If the attempt fails before changing the schema, the previous release can resume after the original schema is verified.
  If the schema has changed, writes stay paused until a compatible app is healthy, a safe reversal succeeds, or the pre-migration backup is restored and checked.
  Restoring an app image leaves the database schema as it is.
- Releases without pending migrations follow the normal readiness-gated deployment path.

[Deployment and monitoring decision](https://github.com/jnsklck/task-management-system/issues/29#issuecomment-7621668848) · [Backup and restore decision](https://github.com/jnsklck/task-management-system/issues/26#issuecomment-7621112545)
