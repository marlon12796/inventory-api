resource "aws_lambda_function" "this" {
  function_name = var.function_name
  role          = var.role_arn
  kms_key_arn   = var.kms_key_arn
  package_type  = "Image"
  image_uri     = var.image_uri
  timeout       = var.timeout
  memory_size   = 512

  dynamic "image_config" {
    for_each = var.command == null ? [] : [1]
    content {
      command = var.command
    }
  }

  vpc_config {
    subnet_ids         = var.subnet_ids
    security_group_ids = var.security_group_ids
  }

  environment {
    variables = {
      NODE_ENV     = var.environment
      APP_ENV      = var.environment
      DATABASE_URL = var.database_url
    }
  }

  lifecycle {
    ignore_changes = [image_uri]
  }
}

