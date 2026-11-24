# AWS, DNS and Vercel setup

Everything you create by hand, in order, with the reason for each step. All AWS resources go in **Asia Pacific (Mumbai) `ap-south-1`**. Check the region name at the top right of the console before every step: most "I can't find my thing" problems are the wrong region.

Rough time: 60–90 minutes. Do it in the order below, because each part needs something from the one before.

## What you are building (layman view)

```
 Browser ──► Vercel (the website: HTML/JS/CSS)
    │
    ├──► https://vantage-xyz.duckdns.org  ──► EC2 box (Caddy + API container)
    │                                              │            │
    │                                              ▼            ▼
    │                                        RDS Postgres    S3 bucket
    └──────── uploads/downloads files straight to S3 with signed links ──┘
```

| Piece        | Plain-English job                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| **ECR**      | A private shelf where the packaged API (Docker image) is stored. You build on your laptop, push here.    |
| **S3**       | A bucket of files: uploaded Excel files, rejected-row files, exports.                                    |
| **RDS**      | A managed Postgres database, so you don't maintain one yourself.                                         |
| **EC2**      | One small rented computer that runs the API.                                                             |
| **IAM role** | A badge you attach to the EC2 computer so it can read ECR and use S3 **without any password/key on it**. |
| **DuckDNS**  | A free name (`something.duckdns.org`) pointing at the EC2 computer. HTTPS needs a name, not a bare IP.   |
| **Caddy**    | A tiny web server on the EC2 box that gets a free HTTPS certificate automatically.                       |
| **Vercel**   | Hosts the React website.                                                                                 |

The browser page is served over HTTPS (Vercel), so the API must also be HTTPS, otherwise the browser blocks the calls ("mixed content"). That is the only reason DuckDNS and Caddy exist.

---

## Part 0 · Safety first (10 min)

### 0.1 Budget alarm

Console → search **Billing and Cost Management** → left menu **Budgets** → **Create budget** → **Use a template** → **Monthly cost budget** → amount **10 USD** → your email → create.

Why: a forgotten resource can bill you. You get an email before it matters.

### 0.2 Turn on MFA for the root user

Top-right account menu → **Security credentials** → **Assign MFA device** → authenticator app.

### 0.3 Check you are in Mumbai

Top-right region dropdown → **Asia Pacific (Mumbai) ap-south-1**. Stay there for every part.

### 0.4 Give `vantage-cli` the extra permission it needs

You gave it S3 earlier. Pushing to ECR needs one more policy.

IAM → **Users** → `vantage-cli` → **Permissions** tab → **Add permissions** → **Attach policies directly** → search `AmazonEC2ContainerRegistryPowerUser` → tick → **Add permissions**.

Check it works on your laptop:

```bash
aws sts get-caller-identity --profile vantage
```

You should see your account id (12 digits). **Write it down: it is `ACCOUNT_ID` everywhere below.**

---

## Part 1 · S3 bucket for files (10 min)

You already made a dev bucket. Make sure it is configured exactly like this. For production you can reuse the same bucket (simplest, fine for a take-home) or make a second one named `vantage-files-prod-<something>`.

### 1.1 Block public access

Bucket → **Permissions** → **Block public access** → all four boxes **ON**.

Why: files are only reachable through short-lived signed links, never publicly.

### 1.2 CORS

Bucket → **Permissions** → **Cross-origin resource sharing (CORS)** → **Edit** → paste:

```json
[
  {
    "AllowedOrigins": ["http://localhost:5173", "https://YOUR-APP.vercel.app"],
    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

The line that matters most is **`"ExposeHeaders": ["ETag"]`**. Multipart upload sends the file in pieces; S3 answers each piece with an `ETag`, and the browser must be allowed to read it, or the upload can never be completed. You can come back and add the real Vercel address after Part 7.

### 1.3 Lifecycle rules (auto-cleanup)

Bucket → **Management** → **Lifecycle rules** → **Create lifecycle rule**.

Rule 1: name `abort-incomplete-uploads`, scope **entire bucket**, tick **Delete expired object delete markers or incomplete multipart uploads** → **Delete incomplete multipart uploads** after **1 day**.

Rule 2: name `expire-exports`, scope **prefix `exports/`**, tick **Expire current versions of objects** after **7 days**.

Why: abandoned half-uploads cost money invisibly, and downloads centre files are meant to expire after 7 days.

### 1.4 Note the name

Copy the bucket name. It goes in `server/.env` as `S3_BUCKET`.

---

## Part 2 · ECR repository (5 min)

Console → **Elastic Container Registry** → **Create repository**.

- Visibility: **Private**
- Name: `vantage-api`
- Tag immutability: **Enabled** (a tag like `v3` can never be overwritten by accident)
- Encryption: default
- **Create**

Then add a cleanup rule: repository → **Lifecycle policy** → **Create rule** → priority 1, **Image status: Any**, **Match criteria: Image count more than 5** → action **Expire**. This keeps the last 5 images so storage stays free.

Copy the repository URI: `ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/vantage-api`.

Push test (you can do it after I finish the deploy files, or now with the current code):

```bash
aws ecr get-login-password --region ap-south-1 --profile vantage \
  | docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com

docker buildx build --platform linux/amd64 -f server/Dockerfile \
  -t ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/vantage-api:v1 --push .
```

Build with `linux/amd64` because the EC2 type in Part 5 is Intel/AMD. Your laptop may be ARM, and an ARM image will not start on it.

---

## Part 3 · IAM role for the EC2 box (10 min)

Why: instead of putting AWS keys on the server (which can leak), you give the server itself an identity.

### 3.1 The S3 permission

IAM → **Policies** → **Create policy** → **JSON** tab → paste (replace `BUCKET`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListBucket",
      "Effect": "Allow",
      "Action": ["s3:ListBucket", "s3:ListBucketMultipartUploads"],
      "Resource": "arn:aws:s3:::BUCKET"
    },
    {
      "Sid": "ObjectAccess",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:AbortMultipartUpload",
        "s3:ListMultipartUploadParts"
      ],
      "Resource": "arn:aws:s3:::BUCKET/*"
    }
  ]
}
```

Name it `vantage-api-s3`. **Create policy**.

### 3.2 The role

IAM → **Roles** → **Create role** → **AWS service** → **EC2** → Next.

Attach three policies:

1. `vantage-api-s3` (the one you just made)
2. `AmazonEC2ContainerRegistryReadOnly` (pull images)
3. `AmazonSSMManagedInstanceCore` (lets you open a shell from the browser if SSH ever breaks)

Role name: **`vantage-ec2-role`** → **Create role**.

---

## Part 4 · Network and RDS Postgres (20 min)

### 4.1 Two security groups (virtual firewalls)

Console → **EC2** → **Security Groups** → **Create security group**.

**Group A, name `vantage-ec2-sg`** (default VPC)

| Direction | Type  | Port | Source                      | Why                            |
| --------- | ----- | ---- | --------------------------- | ------------------------------ |
| Inbound   | SSH   | 22   | **My IP**                   | You log in. Never `0.0.0.0/0`. |
| Inbound   | HTTP  | 80   | Anywhere IPv4 (`0.0.0.0/0`) | Certificate issuing + redirect |
| Inbound   | HTTPS | 443  | Anywhere IPv4 (`0.0.0.0/0`) | The API                        |
| Outbound  | all   | all  | anywhere                    | default                        |

If your home IP changes, edit the SSH rule again (the "My IP" option re-detects it).

**Group B, name `vantage-rds-sg`** (same VPC)

| Direction | Type       | Port | Source                                           | Why                               |
| --------- | ---------- | ---- | ------------------------------------------------ | --------------------------------- |
| Inbound   | PostgreSQL | 5432 | **`vantage-ec2-sg`** (pick the group, not an IP) | Only the API box can reach the DB |

Nothing else. The database has no public door at all.

### 4.2 Create the database

Console → **RDS** → **Create database**.

- Creation method: **Standard create**
- Engine: **PostgreSQL**, version **17.x** (latest 17)
- Template: **Free tier** if shown, otherwise **Dev/Test**
- Availability: **Single-AZ / Single DB instance** (Multi-AZ doubles the cost, not needed)
- DB instance identifier: `vantage-db`
- Master username: `vantage_admin`
- Credentials: **Self managed**, a strong password. **Save it in your password manager.**
- Instance class: **Burstable → `db.t4g.micro`**
- Storage: **gp3, 20 GiB**, untick **Enable storage autoscaling** (no surprise growth)
- Connectivity: **Don't connect to an EC2 compute resource**, Default VPC, **Public access: No**, VPC security group: choose **existing** → `vantage-rds-sg` (remove `default`)
- Database authentication: **Password**
- Monitoring: untick **Performance Insights** and **Enhanced monitoring** (both can cost)
- **Additional configuration** (expand): **Initial database name `vantage`** (important: if left empty no database is created), **Backup retention: 1 day**, untick **Enable encryption** only if it is not greyed out and you want faster setup (leaving it on is fine), untick **Deletion protection** so you can remove it after review.
- **Create database**. Takes 5–10 minutes.

When it is "Available", open it → **Connectivity & security** → copy the **Endpoint**, like `vantage-db.abc123xyz.ap-south-1.rds.amazonaws.com`.

Your production database URL will be (URL-encode special characters in the password, for example `@` becomes `%40`):

```
postgresql://vantage_admin:PASSWORD@ENDPOINT:5432/vantage?sslmode=require
```

I am adding SSL handling in the server code so this URL works as written.

> **Cost note:** RDS is the main item that costs money once credits run out. Delete the instance (take a final snapshot) after the review period.

---

## Part 5 · EC2 server (20 min)

### 5.1 Key pair

EC2 → **Key Pairs** → **Create key pair** → name `vantage-key`, type **RSA**, format **`.pem`** → downloads once. Move it and lock it:

```bash
mv ~/Downloads/vantage-key.pem ~/.ssh/ && chmod 400 ~/.ssh/vantage-key.pem
```

### 5.2 Launch

EC2 → **Instances** → **Launch instances**.

- Name: `vantage-api`
- AMI: **Amazon Linux 2023** (64-bit **x86**)
- Instance type: **`t3.micro`** (1 GB RAM; add swap in 5.4)
- Key pair: `vantage-key`
- Network settings → **Edit** → select existing security group `vantage-ec2-sg`; auto-assign public IP: Enable
- Storage: **20 GiB gp3**
- **Advanced details** → **IAM instance profile** → `vantage-ec2-role`
- **Launch instance**

### 5.3 Elastic IP (a fixed address)

Without this the public IP changes on every stop/start, and DuckDNS would point at nothing.

EC2 → **Elastic IPs** → **Allocate Elastic IP address** → Allocate → select it → **Actions → Associate Elastic IP address** → your instance → Associate. **Write down this IP: `EC2_IP`.**

(An Elastic IP attached to a running instance is free. An unattached one is billed, so release it if you delete the instance.)

### 5.4 Log in and prepare the box

```bash
ssh -i ~/.ssh/vantage-key.pem ec2-user@EC2_IP
```

Then on the server:

```bash
# Docker + compose plugin
sudo dnf install -y docker
sudo systemctl enable --now docker
sudo usermod -aG docker ec2-user
sudo mkdir -p /usr/local/lib/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

# 2 GB swap file so 1 GB RAM does not run out
sudo dd if=/dev/zero of=/swapfile bs=128M count=16
sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

exit
```

Log in again (so the `docker` group applies) and check:

```bash
ssh -i ~/.ssh/vantage-key.pem ec2-user@EC2_IP
docker --version && docker compose version && free -h
```

### 5.5 Prove the role works (no keys on this machine)

```bash
aws ecr get-login-password --region ap-south-1 \
  | docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com
```

`Login Succeeded` means the box can pull images with only its role.

### 5.6 Prove the box can reach the database

```bash
docker run --rm -it postgres:17-alpine \
  psql "postgresql://vantage_admin:PASSWORD@ENDPOINT:5432/vantage?sslmode=require" -c "select version();"
```

You should see the Postgres version. If it hangs, the security group rule (4.1 Group B) is wrong. If it says "password authentication failed", the password is wrong.

---

## Part 6 · DuckDNS name (5 min)

1. Go to https://www.duckdns.org and sign in with GitHub.
2. In **domains**, type a name such as `vantage-aditya`, click **add domain**.
3. In the **current ip** box next to it, paste `EC2_IP` and click **update ip**.
4. Copy your **token** from the top of the page. Keep it private (it controls your domains). I do not need it.

Your API address is `https://vantage-aditya.duckdns.org`. Check the name resolves:

```bash
nslookup vantage-aditya.duckdns.org
```

The answer must be `EC2_IP`.

---

## Part 7 · Vercel (10 min)

1. https://vercel.com → sign up with GitHub.
2. **Add New → Project** → import `nallaaditya/vantage` (give Vercel access to that repo only).
3. Settings on the import screen:
   - **Root Directory:** `client`
   - Framework preset: **Vite** (auto)
   - Build command and output: leave the defaults (`client/vercel.json` already has the SPA rewrite so deep links such as `/branches/B3` do not 404)
   - **Environment variables:** `VITE_API_URL` = `https://vantage-aditya.duckdns.org` (just the host: the app adds `/api/v1` itself)
4. Deploy. It may fail on the first try if the API address is not reachable yet; that is fine, the website still builds.
5. Copy the production URL (`https://YOUR-APP.vercel.app`).
6. Go back to **S3 CORS (1.2)** and put this exact URL in `AllowedOrigins`.
7. The same URL goes in the API's `CORS_ORIGINS` (I will show where in the deploy files).

Vercel redeploys on every push to `main`.

---

## Part 8 · What you send me back

When done, paste the output of these. **Never paste passwords, the DuckDNS token, `.pem` contents, or access keys.**

```bash
aws sts get-caller-identity --profile vantage
aws s3api get-bucket-cors --bucket BUCKET --profile vantage
aws s3api get-public-access-block --bucket BUCKET --profile vantage
aws ecr describe-repositories --repository-names vantage-api --region ap-south-1 --profile vantage
aws rds describe-db-instances --db-instance-identifier vantage-db --region ap-south-1 --profile vantage \
  --query 'DBInstances[0].[DBInstanceStatus,Engine,EngineVersion,DBInstanceClass,PubliclyAccessible]'
aws ec2 describe-instances --filters Name=tag:Name,Values=vantage-api --region ap-south-1 --profile vantage \
  --query 'Reservations[].Instances[].[State.Name,InstanceType,PublicIpAddress,IamInstanceProfile.Arn]'
nslookup vantage-aditya.duckdns.org
```

And tell me:

- `ACCOUNT_ID`, bucket name, DuckDNS hostname, Vercel URL, RDS endpoint (the endpoint is not a secret on its own).
- The result of 5.5 (`Login Succeeded`) and 5.6 (version line).

The RDS password stays with you: it goes only in the `.env` file on the EC2 box, which I will show you how to create.

---

## Troubleshooting quick list

| Symptom                                          | Likely cause                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `ssh: connect timed out`                         | Your IP changed → edit the SSH rule in `vantage-ec2-sg`.                                 |
| `Permission denied (publickey)`                  | Wrong user (`ec2-user`) or key not `chmod 400`.                                          |
| `no basic auth credentials` on pull              | Docker login to ECR not done, or role not attached to the instance.                      |
| psql hangs from EC2                              | `vantage-rds-sg` does not allow `vantage-ec2-sg` on 5432.                                |
| `database "vantage" does not exist`              | "Initial database name" was left empty. `CREATE DATABASE vantage;` as master user.       |
| Upload fails after the first part, no ETag error | CORS missing `ExposeHeaders: ["ETag"]` or the Vercel origin missing in `AllowedOrigins`. |
| Browser says mixed content / blocked             | API called over `http://`. Use the `https://` DuckDNS name.                              |
| Caddy cannot get a certificate                   | Port 80 closed in the security group, or DuckDNS points at the wrong IP.                 |

## Cost summary

| Item                        | Cost while on credits | After              |
| --------------------------- | --------------------- | ------------------ |
| EC2 `t3.micro` + 20 GB      | covered               | about ₹900/month   |
| RDS `db.t4g.micro` + 20 GB  | covered               | about ₹1,400/month |
| S3, ECR (small)             | pennies               | pennies            |
| Elastic IP (attached)       | free                  | free               |
| DuckDNS, Vercel hobby, Groq | free                  | free               |

Prices are approximate. The budget alarm in 0.1 is your safety net. After the review is over: stop EC2, delete RDS (keep a snapshot if you want), release the Elastic IP.
