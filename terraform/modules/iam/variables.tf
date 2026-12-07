variable "name" {
  type = string
}

variable "github_repo" {
  type        = string
  default     = "*/inventory-api"
  description = "GitHub repository allowed to assume the deploy role (owner/repo)."
}

variable "ecr_repository_arn" {
  type = string
}
