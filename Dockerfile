# syntax=docker/dockerfile:1

ARG NODE_VERSION=26
ARG PNPM_VERSION=12.25.1

FROM node:${NODE_VERSION}-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN npm install -g pnpm@${PNPM_VERSION}
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/showcase/package.json ./apps/showcase/package.json
RUN pnpm fetch
RUN pnpm install --offline --frozen-lockfile

FROM deps AS build
ENV MODEL_CACHE_DIR=/app/.cache/models
COPY . .
RUN pnpm --filter @rag/api typecheck
RUN pnpm --filter @rag/showcase typecheck
RUN pnpm --filter @rag/api build
RUN pnpm --filter @rag/showcase build
RUN pnpm --filter @rag/api fetch-model
RUN pnpm --filter @rag/api deploy --prod /out

FROM node:${NODE_VERSION}-slim AS api
ENV NODE_ENV=production
ENV MODEL_CACHE_DIR=/app/.cache/models
# dist/index.js resolves ../../../corpus to /corpus, so point at the copied snapshot.
ENV CORPUS_PATH=/app/corpus/games.jsonl
WORKDIR /app
COPY --from=build /out ./
COPY --from=build /app/.cache/models ./.cache/models
COPY --from=build /app/corpus ./corpus
EXPOSE 3001
CMD ["node", "dist/index.js"]

FROM nginx:1.31.10-alpine AS showcase
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/showcase/dist /usr/share/nginx/html
EXPOSE 80
