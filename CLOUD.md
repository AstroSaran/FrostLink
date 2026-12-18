# AWS launch checklist

This is a deployment candidate for a limited training session. The offline build works without deploying anything. A live deployment creates billable resources. No pricing cap is enforced by this template.

## Architecture

An API Gateway HTTP API passes requests to a Node.js 24 Lambda. The function serves the static UI and checks a team key for API access. It runs Cedar and the same shift logic as the portable build. Each shift is a DynamoDB item. Every mutation reads the latest item consistently, rechecks the rules and writes with a revision condition. If another writer wins, the function reads again and retries up to five attempts. This is optimized for a small training desk, not citywide operations.

Separate browser sessions use the same team key and shift name to see the same simulated inventory. The browser keeps the key in memory. Reloading requires entering it again. Anyone with the demo key can modify any training shift. The root UI and assets are public after deployment. This is not individual user authentication. Do not use real case data.

The service refuses expired trials after 60 seconds. A training shift expires after 24 hours. Expired records are eligible for asynchronous DynamoDB TTL cleanup. API Gateway throttling is configured at five requests per second with a burst of twenty. Public API calls can still incur costs, including unauthorized calls. Log retention is three days. The optional Amazon Nova Lite integration is off by default. The local phrase suggester and Cedar policy require no model calls.

## Prepare and validate

Use a clean checkout, Node.js 24, AWS CLI and AWS SAM CLI. Use short-lived credentials for the intended sandbox account. The region below is an example. Check regional model availability and data processing requirements before enabling Bedrock.

```sh
npm ci
npm test
npm run build
npm run stage
sam validate --lint --template-file template.yaml --region us-east-1
aws sts get-caller-identity
```

The staging script copies an allowlist of runtime files to .stage. Run it again after source changes. The Lambda runtime supplies the AWS SDK v3. Do not include developer databases, keys or archives. Run the deployment from the project root using template.yaml and the prebuilt directory, without a separate sam build step.

## Only after approving the AWS budget

1. Confirm the AWS account, service charges, region, budget alerts and shutdown time. Alerts are not a hard cap. Keep Bedrock disabled for the first run.
2. Create a random passphrase with at least 32 random bytes in a trusted password manager. Use only its SHA-256 digest for DemoKeyHash. Never commit or publish either value. PowerShell 7 can compute it without putting the passphrase in command history.

```powershell
$key = Read-Host 'Team demo key' -MaskInput
$digest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($key))).ToLowerInvariant()
Remove-Variable key
sam deploy --template-file template.yaml --stack-name frostlink-demo --region us-east-1 --resolve-s3 --capabilities CAPABILITY_IAM --confirm-changeset --parameter-overrides "DemoKeyHash=$digest" "EnableBedrock=false"
```

3. Review the proposed changes before executing. The stack includes API Gateway, a Lambda function and role, logs and one on-demand table. SAM can create a managed S3 bucket for artifacts. No domain or external API keys are required.
4. Open the DemoUrl stack output in two browser sessions. Use the original team key and the same short lowercase shift name. Test a simultaneous reservation, verify the other session gets a conflict and inspect Activity. Confirm a different shift starts independently.
5. Optional Bedrock testing requires model access and a separate cost review. Set EnableBedrock=true only after checking regional single-region availability of amazon.nova-lite-v1:0. The explicit Nova button sends a short fictional phrase. The model cannot set priority or commit reservations. Invalid output requires manual review. Do not record the passphrase on video.
6. For shutdown, verify stack identity and preserve any desired synthetic evidence before deleting the demo stack with sam delete --stack-name frostlink-demo --region us-east-1. This removes stack data. Check the SAM artifact bucket and billing console for any remaining resources.

## Verification boundary

The test suite injects an in-memory store with conditional write semantics and a stub extraction provider. This checks request handling and retry logic. A live deployment, AWS IAM permissions, API Gateway routing, Bedrock output and billing require a separate live test.
