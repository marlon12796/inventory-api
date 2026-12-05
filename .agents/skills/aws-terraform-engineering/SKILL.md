---
name: aws-terraform-engineering
description: "Trigger: Crea infraestructura AWS con Terraform; revisa mi código Terraform; diseña una arquitectura AWS; analiza costos, seguridad y configuración de infraestructura AWS. Guía diseño, implementación, revisión y diagnóstico de IaC AWS para producción."
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
---

## Activation Contract

Use this skill for AWS infrastructure design, Terraform implementation or review, architecture decisions, cost/security analysis, and production diagnosis. Do not activate it for unrelated application code unless the request changes Terraform-managed infrastructure.

## Hard Rules

- Start with the simplest architecture that satisfies requirements; justify every added service or layer.
- Never run `terraform apply` or `terraform destroy` without explicit authorization.
- Never place secrets in versioned files; use approved secret-management references and mark missing inputs.
- Do not invent prices, quotas, regional availability, or provider behavior; verify current facts or state uncertainty.
- Protect least privilege, tenant isolation, encryption, private networking, logging, backups, and failure recovery where applicable.
- Treat state, plans, dependencies, drift, lifecycle rules, and environment separation as review concerns.

## Decision Gates

| Situation | Action |
| --- | --- |
| Requirements or region are unclear | Ask before designing irreversible or costly infrastructure |
| Existing modules or environments exist | Inspect and reuse conventions before adding resources |
| Cost or availability is material | Verify current AWS/provider documentation and region assumptions |
| A change may replace or delete resources | Show the plan impact and require explicit authorization |
| Kubernetes or microservices are proposed | First test whether a simpler AWS service meets the requirement |

## Execution Steps

1. Inspect repository structure, Terraform version, providers, modules, variables, state conventions, and environments.
2. Clarify workload, traffic, data sensitivity, availability target, region, budget, recovery needs, and ownership boundaries.
3. Design the smallest production-appropriate architecture, documenting trust boundaries and data flows.
4. Implement with reusable modules, typed variables, safe defaults, outputs, validation, tagging, and environment separation.
5. Review or run formatting, validation, static checks, and `terraform plan` when authorized; never apply or destroy implicitly.
6. Report security, cost, availability, drift, replacement, and operational risks with concrete next steps.

## Output Contract

Return changed files, architecture decisions, commands and checks run, plan/replacement effects, assumptions, unresolved inputs, residual risks, and any action requiring explicit authorization.

## References

- Use current official Terraform and AWS provider documentation when API behavior, pricing, quotas, or regional availability matters.
