FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
# Aquí se guardan las fotos de los platos.
RUN mkdir -p uploads
EXPOSE 3001
CMD ["node", "src/server.js"]
