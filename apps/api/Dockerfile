FROM node:24-bookworm-slim

ENV NODE_ENV=production
ENV HOST=0.0.0.0
WORKDIR /app

COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node apps/api/package.json ./apps/api/package.json
COPY --chown=node:node apps/web/package.json ./apps/web/package.json
COPY --chown=node:node packages/shared/package.json ./packages/shared/package.json
RUN npm ci --omit=dev

COPY --chown=node:node apps/api ./apps/api
COPY --chown=node:node packages/shared ./packages/shared

USER node
EXPOSE 3001
CMD ["npm", "run", "start", "--workspace", "@nova/api"]
