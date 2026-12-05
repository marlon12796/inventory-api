variable "identifier" { type = string }
variable "database_name" { type = string }

variable "username" {
  type      = string
  sensitive = true
}

variable "password" {
  type      = string
  sensitive = true
}

variable "subnet_ids" { type = list(string) }
variable "security_group_ids" { type = list(string) }

variable "kms_key_id" {
  type        = string
  default     = null
  description = "Optional KMS key ARN for RDS storage encryption."
}
