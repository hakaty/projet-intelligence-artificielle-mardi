# Image du front (Membre 3). Construite depuis le dossier projet-comptage-yolo/frontend/ :
#   docker build -t comptage-frontend .
# Deux étapes : build Vite (node) → fichiers statiques servis par nginx. Aucune
# donnée simulée en production (voir docs/integration-front.md) : VITE_USE_MOCKS n'est
# pas défini ici, donc absent du bundle (comptes de démo compris).
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
