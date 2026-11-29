# syntax=docker/dockerfile:1.7

FROM ghcr.io/pnpm/pnpm:12 AS base

RUN pnpm runtime set node 24 -g

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma.config.ts ./
COPY prisma ./prisma

FROM base AS prod-deps

RUN --mount=type=cache,id=inventory-api-pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --prod --frozen-lockfile

RUN pnpm exec prisma generate

FROM base AS development

RUN --mount=type=cache,id=inventory-api-pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile

COPY . .
RUN pnpm exec prisma generate

ENV NODE_ENV=development
EXPOSE 3000

CMD ["pnpm", "run", "start:dev"]

FROM base AS build

RUN --mount=type=cache,id=inventory-api-pnpm,target=/var/cache/pnpm \
    pnpm install --store-dir /var/cache/pnpm --frozen-lockfile

COPY . .
RUN pnpm exec prisma generate
RUN pnpm run build

FROM base AS production

ENV NODE_ENV=production

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

EXPOSE 3000

CMD ["pnpm", "run", "start:prod"]
