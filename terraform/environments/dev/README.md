# AWS dev environment

Temporary AWS environment for validating Lambda, API Gateway, private RDS PostgreSQL, IAM, ECR, and VPC networking in `us-east-1`.

## Before apply

1. Build and push an immutable Lambda container image to ECR.
2. Copy `terraform.tfvars.example` to `terraform.tfvars`.
3. Set a local database password and the exact image URI.
4. Confirm the active AWS account and region.
5. Configure a billing alert before creating resources.

## Commands

```bash
terraform init
terraform fmt -check
terraform validate
terraform plan -out dev.tfplan
terraform apply dev.tfplan
```

Never commit `terraform.tfvars` or plan files. This environment is temporary. After verification, destroy it:

```bash
terraform destroy
```

`terraform apply` and `terraform destroy` require explicit confirmation and must be reviewed before execution.
