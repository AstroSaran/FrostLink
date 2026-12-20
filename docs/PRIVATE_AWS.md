# Private AWS architecture

This project uses AWS open-source Cedar locally. The SAM template is an optional IAM-only backend. No deployed endpoint is claimed.

## Scope

The private SAM stack has one IAM-invoked Lambda, one DynamoDB table with conditional writes and item expiry, an execution role and a one-day log group. It creates no API Gateway or function URL. The desk uses Node.js 24, 512 MB and a 25 second timeout. The role is scoped to table GetItem and PutItem for state operations. The desktop holds the AWS session outside the browser. The bundled Cedar policy checks each proposed assignment. Treat every case as an anonymous test. There is no real dispatch or partner account.

The stand-alone HTML is always offline for inventory. The optional authenticated desktop mode calls Lambda synchronously for structured workflow operations. Text inference is local. Browser speech can use a browser vendor and should stay disabled for confidential input. The private stack omits the photo, video, browser UI and all local shift records. No demo key is required for direct IAM invocation. Private access is to a shared review account, without per-worker authorization.

## Verification without an AWS account

Inside the extracted private archive run `node cloud/check-private.js` using Node 24. The bundled check exercises the actual handler, Cedar and DynamoDB adapter with a local SDK substitute. No credentials or network are required. In the full project run `node --test` for the desktop bridge tests, then `python cloud/package_private.py` to rebuild and test the private bundle in a fresh directory. The source release contains the desktop client. The smaller private archive contains the backend only.

## Deployment prerequisites

1. Use an activated AWS account that expressly permits this project and has verified personal-spend protection. AWS Builder ID alone is separate from a resource account. Do not use a restricted workshop or a personal paid account. Verify any plan, regions, eligible credit services, expiration and limits beforehand. This build does not query Billing automatically.
2. Keep all resources private. In the private archive validate `private.yaml` with the SAM CLI, review a non-executing change set, and use a dedicated private packaging bucket. SAM packaging may itself incur charges. Use an AWS CLI v2 short-lived profile and an approved region. Use a stack name such as `frostlink-review`. The optional separate budget template provides alerts only and cannot prevent charges. Never use the public template for this path.
3. Only after those checks, use an approved CloudFormation change set to deploy the private template. Supply a UTC epoch-second SessionEndsAt less than 15 minutes from the intended desktop start, with EnableVerification false for normal use. The default value of zero closes the handler. The Lambda rejects expired requests or a deadline more than one hour away. Grant the desktop identity lambda:InvokeFunction only on the specific output function ARN. Neither a local request limit nor application expiry is a cloud spending cap.
4. After credit protection is independently confirmed, start the full project via `npm run start:private` in a session with the four environment settings below. None are embedded in the app. The launcher refuses a mismatched existing desktop mode. Use a clean authenticated session. Confirm the Private AWS label on the dashboard before using the shared exercise. The authenticated API is loopback only.
5. A failed or timed-out write may already have committed. Check the shared activity and inventory before retrying. A failure never redirects the write to local inventory. The portable file can be opened separately for local review and does not replicate offline writes.
6. The desktop closes at its deadline. The Lambda stops accepting work at the stack deadline, but the stack, table, logs and packaging objects can persist. DynamoDB TTL is asynchronous. Review and remove dedicated test resources and versions under account-owner control when the authorized test ends. Review actual costs and credits in Billing.

| Process setting | Meaning |
|---|---|
| FROSTLINK_FUNCTION_ARN | Exact private stack InvokeFunction output with a FrostLink name |
| FROSTLINK_END_UTC | Session end in Unix seconds, in the future and at most 15 minutes away |
| FROSTLINK_CALL_LIMIT | 1 to 100 attempted calls per launcher process including automatic reads |
| FROSTLINK_COVERAGE_VERIFIED | Set to yes only after checking coverage independently. This is an operator attestation. |

Runtime credentials come from the AWS CLI profile chain. Use no pasted secrets or long-lived access keys. The bridge requests one attempt, uses temporary payload and response files and removes them on completion. The private code includes direct inference tests only when EnableVerification is explicitly enabled. No public access can be granted from the portal.

References include [AWS Builder ID](https://docs.aws.amazon.com/signin/latest/userguide/sign-in-builder-id.html), [Lambda Invoke](https://docs.aws.amazon.com/lambda/latest/api/API_Invoke.html), [AWS CLI invoke](https://docs.aws.amazon.com/cli/latest/reference/lambda/invoke.html) and [AWS SAM](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/what-is-sam.html).
