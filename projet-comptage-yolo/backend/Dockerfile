# Image de l'API (Membre 2). Construite depuis le dossier projet-comptage-yolo/ :
#   docker build -f backend/Dockerfile -t comptage-api .
FROM python:3.11-slim
WORKDIR /srv
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY rag/requirements.txt rag/requirements.txt
RUN grep -v '^pytest' rag/requirements.txt > /tmp/rag-req.txt \
 && pip install --no-cache-dir -r /tmp/rag-req.txt
COPY backend/app backend/app
COPY ml/comptage ml/comptage
COPY rag/assistant rag/assistant
RUN mkdir -p /srv/backend/data /srv/ml
ENV PYTHONPATH=/srv/backend:/srv/ml:/srv/rag \
    MODELE_LOCAL=/srv/ml/yolo26n.pt
EXPOSE 8000
CMD ["uvicorn", "app.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
