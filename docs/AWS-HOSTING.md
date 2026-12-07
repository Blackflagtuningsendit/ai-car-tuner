# AWS hosting option for blackflagtuning.com

The site is a **static** shop + desk (~286 KB of HTML/CSS/JS). No server, database, or Node runtime is required for what is live today.

## Recommendation: Amplify Hosting

| Piece | Choice | Why |
| --- | --- | --- |
| Hosting | **AWS Amplify Hosting** | Default for static sites: Git deploy, HTTPS, CDN, custom domain |
| Source | GitHub `Blackflagtuningsendit/ai-car-tuner` | Same repo you already push to |
| Domain | `blackflagtuning.com` + `www` | Amplify issues the certificate; you keep Outlook MX on GoDaddy |
| Region | `us-east-1` | Lowest Amplify friction for a US shop |

Do **not** use Elastic Beanstalk, Fargate, or EC2 for this app. Those would add servers and cost with no benefit until you add a real API or checkout backend.

## Monthly cost (us-east-1 assumptions)

Assumptions: ~300 MB site artifacts on the CDN edge cache over a month, **5 GB** transferred to visitors, **20** Git builds/month at ~1 minute each, no WAF add-on, no SSR.

| Line | Free tier (first 12 months) | After free tier |
| --- | --- | --- |
| Build minutes | 20 × $0 (under 1,000 free) | 20 × $0.01 ≈ **$0.20** |
| CDN storage | under 5 GB free | ~0.3 GB × $0.023 ≈ **$0.01** |
| Data transfer out | under 15 GB free | 5 GB × $0.15 ≈ **$0.75** |
| SSL / custom domain | included | included |
| **Total** | **~$0–1** | **~$1–3** |

That matches AWS’s own static-site guidance of about **$1–3/month** outside Free Tier for a personal/small business site. GitHub Pages is still $0; Amplify is the move when you want AWS CDN, managed certs, preview branches, or a path to Cognito/checkout later.

Optional later (not in this estimate): Amplify WAF (~$15/app/month + WAF rules), Cognito auth, Lambda quote intake.

## What stays on GoDaddy / Microsoft 365

- Nameservers can stay on GoDaddy.
- Point **A / CNAME** at Amplify’s targets once Amplify shows them (same idea as today’s GitHub Pages records).
- Leave **MX**, **SPF**, and Microsoft CNAMEs alone so `tune@` / `scott@` keep working.

## How to deploy (needs your AWS login)

1. In AWS Amplify console: **New app → Host web app → GitHub → `ai-car-tuner` → `main`**.
2. Build settings should pick up `amplify.yml` (static, no compile).
3. After the first green deploy, **Domain management → Add domain → blackflagtuning.com**.
4. Update GoDaddy DNS to the Amplify records; wait for HTTPS.
5. Only then turn off GitHub Pages custom domain so you are not fighting two hosts.

No production deploy was run from this chat. Say the word if you want the Amplify app created next.
