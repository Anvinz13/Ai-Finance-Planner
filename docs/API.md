# API Reference

Base URL (local development): `http://localhost:5288` (or `https://localhost:7108`).

## Health & Sync

### `GET /api/health`
Returns service health and current UTC timestamp.

```json
{
  "status": "ok",
  "utc": "2026-12-31T04:45:00Z"
}
```

### `GET /api/sync?since=<iso-utc>`
Returns `UserSettings` plus all entity arrays where `UpdatedAtUtc > since` (defaults to `DateTime.MinValue` when `since` is omitted).

Response fields:
- `settings`
- `paydayCycles`
- `spendEntries`
- `bills`
- `savingGoals`
- `dailyLimitOverrides`
- `foodMenuItems`
- `foodBills`
- `petrolExpenses`
- `expenseSplits`
- `spendTemplates`
- `serverTimestampUtc`

### `POST /api/sync`
Accepts a `SyncPayload` JSON body with the same entity collections. Upserts each record by `Id` when `incoming.UpdatedAtUtc >= existing.UpdatedAtUtc`.

Response:
```json
{
  "syncedAtUtc": "2026-12-31T04:45:00Z"
}
```

## Expense Splits

### `GET /api/splits/last-month`
Returns non-deleted `ExpenseSplits` from the previous calendar month that still have at least one non-self participant with an unpaid balance.

### `POST /api/splits/{id}/settle`
Records a partial or full payment for a participant and inserts a linked `SpendEntry` dated to `split.SplitDate`.

Request body:
```json
{
  "participantId": "p-1",
  "amountMinor": 25000,
  "bucket": "Wants",
  "note": "Settled via UPI"
}
```

Errors:
- `400 Bad Request`: `AmountMinor <= 0` or participant already settled.
- `404 Not Found`: Split or non-self participant not found.

## Mobile Web Push

### `GET /api/push/vapid-public-key`
Returns `{ "publicKey": "..." }`, creating and persisting a VAPID key pair in `PushVapidConfigs` on first call.

### `POST /api/push/subscribe`
Registers or updates a mobile push subscription (`isMobile` must be `true`; `daysBeforeDue` is clamped to `0..7`).

Request body:
```json
{
  "endpoint": "https://...",
  "p256dh": "...",
  "auth": "...",
  "deviceLabel": "iPhone PWA",
  "isMobile": true,
  "daysBeforeDue": 1
}
```

### `POST /api/push/unsubscribe`
Marks the subscription matching `endpoint` as inactive (`IsActive = false`).

### `POST /api/push/test`
Sends a test push notification to all active mobile subscriptions (or a single `endpoint` if provided). Returns `404` if no active mobile subscription exists.
