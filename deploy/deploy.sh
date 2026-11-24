#!/usr/bin/env bash
# Pulls the image named in .env from ECR and (re)starts the stack. Run on the EC2 box.
set -euo pipefail
cd "$(dirname "$0")"

IMAGE=$(grep '^API_IMAGE=' .env | cut -d= -f2-)
REGION=$(grep '^AWS_REGION=' .env | cut -d= -f2- || true)

aws ecr get-login-password --region "${REGION:-ap-south-1}" |
    docker login --username AWS --password-stdin "${IMAGE%%/*}"
docker compose pull api
docker compose up -d
docker image prune -f >/dev/null
docker compose ps
