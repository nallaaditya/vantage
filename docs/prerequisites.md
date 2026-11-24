# Prerequisites: accounts and resources

Everything is in region **ap-south-1 (Mumbai)**. Never paste keys into chat or commit them: put them in `server/.env`.

| #   | Resource                                                                                        | Purpose                     |
| --- | ----------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | AWS account (Free plan, set a budget alert)                                                     | Hosts everything below      |
| 2   | GitHub private repo + `gh` CLI                                                                  | Code, pull requests, CI     |
| 3   | Groq API key                                                                                    | Main AI provider            |
| 4   | Gemini API key (Google AI Studio)                                                               | Backup AI provider          |
| 5   | AWS: root MFA, admin user, CLI user (`vantage-cli`), budget                                     | Safe daily access           |
| 6   | S3 buckets: `vantage-files-<digits>` (prod), `vantage-files-dev-<digits>` (dev)                 | Uploads and exports         |
| 7   | ECR repository `vantage-api`                                                                    | Stores the API Docker image |
| 8   | EC2 (Ubuntu 24.04, free-plan eligible type), key pair `vantage-key`, security group, Elastic IP | Runs the API                |
| 9   | RDS PostgreSQL (db.t4g.micro, private, SG allows 5432 from the EC2 group only)                  | Production database         |
| 10  | DuckDNS name `vantage-api.duckdns.org` → Elastic IP                                             | HTTPS hostname for the API  |
| 11  | Vercel account (GitHub sign-in)                                                                 | Hosts the client            |

## S3 bucket settings (both buckets)

- Block all public access: on. Default encryption on. Versioning off.
- Lifecycle: expire `exports/` after 7 days; abort incomplete multipart uploads after 1 day.
- CORS (browsers upload and download directly with signed links; `ETag` must be exposed):

```json
[
  {
    "AllowedOrigins": ["http://localhost:5173", "https://*.vercel.app"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

Replace the Vercel wildcard with the exact production address when known.

## IAM

- `vantage-cli` (laptop): `AmazonS3FullAccess`, `AmazonEC2ContainerRegistryPowerUser`.
- Role `vantage-ec2-role` (server): policy limited to the prod bucket (`s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:AbortMultipartUpload`, `s3:ListMultipartUploadParts`, `s3:ListBucket`, `s3:ListBucketMultipartUploads`) plus `AmazonEC2ContainerRegistryReadOnly`. The server holds no access keys.

## Variables (names only)

`DATABASE_URL`, `S3_BUCKET`, `AWS_REGION`, `AWS_PROFILE`, `S3_PRESIGN_TTL_SECONDS`, `AI_PROVIDER`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `CORS_ORIGINS`, `PORT`, `NODE_ENV`, `RATE_LIMIT_MAX` (server); `VITE_API_URL` (client).

## Image build and push (from your laptop)

```bash
export AWS_PROFILE=vantage
ACR=<ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin $ACR
docker buildx build --platform linux/amd64 -t $ACR/vantage-api:v1 --push ./server
```

Use `linux/arm64` if the EC2 type is Graviton (t4g).

## Verify

```bash
aws sts get-caller-identity
aws s3api get-bucket-cors --bucket <dev-bucket>
aws ecr describe-repositories --repository-names vantage-api
ssh -i ~/.ssh/vantage-key.pem ubuntu@<ELASTIC_IP> 'docker --version'
dig +short vantage-api.duckdns.org
```

The step-by-step checklist with explanations lives in the shared planning page.
