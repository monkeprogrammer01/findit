# Component diagram — FindIt application container

![component-diagram](diagrams/component-diagram.png)

PNG export of the Mermaid source below.

The FindIt application is a layered modular monolith. This diagram opens the
container and shows the components of the claim-and-handover flow, which is the
most important part of the system (FR-03, FR-04, FR-05).

```mermaid
flowchart TB
    web(["Web application / Swagger UI"])

    subgraph interface [Interface layer]
        mw["ObservabilityMiddleware<br/>request id, access log, metrics"]
        auth["Auth dependencies<br/>JWT → user · role check<br/>401 / 403 + audit"]
        claimsApi["claims router<br/>submit · approve · reject · handover"]
    end

    subgraph application [Application layer]
        claimsSvc["Claims service<br/>applies Transition, handover"]
        notifySvc["Notification service<br/>send after response, failures counted"]
        bus["InProcessEventBus"]
        stats["ReturnStatisticsConsumer<br/>idempotent (ADR-003)"]
        audit["Audit log writer"]
    end

    subgraph domain [Domain layer]
        states["ClaimState + Transition<br/>State pattern (ADR-002)"]
        evt["ItemReturned event"]
    end

    subgraph infrastructure [Infrastructure layer]
        tokens["Token verifier<br/>JWKS / dev SSO"]
        orm["SQLAlchemy + AES-256-GCM"]
        gw["EmailAndSmsNotifier"]
        obs["Metrics + JSON logs"]
    end

    web --> mw --> auth --> claimsApi
    auth --> tokens
    claimsApi --> claimsSvc
    claimsApi --> notifySvc
    claimsSvc --> states
    claimsSvc --> evt
    claimsSvc --> audit
    claimsSvc -- "publish" --> bus --> stats
    notifySvc --> gw
    claimsSvc --> orm
    stats --> orm
    audit --> orm
    mw --> obs
```

The other modules (lost reports, found items and photos, matching, search,
retention, admin, health) follow the same layering: a router in the interface
layer, a service in the application layer, rules in the domain layer and
adapters in the infrastructure layer.

| Component | Responsibility | Requirement |
| --- | --- | --- |
| Auth dependencies | Turn a Bearer JWT into a user; 401 without identity, 403 + audit entry for a wrong role | ADR-001, QA-3 |
| Claims service + `ClaimState` | Every claim action goes through one state object; illegal actions become HTTP 409 | FR-04, FR-05, ADR-002 |
| Matching service | Score lost/found pairs when either side is saved, notify at ≥ 0.5 | FR-03 |
| `InProcessEventBus` + `ReturnStatisticsConsumer` | After a handover, count returns per category exactly once | FR-06 reports, ADR-003 |
| Notification service | Build the message inside the request, send it after the response; a gateway failure is logged and counted, never rolls back the action | FR-03, QA-1 |
| Retention service + scheduler | Mark items older than 90 days, daily, only on one instance | FR-06, ADR-004 |
| Health router | Liveness, readiness (DB + photo store), Prometheus metrics | QA-1, ADR-005 |
| Crypto | AES-256-GCM for campus ID, contacts, answers, handover student ID | C-02 |

Dependency rule: interface → application → domain; infrastructure is used by the
application layer through small interfaces (`Notifier`, `PhotoStore`,
`EventPublisher`). The domain layer imports neither FastAPI nor SQLAlchemy.
