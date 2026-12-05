output "api_url" {
  value = module.api_gateway.api_endpoint
}

output "rds_endpoint" {
  value = module.rds.endpoint
}

output "ecr_repository_url" {
  value = module.ecr.repository_url
}

output "lambda_function_name" {
  value = module.lambda.function_name
}
