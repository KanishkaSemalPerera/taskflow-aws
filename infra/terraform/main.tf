data "aws_caller_identity" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  apps       = toset(["api", "web"])
}

# ---------- ECR: one repository per image ----------
resource "aws_ecr_repository" "app" {
  for_each = local.apps

  name                 = "${var.project}-${each.key}"
  image_tag_mutability = "IMMUTABLE" # a tag can never be overwritten
  force_delete         = true        # lets terraform destroy remove images (lab only)

  image_scanning_configuration {
    scan_on_push = true
  }

  encryption_configuration {
    encryption_type = "AES256"
  }
}

# keep only the last 10 images to save storage
resource "aws_ecr_lifecycle_policy" "app" {
  for_each   = aws_ecr_repository.app
  repository = each.value.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep only the last 10 images"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}

# ---------- DynamoDB: tasks table ----------
resource "aws_dynamodb_table" "tasks" {
  name         = "${var.project}-tasks"
  billing_mode = "PAY_PER_REQUEST" # pay per request, no idle cost
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  point_in_time_recovery {
    enabled = true # restore to any second in the last 35 days
  }
}

# ---------- S3: archive bucket for task JSON files ----------
resource "aws_s3_bucket" "archive" {
  bucket        = "${var.project}-archive-${local.account_id}"
  force_destroy = true # lab only: destroy removes objects too
}

resource "aws_s3_bucket_server_side_encryption_configuration" "archive" {
  bucket = aws_s3_bucket.archive.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_public_access_block" "archive" {
  bucket                  = aws_s3_bucket.archive.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "archive" {
  bucket     = aws_s3_bucket.archive.id
  depends_on = [aws_s3_bucket_public_access_block.archive]
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "DenyInsecureTransport"
      Effect    = "Deny"
      Principal = "*"
      Action    = "s3:*"
      Resource  = [aws_s3_bucket.archive.arn, "${aws_s3_bucket.archive.arn}/*"]
      Condition = { Bool = { "aws:SecureTransport" = "false" } }
    }]
  })
}

# ---------- IAM: least-privilege policy for the API ----------
data "aws_iam_policy_document" "app" {
  statement {
    sid = "TasksTable"
    actions = [
      "dynamodb:DescribeTable",
      "dynamodb:GetItem",
      "dynamodb:PutItem",
      "dynamodb:UpdateItem",
      "dynamodb:DeleteItem",
      "dynamodb:Scan",
    ]
    resources = [aws_dynamodb_table.tasks.arn]
  }

  statement {
    sid       = "ArchiveObjects"
    actions   = ["s3:PutObject", "s3:DeleteObject"]
    resources = ["${aws_s3_bucket.archive.arn}/tasks/*"]
  }
}

resource "aws_iam_policy" "app" {
  name        = "${var.project}-app"
  description = "TaskFlow API: read/write the tasks table and archive bucket only"
  policy      = data.aws_iam_policy_document.app.json
}