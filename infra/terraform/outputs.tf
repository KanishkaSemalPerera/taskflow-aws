output "ecr_repository_urls" {
  description = "ECR repository URLs for docker push"
  value       = { for k, r in aws_ecr_repository.app : k => r.repository_url }
}

output "tasks_table_name" {
  value = aws_dynamodb_table.tasks.name
}

output "archive_bucket_name" {
  value = aws_s3_bucket.archive.bucket
}

output "app_policy_arn" {
  value = aws_iam_policy.app.arn
}