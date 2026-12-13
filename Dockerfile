FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements-server.txt .
RUN pip install --no-cache-dir -r requirements-server.txt

COPY . .

ENV PORT=10000
EXPOSE ${PORT}

ENV GLORB_MAX_REQUESTS=0 GLORB_MAX_REQUESTS_JITTER=25
CMD exec gunicorn server:app --bind 0.0.0.0:${PORT} --timeout 300 --workers 1 \
    --max-requests ${GLORB_MAX_REQUESTS} --max-requests-jitter ${GLORB_MAX_REQUESTS_JITTER}
