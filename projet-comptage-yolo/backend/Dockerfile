# Image de l'API (Membre 2). Construite depuis le dossier projet-comptage-yolo/ :
#   docker build -f backend/Dockerfile -t comptage-api .
FROM python:3.11-slim
WORKDIR /srv
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/app backend/app
COPY ml/comptage ml/comptage
COPY rag/assistant rag/assistant
ENV PYTHONPATH=/srv/backend:/srv/ml:/srv/rag
EXPOSE 8000
CMD ["uvicorn", "app.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
