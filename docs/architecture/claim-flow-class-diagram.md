# Class diagram — claim flow (State pattern, ADR-002)

![claim-flow-class-diagram](diagrams/claim-flow-class-diagram.png)

PNG export of the Mermaid source below.

The Milestone 3 report showed "Syntax error in text" for this diagram because the
Mermaid source was invalid. This version uses only plain `classDiagram` syntax.

```mermaid
classDiagram
    class ClaimState {
        <<abstract>>
        +status: str
        +approve() Transition
        +reject() Transition
        +hand_over() Transition
    }
    class PendingState {
        +approve() Transition
        +reject() Transition
    }
    class ApprovedState {
        +hand_over() Transition
    }
    class RejectedState
    class ReturnedState
    class Transition {
        <<value object>>
        +claim_status: str
        +item_status: str
        +reject_other_pending: bool
    }
    class InvalidTransition {
        <<exception>>
        +action: str
        +status: str
    }
    class ClaimsService {
        <<application>>
        +submit_claim(db, user, item_id, answers) Claim
        +approve(db, claim, admin_id) list
        +reject(db, claim, admin_id)
        +hand_over(db, claim, admin_id, events) Handover
    }
    class Claim {
        <<ORM>>
        +id: int
        +status: ClaimStatus
        +answers: encrypted str
    }
    class Notifier {
        <<interface>>
        +send(message)
    }
    class EmailAndSmsNotifier
    class FakeNotifier
    class EventPublisher {
        <<interface>>
        +publish(event)
    }
    class InProcessEventBus
    class ReturnStatisticsConsumer {
        +handle(event: ItemReturned)
    }

    ClaimState <|-- PendingState
    ClaimState <|-- ApprovedState
    ClaimState <|-- RejectedState
    ClaimState <|-- ReturnedState
    ClaimState ..> Transition : returns
    ClaimState ..> InvalidTransition : raises
    ClaimsService ..> ClaimState : state_for(status)
    ClaimsService --> Claim : applies Transition
    ClaimsService ..> EventPublisher : ItemReturned
    EventPublisher <|.. InProcessEventBus
    InProcessEventBus --> ReturnStatisticsConsumer
    Notifier <|.. EmailAndSmsNotifier
    Notifier <|.. FakeNotifier
```

`ClaimState` and `Transition` import neither SQLAlchemy nor FastAPI.
`FakeNotifier` (tests) replaces the SMTP adapter in every test.
