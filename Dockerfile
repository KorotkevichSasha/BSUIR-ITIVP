ARG NODE_IMAGE=node:24-bookworm-slim
FROM ${NODE_IMAGE}
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server-mongo.js ./
COPY mongodb ./mongodb
COPY config/postLimits.json ./config/postLimits.json
COPY realtime ./realtime
COPY public/media ./public/media
USER node
EXPOSE 3002
CMD ["node", "server-mongo.js"]
