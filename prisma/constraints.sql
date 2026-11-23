-- PostgreSQL integrity constraints not expressible in Prisma schema.
-- Apply after the initial Prisma migration. Safe for an empty database.
-- Financial writes must still run in a single database transaction.

ALTER TABLE "dues_plans"
  ADD CONSTRAINT "dues_plans_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "dues_plans_effective_range_valid"
    CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from"),
  ADD CONSTRAINT "dues_plans_due_day_valid"
    CHECK ("due_day" IS NULL OR "due_day" BETWEEN 1 AND 31);

ALTER TABLE "assessment_batches"
  ADD CONSTRAINT "assessment_batches_counts_nonnegative"
    CHECK ("eligible_count" >= 0 AND "exempt_count" >= 0),
  ADD CONSTRAINT "assessment_batches_total_nonnegative"
    CHECK ("total_amount" >= 0),
  ADD CONSTRAINT "assessment_batches_period_nonempty"
    CHECK (length(trim("period_key")) > 0);

-- A cancelled batch/assessment must not block a later corrected re-issue.
CREATE UNIQUE INDEX "assessment_batches_one_live_period"
  ON "assessment_batches" ("dues_plan_id", "period_key")
  WHERE "status" <> 'CANCELLED';

CREATE UNIQUE INDEX "assessments_one_live_apartment_plan_period"
  ON "assessments" ("apartment_id", "dues_plan_id", "period_key")
  WHERE "status" = 'ACTIVE';

ALTER TABLE "assessments"
  ADD CONSTRAINT "assessments_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "assessments_period_nonempty"
    CHECK (length(trim("period_key")) > 0);

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "payment_allocations"
  ADD CONSTRAINT "payment_allocations_amount_positive" CHECK ("amount" > 0);

-- Prevent duplicate allocation rows for the same payment/debt pair.
CREATE UNIQUE INDEX "payment_allocations_payment_assessment_unique"
  ON "payment_allocations" ("payment_id", "assessment_id");

ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_amount_positive" CHECK ("amount" > 0);

-- A cash entry can have at most one reversal, even under concurrent requests.
CREATE UNIQUE INDEX "cash_ledger_one_reversal_per_entry"
  ON "cash_ledger" ("reversal_of_id") WHERE "reversal_of_id" IS NOT NULL;

ALTER TABLE "cash_ledger"
  ADD CONSTRAINT "cash_ledger_direction_valid" CHECK ("direction" IN (-1, 1)),
  ADD CONSTRAINT "cash_ledger_amount_positive" CHECK ("amount" > 0),
  ADD CONSTRAINT "cash_ledger_source_matches_type" CHECK (
    ("entry_type" = 'PAYMENT' AND "payment_id" IS NOT NULL AND "expense_id" IS NULL AND "reversal_of_id" IS NULL)
    OR ("entry_type" = 'EXPENSE' AND "payment_id" IS NULL AND "expense_id" IS NOT NULL AND "reversal_of_id" IS NULL)
    OR ("entry_type" = 'REVERSAL' AND "payment_id" IS NULL AND "expense_id" IS NULL AND "reversal_of_id" IS NOT NULL)
    OR ("entry_type" IN ('OPENING_BALANCE', 'ADJUSTMENT') AND "payment_id" IS NULL AND "expense_id" IS NULL AND "reversal_of_id" IS NULL)
  );

ALTER TABLE "apartment_people"
  ADD CONSTRAINT "apartment_people_valid_range"
    CHECK ("valid_to" IS NULL OR "valid_to" >= "valid_from");

ALTER TABLE "attachments"
  ADD CONSTRAINT "attachments_file_size_positive" CHECK ("file_size_bytes" > 0);

-- Reversals are append-only counter-entries: exact same amount, opposite direction.
CREATE OR REPLACE FUNCTION enforce_cash_reversal_consistency()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE original_entry "cash_ledger"%ROWTYPE;
BEGIN
  IF NEW."entry_type" = 'REVERSAL' THEN
    SELECT * INTO original_entry
      FROM "cash_ledger"
      WHERE "id" = NEW."reversal_of_id"
      FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reversal target does not exist';
    END IF;
    IF original_entry."entry_type" = 'REVERSAL' THEN
      RAISE EXCEPTION 'A reversal cannot reverse another reversal';
    END IF;
    IF NEW."amount" <> original_entry."amount"
       OR NEW."direction" <> -original_entry."direction" THEN
      RAISE EXCEPTION 'Reversal must have the same amount and opposite direction';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "cash_ledger"
      WHERE "reversal_of_id" = NEW."reversal_of_id"
    ) THEN
      RAISE EXCEPTION 'Cash entry has already been reversed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "cash_ledger_reversal_guard"
BEFORE INSERT OR UPDATE ON "cash_ledger"
FOR EACH ROW EXECUTE FUNCTION enforce_cash_reversal_consistency();

-- Keep allocations within both the received payment and the assessed debt.
-- Parent rows are locked so concurrent allocation attempts serialize.
CREATE OR REPLACE FUNCTION enforce_payment_allocation_limits()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  payment_total numeric(14,2);
  payment_allocated numeric(14,2);
  assessment_total numeric(14,2);
  assessment_allocated numeric(14,2);
  payment_apartment uuid;
  assessment_apartment uuid;
BEGIN
  SELECT "amount", "apartment_id"
    INTO payment_total, payment_apartment
    FROM "payments" WHERE "id" = NEW."payment_id" FOR UPDATE;
  SELECT "amount", "apartment_id"
    INTO assessment_total, assessment_apartment
    FROM "assessments" WHERE "id" = NEW."assessment_id" FOR UPDATE;

  IF payment_total IS NULL OR assessment_total IS NULL THEN
    RAISE EXCEPTION 'Payment or assessment not found';
  END IF;
  IF payment_apartment <> assessment_apartment THEN
    RAISE EXCEPTION 'Payment and assessment must belong to the same apartment';
  END IF;

  SELECT COALESCE(SUM("amount"), 0) INTO payment_allocated
    FROM "payment_allocations"
    WHERE "payment_id" = NEW."payment_id" AND "id" <> NEW."id";
  SELECT COALESCE(SUM("amount"), 0) INTO assessment_allocated
    FROM "payment_allocations"
    WHERE "assessment_id" = NEW."assessment_id" AND "id" <> NEW."id";

  IF payment_allocated + NEW."amount" > payment_total THEN
    RAISE EXCEPTION 'Allocations exceed received payment amount';
  END IF;
  IF assessment_allocated + NEW."amount" > assessment_total THEN
    RAISE EXCEPTION 'Allocations exceed assessment amount';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "payment_allocation_limits"
BEFORE INSERT OR UPDATE ON "payment_allocations"
FOR EACH ROW EXECUTE FUNCTION enforce_payment_allocation_limits();

-- Apartment-specific rules and a single open-ended primary contact per relationship type.
ALTER TABLE "apartments"
  ADD CONSTRAINT "apartments_exemption_requires_reason"
    CHECK (NOT "dues_exempt" OR length(trim(COALESCE("exemption_reason", ''))) > 0),
  ADD CONSTRAINT "apartments_exemption_range_valid"
    CHECK ("exemption_end" IS NULL OR "exemption_start" IS NULL OR "exemption_end" >= "exemption_start");

CREATE UNIQUE INDEX "apartment_people_one_open_primary"
  ON "apartment_people" ("apartment_id", "relationship_type")
  WHERE "is_primary" = true AND "valid_to" IS NULL;
