variable "function_name" {
  type = string
}
variable "environment" {
  type = string
}
variable "image_uri" {
  type = string
}
variable "role_arn" {
  type = string
}
variable "kms_key_arn" {
  type        = string
  default     = null
  description = "Optional KMS key ARN for encrypting Lambda environment variables."
}
variable "subnet_ids" {
  type = list(string)
}
variable "security_group_ids" {
  type = list(string)
}

variable "database_url" {
  type      = string
  sensitive = true
}

variable "timeout" {
  type    = number
  default = 30
}

variable "command" {
  type        = list(string)
  default     = null
  description = "Optional container CMD override."
}
