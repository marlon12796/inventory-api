#!/usr/bin/env bash

set -euo pipefail

: "${ECS_CLUSTER:?ECS_CLUSTER is required}"
: "${ECS_SERVICE:?ECS_SERVICE is required}"
: "${TASK_DEFINITION_FILE:?TASK_DEFINITION_FILE is required}"

CONTAINER_NAME="${CONTAINER_NAME:-inventory-api}"
MIGRATION_TASK_FAMILY="${MIGRATION_TASK_FAMILY:-inventory-api-dev-migration}"

jq \
  --arg family "$MIGRATION_TASK_FAMILY" \
  --arg container "$CONTAINER_NAME" '
    del(
      .taskDefinitionArn,
      .revision,
      .status,
      .requiresAttributes,
      .compatibilities,
      .registeredAt,
      .registeredBy
    )
    | .family = $family
    | .containerDefinitions = [.containerDefinitions[] | select(.name == $container)]
    | if (.containerDefinitions | length) != 1
      then error("container \($container) was not found")
      else .
      end
    | .containerDefinitions[0].command = ["pnpm", "exec", "prisma", "migrate", "deploy"]
  ' "$TASK_DEFINITION_FILE" > migration-task-definition.json

MIGRATION_TASK_DEFINITION=$(aws ecs register-task-definition \
  --cli-input-json file://migration-task-definition.json \
  --query 'taskDefinition.taskDefinitionArn' \
  --output text)

NETWORK_CONFIGURATION=$(aws ecs describe-services \
  --cluster "$ECS_CLUSTER" \
  --services "$ECS_SERVICE" \
  --query 'services[0].networkConfiguration' \
  --output json)

MIGRATION_TASK_ARN=$(aws ecs run-task \
  --cluster "$ECS_CLUSTER" \
  --task-definition "$MIGRATION_TASK_DEFINITION" \
  --launch-type FARGATE \
  --network-configuration "$NETWORK_CONFIGURATION" \
  --query 'tasks[0].taskArn' \
  --output text)

if [[ -z "$MIGRATION_TASK_ARN" || "$MIGRATION_TASK_ARN" == "None" ]]; then
  echo "ECS did not return a migration task ARN" >&2
  exit 1
fi

aws ecs wait tasks-stopped \
  --cluster "$ECS_CLUSTER" \
  --tasks "$MIGRATION_TASK_ARN"

EXIT_CODE=$(aws ecs describe-tasks \
  --cluster "$ECS_CLUSTER" \
  --tasks "$MIGRATION_TASK_ARN" \
  --query 'tasks[0].containers[0].exitCode' \
  --output text)

if [[ "$EXIT_CODE" != "0" ]]; then
  echo "Database migration failed with exit code $EXIT_CODE" >&2
  aws ecs describe-tasks \
    --cluster "$ECS_CLUSTER" \
    --tasks "$MIGRATION_TASK_ARN" \
    --query 'tasks[0].{stoppedReason:stoppedReason,containers:containers}' \
    --output json
  exit 1
fi

echo "Database migration completed successfully"
