# Automatic recurring-dues preparation

## Behavior

- The scheduler prepares monthly plans on the first day of each month.
- Quarterly plans are prepared in January, April, July and October.
- Yearly plans are prepared in January.
- Custom-period plans are not scheduled automatically because their recurrence rule is not defined.
- A plan must be ACTIVE and within its effective date range on the preparation date.
- Apartment exemptions are evaluated for that date.
- The endpoint creates PREVIEWED batches only. It never creates apartment debts.
- An administrator reviews each pending batch on the dues page and explicitly confirms it before assessments are posted.
- Repeated calls are idempotent for each plan and period: an existing PREVIEWED or POSTED batch is not duplicated.

## Scheduler configuration

Set a long random `CRON_SECRET` in the application environment. Do not commit the real value.

Configure the hosting scheduler to send this request on the first day of every month, shortly after 00:00 in the application's local timezone:

```http
POST /api/cron/prepare-assessments
Authorization: Bearer <CRON_SECRET>
Content-Type: application/json

{}
```

The endpoint is protected by the bearer secret. Do not expose the secret in browser code, logs, or source control.

For local development, the endpoint can be tested manually with an administrator-approved synthetic database by sending a date on the first day of a month:

```json
{ "date": "2027-01-01" }
```

Use the same bearer header. This only prepares pending batches; it does not post debts.

## Financial history

Changing a plan's amount does not rewrite existing Assessment amounts. Existing assessments are snapshots and remain unchanged.

Deleting a plan from the UI is an archive operation: the plan becomes INACTIVE, and its batches, assessments, payment allocations, and statement history are preserved. The plan cannot be selected for future distributions while inactive.
