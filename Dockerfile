FROM node:24-bookworm-slim
WORKDIR /srv/app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force && mkdir -p /data && chown node:node /data
COPY src ./src
COPY assets ./assets
COPY server.js db.js schema.sql ./
USER node
ENV HOST=0.0.0.0 PORT=8181 PROXY=0
EXPOSE 8181
CMD ["node","server.js"]
