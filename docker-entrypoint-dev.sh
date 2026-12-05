#!/bin/sh
set -eu

pnpm exec prisma migrate deploy
podman compose --profile ministack up -d
exec "$@"
