# Container diagram (Milestone 4)

![container-diagram](diagrams/container-diagram.png)

PNG export of the Mermaid source below.

```mermaid
flowchart LR
    student([Students and staff])
    desk([Desk admin])
    sysadmin([System admin])

    subgraph findit [FindIt system]
        web["Web application<br/><i>React 19 + nginx</i><br/>UI, reverse proxy, load balancer"]
        api["FindIt application<br/><i>FastAPI monolith, 2 instances</i><br/>reports, matching, claims,<br/>handover, retention, audit"]
        migrate["Migration job<br/><i>Alembic, runs once per deploy</i>"]
        db[("Relational database<br/><i>PostgreSQL 17</i><br/>items, claims, roles, audit, events")]
        photos[("Photo store<br/><i>Docker volume</i><br/>item photos, 10 GB cap")]
    end

    sso[["University SSO<br/>dev SSO in local mode"]]
    notify[["Email / SMS gateway<br/>MailHog in local mode"]]
    prom[["Prometheus<br/>(optional, campus IT)"]]

    student -- "HTTPS: report, search, claim" --> web
    desk -- "HTTPS: catalog, approve, handover" --> web
    sysadmin -- "HTTPS: roles, retention, audit" --> web
    web -- "/api → REST JSON + Bearer JWT<br/>round robin, failover" --> api
    migrate -- "DDL: alembic upgrade head" --> db
    api -- "SQL" --> db
    api -- "files" --> photos
    api -- "OIDC: RS256 JWT via JWKS" --> sso
    api -- "SMTP, after the response" --> notify
    prom -- "GET /metrics (token)" --> api
```

What is new since Milestone 3:

- The **web application** is built (React + Vite) and served by **nginx**, which
  also proxies `/api` to the backend and balances between two instances.
- The **FindIt application** runs as **two identical instances** (`backend-a`,
  `backend-b`). It is still one container image — not two services.
- A one-shot **migration job** runs `alembic upgrade head` before the instances
  start. It has no business logic and exits when the schema is current.
- The backend exposes `/health`, `/health/ready` and `/metrics`.

See [architecture-changes.md](architecture-changes.md) for the reasons.
