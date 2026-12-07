FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

# Milestone 4: the image also carries the migrations, so the one-shot
# "migrate" service in docker-compose can run `alembic upgrade head`.
COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app
COPY docker-entrypoint.py ./

# Процесс слушает порт уже как findit. Entrypoint остаётся root только чтобы
# отдать ему постоянный диск Render, который монтируется с правами root.
RUN useradd --create-home --uid 1000 findit \
    && mkdir -p /app/storage/photos /app/storage/dev-sso \
    && chown -R findit:findit /app/storage

ENTRYPOINT ["python", "/app/docker-entrypoint.py"]

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health/ready')"

# --proxy-headers: trust X-Forwarded-* from nginx in front of the backend
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
