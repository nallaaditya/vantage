# Deploying

Do `docs/aws-setup.md` first (ECR, S3, RDS, EC2, DuckDNS, Vercel). This page is what you run once those exist. Replace `ACCOUNT_ID`, `BUCKET`, `HOST`, `ENDPOINT`, `PASSWORD`.

## 1. Test the API against real S3 on your laptop (before any server)

Put the bucket in `server/.env`. The SDK uses your normal AWS credentials, so set `AWS_PROFILE` to the profile `aws configure list-profiles` shows (often `default`), or remove the line.

```bash
S3_BUCKET=BUCKET
AWS_REGION=ap-south-1
AWS_PROFILE=default
```

Then `pnpm db:up && pnpm dev:server && pnpm dev:client`, open `/import` and upload an Excel file. If the upload stops after the first part, the bucket CORS is missing `ExposeHeaders: ["ETag"]` or `http://localhost:5173` in `AllowedOrigins`.

## 2. Build and push the image (laptop)

```bash
aws ecr get-login-password --region ap-south-1 --profile default \
  | docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com

docker buildx build --platform linux/amd64 -f server/Dockerfile \
  -t ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/vantage-api:v1 --push .
```

Tags are immutable: the next release is `v2`.

## 3. Copy the deploy folder to the server

```bash
scp -i ~/.ssh/vantage-key.pem -r deploy ec2-user@EC2_IP:~/vantage
ssh -i ~/.ssh/vantage-key.pem ec2-user@EC2_IP
```

On the server:

```bash
cd ~/vantage
cp .env.example .env
nano .env        # fill in API_IMAGE, API_HOST, S3_BUCKET, DATABASE_URL, CORS_ORIGINS
./deploy.sh
```

First start: the API runs the SQL migrations on RDS and Caddy fetches the HTTPS certificate (about 30 seconds).

## 4. Check it

```bash
curl https://HOST/api/v1/health      # {"status":"ok","database":"up",...}
```

Open `https://HOST/docs` for Swagger. Then in the Vercel project, set `VITE_API_URL=https://HOST`, redeploy, and open the Vercel address. The first screen offers to load the dataset.

## Updating

Build and push `v2`, change `API_IMAGE` in `.env` on the server, run `./deploy.sh`. Rolling back is the old tag and the same command.

## When something is wrong

| Symptom                                                                     | Check                                                                                       |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `docker compose logs api` shows `ECONNREFUSED` or a timeout to the database | RDS security group allows 5432 from the EC2 security group; the endpoint in `DATABASE_URL`. |
| Browser blocks calls with a CORS message                                    | `CORS_ORIGINS` is exactly the Vercel address (no trailing slash); rerun `./deploy.sh`.      |
| Caddy keeps retrying a certificate                                          | Ports 80 and 443 open in the EC2 security group; the DuckDNS name points at the Elastic IP. |
| Uploads fail with 503 `STORAGE_NOT_CONFIGURED`                              | `S3_BUCKET` missing in the server `.env`.                                                   |
| Uploads fail on the browser's S3 request                                    | Bucket CORS: Vercel address in `AllowedOrigins`, `ETag` in `ExposeHeaders`.                 |
| 403 from S3 inside the API                                                  | The EC2 role has the `vantage-api-s3` policy for this bucket.                               |
