terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # state lives in the bucket created by infra/bootstrap
  backend "s3" {
    bucket       = "taskflow-tfstate-528169279600"
    key          = "taskflow/core/terraform.tfstate"
    region       = "ap-south-1"
    profile      = "tf"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region  = var.region
  profile = "tf"

  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}