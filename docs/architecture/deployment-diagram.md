# Deployment diagram (Milestone 4)

![deployment-diagram](diagrams/deployment-diagram.png)

PNG export of the Mermaid source below.

One Docker host (a low-tier VM, constraint C-01) runs the whole system with
`docker compose up -d --build`.

```mermaid
flowchart LR
    user(["User's browser"])

    subgraph host ["Docker host — low-tier VM (C-01)"]
        subgraph net ["compose network findit"]
            web["web<br/>nginx 1.27 + React build<br/>:80 → host :8080"]
            a["backend-a<br/>FastAPI · uvicorn<br/>scheduler ON<br/>host 127.0.0.1:8000"]
            b["backend-b<br/>FastAPI · uvicorn<br/>scheduler OFF"]
            mig["migrate<br/>alembic upgrade head<br/>(exits)"]
            db[("db<br/>PostgreSQL 17<br/>127.0.0.1:5432")]
            mh["mailhog<br/>SMTP 1025, UI 8025"]
        end
        v1[("volume pgdata")]
        v2[("volume photos")]
        v3[("volume devsso")]
    end

    sso[["University SSO<br/>(JWKS URL in production)"]]

    user -- "HTTPS (TLS 1.3 at the campus proxy)" --> web
    web -- "/api/* round robin<br/>max_fails=2, retry next" --> a
    web -- "/api/*" --> b
    a --> db
    b --> db
    mig --> db
    a --> mh
    b --> mh
    db --- v1
    a --- v2
    b --- v2
    a --- v3
    b --- v3
    a -. "JWKS" .-> sso
    b -. "JWKS" .-> sso
```

| Node | Image | Restart | Health check | Exposed |
| --- | --- | --- | --- | --- |
| web | `frontend/Dockerfile` (node 22 build → nginx 1.27) | unless-stopped | `GET /nginx-health` | `${WEB_PORT:-8080}` |
| backend-a, backend-b | `backend/Dockerfile` (python 3.12-slim, non-root user) | unless-stopped | `GET /health/ready` | backend-a only, on 127.0.0.1 |
| migrate | same backend image | no (one-shot) | exit code 0 | — |
| db | postgres:17 | unless-stopped | `pg_isready` | 127.0.0.1 only |
| mailhog | mailhog/mailhog:v1.0.1 | — | — | 127.0.0.1 only |

Start order: `db (healthy)` → `migrate (exit 0)` → `backend-a, backend-b (healthy)` → `web`.

TLS: the campus reverse proxy (or a Caddy/Traefik container in front of `web`)
terminates TLS 1.3 (C-02). Locally the stack is plain HTTP on localhost.
