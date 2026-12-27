# Image de l'API (Membre 2). Construite depuis le dossier projet-comptage-yolo/ :
#   docker build -f backend/Dockerfile -t comptage-api .
FROM python:3.11-slim
WORKDIR /srv
# Bibliothèques système chargées par OpenCV (absentes de l'image slim)
RUN apt-get update \
 && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libxcb1 \
 && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY rag/requirements.txt rag/requirements.txt
RUN grep -v '^pytest' rag/requirements.txt > /tmp/rag-req.txt \
 && pip install --no-cache-dir -r /tmp/rag-req.txt
COPY backend/app backend/app
COPY ml/comptage ml/comptage
COPY ml/config ml/config
COPY rag/assistant rag/assistant
RUN mkdir -p /srv/backend/data /srv/ml \
 && useradd --create-home --uid 10001 appuser \
 && chown -R appuser:appuser /srv /home/appuser
ENV PYTHONPATH=/srv/backend:/srv/ml:/srv/rag \
    MODELE_LOCAL=/srv/ml/yolo26n.pt \
    HOME=/home/appuser \
    XDG_CACHE_HOME=/home/appuser/.cache
USER appuser
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"
CMD ["uvicorn", "app.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
