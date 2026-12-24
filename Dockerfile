# "app" is a real plant and the default. "demo" also holds trained models and the example plant, so
# that a small free host wakes up quickly. Its signing key is in the image: never run a plant on it.
ARG CIRCULENS_IMAGE=app

FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim AS app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    CIRCULENS_DATA_DIR=/data CIRCULENS_STATIC_DIR=/srv/web
WORKDIR /srv/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && python -m compileall -q /usr/local/lib/python3.12
COPY backend/ ./
COPY --from=web /web/dist /srv/web
RUN python -m compileall -q . && useradd --system plant && mkdir /data && chown plant /data
USER plant

FROM app AS demo
ENV CIRCULENS_DEMO=true CIRCULENS_DATABASE_URL=sqlite:////data/circulens.db
RUN python -m app.prepare

FROM ${CIRCULENS_IMAGE}
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=15s --start-period=90s CMD \
    ["python", "-c", "import os, urllib.request as u; u.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT', 8000)}/readyz\", timeout=3)"]
CMD ["sh", "-c", "python -m app.prepare && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers"]
