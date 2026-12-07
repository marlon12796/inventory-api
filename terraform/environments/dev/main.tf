resource "random_password" "db" {
  length           = 24
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

module "kms" {
  source  = "terraform-aws-modules/kms/aws"
  version = "~> 3.1"

  description         = "KMS key for inventory-api dev RDS and Lambda env vars"
  enable_key_rotation = true
  aliases             = ["inventory-api-dev"]
}

module "network" {
  source = "../../modules/network"
  name   = "inventory-api-dev"
}

module "rds" {
  source = "../../modules/rds"

  identifier         = "inventory-api-dev"
  database_name      = var.db_name
  username           = var.db_username
  password           = random_password.db.result
  kms_key_id         = module.kms.key_arn
  subnet_ids         = module.network.private_subnet_ids
  security_group_ids = [module.network.rds_security_group_id]
}

module "ecr" {
  source = "../../modules/ecr"

  repository_name = "inventory-api"
  environment     = "dev"
}

module "iam" {
  source             = "../../modules/iam"
  name               = "inventory-api-dev-lambda"
  ecr_repository_arn = module.ecr.repository_arn
}

module "lambda" {
  source = "../../modules/lambda"

  function_name      = "inventory-api-dev"
  environment        = var.environment
  image_uri          = var.lambda_image_uri
  role_arn           = module.iam.lambda_role_arn
  kms_key_arn        = module.kms.key_arn
  subnet_ids         = module.network.private_subnet_ids
  security_group_ids = [module.network.lambda_security_group_id]
  database_url       = "postgresql://${var.db_username}:${urlencode(random_password.db.result)}@${module.rds.endpoint}:${module.rds.port}/${module.rds.database_name}?connection_limit=1&sslmode=no-verify"
}

module "lambda_migrate" {
  source = "../../modules/lambda"

  function_name      = "inventory-api-dev-migrate"
  environment        = var.environment
  image_uri          = var.lambda_image_uri
  role_arn           = module.iam.lambda_role_arn
  kms_key_arn        = module.kms.key_arn
  timeout            = 300
  command            = ["node", "dist/migrate.js"]
  subnet_ids         = module.network.private_subnet_ids
  security_group_ids = [module.network.lambda_security_group_id]
  database_url       = "postgresql://${var.db_username}:${urlencode(random_password.db.result)}@${module.rds.endpoint}:${module.rds.port}/${module.rds.database_name}?connection_limit=1&sslmode=no-verify"
}

module "api_gateway" {
  source = "../../modules/api-gateway"

  name                 = "inventory-api-dev"
  lambda_function_name = module.lambda.function_name
  lambda_invoke_arn    = module.lambda.invoke_arn
}
