# ADR-003: Publish `ItemReturned` after handover and count it with an idempotent consumer

- **Status:** Accepted
- **Date:** 24 November 2026 (written down for Milestone 4, 6 December 2026)

## Context

FR-06 asks for quarterly reports for university leadership, including how many
items of each category were returned. Handover (FR-05) is the moment an item is
returned, but the handover use case should not also know about every report
that wants to count returns. Two backend instances now run at the same time
(ADR-004), and an event may be delivered twice: a retry after a timeout, or a
replay after a bug fix. A counter that is incremented twice gives leadership a
wrong number, and nobody notices.

## Decision

- After the handover transaction commits, the claims service publishes an
  immutable `ItemReturned` event (`event_id` UUID, `found_item_id`, `claim_id`,
  `category`, `occurred_at`) through the `EventPublisher` port.
- In this milestone the bus is in-process (`InProcessEventBus`), created per
  request with its subscribers.
- `ReturnStatisticsConsumer` handles the event. It writes the statistic **and** a
  row in `processed_events (event_id, consumer)` in the same transaction. The
  pair is the primary key: a second delivery is skipped by the check, and if two
  instances race past the check, PostgreSQL rejects the second insert and the
  consumer rolls back.

## Reasons

- Handover is the most safety-critical code; reports must not change it.
- An event can arrive twice (retry, replay) and two instances run at once, so
  counting must be idempotent, and the database key is the only check that also
  holds under a race.
- An in-process bus needs no extra container, which C-01 does not allow.

## Alternatives considered

- **Increment the counter directly inside `hand_over()`.** Simplest, but every new
  report would change the handover use case, which is the most safety-critical
  code in FindIt.
- **Count returns with a SQL query over `handovers` when the report is built.**
  Correct and always consistent, but the statistic needs a query over the whole
  history every time; the event also gives a hook for future consumers
  (notifications to campus security, analytics).
- **Message broker (RabbitMQ/Redis Streams).** Rejected for now by C-01 (low-tier
  VM) — the same reason microservices were rejected in Milestone 2.

## Consequences

**Positive**

- Handover does not know about statistics; a new consumer is one class.
- Duplicate delivery is harmless, proven by
  `test_same_event_delivered_twice_is_counted_once`,
  `test_repeated_event_does_not_corrupt_statistics_across_instances` and, on real
  PostgreSQL, `test_concurrent_consumers_count_an_event_once`.

**Negative**

- The in-process bus is not durable: if the process dies between the handover
  commit and the consumer, the event is lost (the handover itself is safe). The
  fix, if needed, is a transactional outbox table read by the scheduler.
- `LostReportCreated` (older code) still uses an in-memory set of processed ids,
  which is per process. It only writes an audit entry, so a duplicate is
  harmless, but it should move to `processed_events` too (known limitation).
