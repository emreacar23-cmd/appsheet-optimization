# Financial integrity and database migration rules

## Scope

This document defines the database-level safeguards for the independent apartment-management application. It does not authorize any connection to or modification of the legacy AppSheet / Google Sheets data.

## Payment, assessment and resident credit

- An assessment is an obligation. It is not cash income.
- A payment is money actually received. It creates exactly one positive cash-ledger entry in the incoming direction.
- An allocation applies part of a payment to an assessment. It is not a second payment and must not create a cash-ledger entry.
- The unapplied payment remainder is derived as payment amount minus the sum of its allocations. It is the apartment's available credit; it is not stored a second time in a separate credit ledger in v1.
- A payment can be partially allocated, fully allocated, or left as an advance. An allocation must never exceed the payment remainder or the assessment's unpaid remainder.
- Payment and assessment must belong to the same apartment.
- Expenses create one outgoing cash-ledger entry. Dues assessments do not.
- Payment method is metadata only; v1 maintains one cash balance, not separate cash and bank balances.

## Cancellation and re-issue

- Financial records are not hard-deleted.
- Cancelled assessments and batches remain in the database for audit purposes.
- Partial unique indexes allow a corrected active assessment/batch to be issued for a period after the previous one has been cancelled.
- A cash reversal is a new ledger entry with the same absolute amount and opposite direction. A reversal cannot itself be reversed, and one entry can have at most one reversal in v1.
- The opening balance remains unset until the administrator verifies and enters it. Never infer it from the legacy negative balance.

## Database safeguards

`prisma/schema.prisma` contains the portable Prisma model and ordinary indexes.

`prisma/constraints.sql` contains PostgreSQL-specific safeguards:
- positive monetary amounts and valid date ranges;
- cash-ledger direction and source/type consistency;
- one live batch per plan and period, and one active assessment per apartment/plan/period;
- reversal amount/direction consistency;
- payment allocation apartment matching and allocation caps.

The application must still write each payment, its cash-ledger entry, and any allocations in a single database transaction. Use idempotency keys on payment/expense/cash-entry creation. Treat a database constraint violation as a rejected operation and return a safe validation error; never silently retry a financial write with a new key.

## Migration procedure

1. Generate and review the baseline migration from the Prisma schema in a disposable development PostgreSQL database.
2. Apply the baseline migration to that disposable database.
3. Apply `prisma/constraints.sql` once to that same database.
4. Run schema validation, client generation, type checking, and integration tests against synthetic fixtures.
5. Only after review, commit the generated baseline migration and the PostgreSQL safeguards as a versioned migration.
6. Production deployment must use `prisma migrate deploy` against a newly provisioned database. Do not point migrations at the old AppSheet / Google Sheets data source.

The custom SQL file is deliberately not executed automatically by the application startup. It must be versioned and applied as a reviewed migration, not run ad hoc against an unknown database.
