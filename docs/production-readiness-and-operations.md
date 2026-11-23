# Production readiness and operations

## Current status

The application source and Prisma data model are in the feature branch. A production database, production secrets, a reviewed initial Prisma migration, and a deployed service do not yet exist. CI validates source and build; it does not provision infrastructure or migrate a database.

Do not connect this application to the legacy AppSheet / Google Sheets data source. Do not import legacy records. Do not set an opening cash balance until the administrator has independently verified it.

## Runtime requirements

- Node.js 22 LTS
- PostgreSQL (a currently supported release)
- `DATABASE_URL`: private PostgreSQL connection string
- `SESSION_SECRET`: cryptographically random secret, at least 32 characters
- `ADMIN_SETUP_TOKEN`: high-entropy one-time bootstrap token; remove it after the first administrator is created

Use HTTPS. Keep PostgreSQL private; do not expose port 5432 publicly. Store secrets in the hosting provider's secret manager, never in Git. Use separate database credentials for runtime and migrations where practical.

## First database setup — pending

1. Provision a new, empty PostgreSQL database. Never point initialization commands at the legacy AppSheet source or a database with unrelated data.
2. Set `DATABASE_URL` to that empty database on a controlled development workstation.
3. Generate and validate the initial migration:
   ```bash
   npm install
   npm run db:generate
   npm run db:validate
   npx prisma migrate dev --name init
   ```
4. Review the generated SQL migration. Commit the complete `prisma/migrations/` directory to this feature branch.
5. Apply `prisma/constraints.sql` exactly once after the initial migration. It adds PostgreSQL checks, partial unique indexes, and triggers not expressible in Prisma. Verify each constraint and trigger in PostgreSQL.
6. For production, use `npm run db:deploy`, never `migrate dev`.
7. Run the financial acceptance test plan against a disposable database before production setup.

The initial migration is deliberately not fabricated. It must be generated from the checked schema using Prisma and reviewed before use.

## CI and health checks

GitHub Actions runs dependency installation, Prisma client generation, schema validation, TypeScript, ESLint, and a Next.js production build. CI uses a dummy PostgreSQL URL and must never receive production secrets.

The health endpoint runs `SELECT 1`. HTTP 200 confirms that PostgreSQL answered that query; it does not prove that migrations, custom constraints, or business workflows are correct.

A green build is not a substitute for database integration, access-control, concurrency, browser acceptance, or backup-restore testing.

## Backup

Use encrypted backups stored away from the application server. Example custom-format backup:

```bash
pg_dump --format=custom --no-owner --no-acl --file="apartment-management-$(date -u +%Y%m%dT%H%M%SZ).dump" "$DATABASE_URL"
```

Verify that the backup file exists, record its size and timestamp, and transfer it to encrypted off-server storage. Restrict access to backup files and encryption keys separately. Agree a retention period before production.

## Restore rehearsal

Restore into a new isolated database, never over the only production copy:

```bash
createdb apartment_management_restore_test
pg_restore --clean --if-exists --no-owner --dbname=apartment_management_restore_test backup.dump
```

Check table counts, authentication, apartment isolation, payment allocations, cash ledger totals, and audit logs. Record restore duration and outcome. A backup is not proven until a restore succeeds.

## Deployment checklist

- [ ] Initial Prisma migration generated, reviewed, committed, and applied to a disposable database
- [ ] `prisma/constraints.sql` applied once and verified
- [ ] CI green on the exact deployment commit
- [ ] HTTPS and private database networking verified
- [ ] Production secrets stored outside Git
- [ ] First administrator bootstrapped; one-time token removed
- [ ] Admin and resident authorization smoke tests passed
- [ ] Financial acceptance tests passed
- [ ] Backup and isolated restore rehearsal passed
- [ ] No legacy AppSheet/Sheets data imported or modified
- [ ] Opening cash remains unset until independently verified
- [ ] Administrator explicitly approves cutover
