variable "aws_region" {
  type        = string
  description = "AWS region for the temporary development environment."
  default     = "us-east-1"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "db_name" {
  type    = string
  default = "inventory_db"
}

variable "db_username" {
  type      = string
  sensitive = true
  default   = "inventory_user"
}

variable "lambda_image_uri" {
  type        = string
  description = "Existing ECR image URI for the Lambda container."
}
