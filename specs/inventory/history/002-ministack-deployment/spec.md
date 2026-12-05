# AWS Development Deployment

## Status

Draft — pending user approval before implementation.

## Goal

Deploy the inventory API to a temporary AWS development environment using Lambda, API Gateway, RDS PostgreSQL, ECR, IAM, and VPC networking. The environment will be destroyed after verification.

## Invariants

- Existing inventory business rules remain unchanged.
- Stock must never become negative.
- Repeated idempotent requests must not create duplicate movements.
- Tenant isolation must remain enforced by `X-Empresa-Id` / `empresaId`.
- Lambda must connect to a real PostgreSQL-compatible database.

## Flow

```text
HTTP client → API Gateway → Lambda → NestJS → private RDS PostgreSQL
```

## Required verification

1. Lambda reaches the database and executes a real request.
2. Concurrent sales preserve the stock invariant.
3. Reusing an idempotency key does not duplicate a movement.
4. One company cannot read another company's stock.

## Constraints

- Temporary development environment only.
- Use AWS region `us-east-1`.
- Never commit credentials or secrets.
- Destroy all temporary AWS resources after verification.
- Preserve the existing Docker/PostgreSQL local development workflow.

## Environment decisions

- Build local infrastructure first; do not apply real AWS resources yet.
- Target runtime: Lambda behind API Gateway.
- Future AWS region: `us-east-1`.
- Future non-local Terraform state: S3 with remote locking.
- Development Terraform targets real AWS in `us-east-1` and uses the caller's normal AWS authentication.

## Open implementation decisions

- Database target is a private AWS RDS PostgreSQL instance in the development VPC.
- Packaging route: Lambda container image or ZIP bundle.
- API Gateway route configuration.
