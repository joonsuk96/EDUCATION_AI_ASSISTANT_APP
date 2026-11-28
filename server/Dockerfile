FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node server ./server
COPY --chown=node:node src/server ./src/server
COPY --chown=node:node src/domain ./src/domain
COPY --chown=node:node src/app/api/grade+api.ts ./src/app/api/grade+api.ts
USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]
