# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS base

RUN npm install --global pnpm@12

WORKDIR /app

ARG DATABASE_URL

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma.config.ts ./
COPY prisma ./prisma

FROM base AS prod-deps

RUN --mount=type=cache,id=inventory-api-pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile

RUN DATABASE_URL="${DATABASE_URL}" pnpm exec prisma generate
RUN pnpm prune --prod

FROM base AS development

RUN --mount=type=cache,id=inventory-api-pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile

COPY . .
RUN DATABASE_URL="${DATABASE_URL}" pnpm exec prisma generate
COPY docker-entrypoint-dev.sh /usr/local/bin/docker-entrypoint-dev.sh

ENTRYPOINT ["sh", "/usr/local/bin/docker-entrypoint-dev.sh"]

ENV NODE_ENV=development
EXPOSE 3000

CMD ["pnpm", "run", "start:dev"]

FROM base AS build

RUN --mount=type=cache,id=inventory-api-pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile

COPY . .
RUN DATABASE_URL="${DATABASE_URL}" pnpm exec prisma generate
RUN pnpm run build

FROM node:24-alpine AS production

COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 /lambda-adapter /opt/extensions/lambda-adapter

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma/migrations ./prisma/migrations

EXPOSE 3000

CMD ["node", "dist/main.js"]
