# ---------- GitHub Actions OIDC: CI pushes images to ECR with no stored keys ----------

variable "github_owner" {
  description = "GitHub user that owns the repository"
  type        = string
  default     = "KanishkaSemalPerera"
}

variable "github_repo" {
  description = "GitHub repository name"
  type        = string
  default     = "taskflow-aws"
}

# the OIDC provider already exists in this account (created in AWS lesson 13), so read it
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

# GitHub's "sub" claim contains immutable owner and repo IDs, so look them up from the GitHub API
data "http" "github_repo" {
  url = "https://api.github.com/repos/${var.github_owner}/${var.github_repo}"
  request_headers = {
    Accept = "application/vnd.github+json"
  }
}

locals {
  github_repo_info = jsondecode(data.http.github_repo.response_body)
  # only workflows running on the main branch of this repo can use the role
  github_sub_main = "repo:${var.github_owner}@${local.github_repo_info.owner.id}/${var.github_repo}@${local.github_repo_info.id}:ref:refs/heads/main"
}

# who can assume the role
data "aws_iam_policy_document" "github_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [local.github_sub_main]
    }
  }
}

resource "aws_iam_role" "github_actions" {
  name                 = "${var.project}-github-actions"
  description          = "Assumed by GitHub Actions (main branch of ${var.github_repo}) to push images to ECR"
  assume_role_policy   = data.aws_iam_policy_document.github_trust.json
  max_session_duration = 3600
}

# what the role can do: push to the two TaskFlow ECR repositories only
data "aws_iam_policy_document" "github_ecr_push" {
  statement {
    sid       = "EcrLogin"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }

  statement {
    sid = "PushTaskflowImages"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:InitiateLayerUpload",
      "ecr:UploadLayerPart",
      "ecr:CompleteLayerUpload",
      "ecr:PutImage",
      "ecr:BatchGetImage",
      "ecr:DescribeImages",
    ]
    resources = [for repo in aws_ecr_repository.app : repo.arn]
  }
}

resource "aws_iam_role_policy" "github_ecr_push" {
  name   = "ecr-push-taskflow"
  role   = aws_iam_role.github_actions.id
  policy = data.aws_iam_policy_document.github_ecr_push.json
}

output "github_actions_role_arn" {
  value = aws_iam_role.github_actions.arn
}

output "github_oidc_sub" {
  value = local.github_sub_main
}