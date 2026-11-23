# Financial acceptance test plan

Run these scenarios only against a disposable PostgreSQL database with synthetic data. Never run them against the legacy AppSheet/Google Sheets source.

## Core scenarios

1. Create an active apartment and monthly dues plan; preview and post one assessment.
2. Record a partial payment and allocate part of it. Verify the outstanding amount decreases by exactly the allocation and cash increases by the full payment.
3. Record an unallocated payment. Verify it appears as apartment advance and cash income exactly once.
4. Attempt to allocate more than the assessment's remaining amount. Expect rejection and no partial payment, allocation, cash, or audit records.
5. Submit duplicate assessment IDs in one request. Expect validation failure.
6. Submit two concurrent payments whose combined allocation exceeds one assessment's remaining amount. At most one may consume the available remainder; the other must fail without partial records.
7. Attempt to allocate a payment to an assessment belonging to another apartment. Expect rejection.
8. Reverse an unallocated payment. Verify one opposite cash entry, REVERSED payment status, and retained audit reason.
9. Attempt to reverse the same payment twice, including concurrently. Only one reversal may exist.
10. Attempt to reverse an allocated payment. Verify it is blocked without cash or status changes.
11. Reverse an expense. Verify cash is countered once and the audit reason is retained.
12. Verify the resident API returns only the apartment attached to the authenticated resident account. Query-string tampering must not change the scope.
13. Verify residents cannot access admin finance, apartment, or statement endpoints.
14. Verify opening cash remains “Belirlenmedi” until a verified opening balance is explicitly recorded.
15. Verify cancelled/reversed records remain visible in administrative history and are not hard-deleted.

## Evidence

For each scenario, retain request/response, relevant database rows, and audit-log evidence with synthetic identifiers. Never place real resident or bank information in CI logs.
