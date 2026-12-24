#!/usr/bin/env bash
set -euo pipefail

export AWS_DEFAULT_REGION="${AWS_REGION:-us-east-1}"
REGION="$AWS_DEFAULT_REGION"
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"

PREFIX="abt-studio-empire-saves"
BUCKET="${PREFIX}-${ACCOUNT_ID}"
AUTH_TABLE="${PREFIX}-auth"
SLOTS_TABLE="${PREFIX}-slots"
ROLE_NAME="${PREFIX}-lambda-role"
FN_NAME="${PREFIX}-api"
API_NAME="${PREFIX}-api"
TAGS_JSON='[{"Key":"Project","Value":"ABTBlog"},{"Key":"Service","Value":"StudioEmpireCloudSaves"}]'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAMBDA_DIR="${SCRIPT_DIR}/lambda"
ZIP_FILE="/tmp/${FN_NAME}.zip"

echo "==> Checking Lambda syntax"
node --check "${LAMBDA_DIR}/index.mjs"

echo "==> 1. S3 bucket: ${BUCKET} (${REGION})"
if ! aws s3api head-bucket --bucket "${BUCKET}" 2>/dev/null; then
  if [ "${REGION}" = "us-east-1" ]; then
    aws s3api create-bucket --bucket "${BUCKET}" >/dev/null
  else
    aws s3api create-bucket --bucket "${BUCKET}" --create-bucket-configuration LocationConstraint="${REGION}" >/dev/null
  fi
fi

aws s3api put-public-access-block --bucket "${BUCKET}" --public-access-block-configuration   BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket "${BUCKET}" --server-side-encryption-configuration   '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws s3api put-bucket-versioning --bucket "${BUCKET}" --versioning-configuration Status=Enabled
aws s3api put-bucket-lifecycle-configuration --bucket "${BUCKET}" --lifecycle-configuration '{
  "Rules": [
    {
      "ID": "cap-noncurrent-versions",
      "Status": "Enabled",
      "Filter": { "Prefix": "saves/" },
      "NoncurrentVersionExpiration": {
        "NoncurrentDays": 30,
        "NewerNoncurrentVersions": 5
      },
      "AbortIncompleteMultipartUpload": {
        "DaysAfterInitiation": 1
      }
    }
  ]
}'
aws s3api put-bucket-tagging --bucket "${BUCKET}" --tagging "{\"TagSet\":${TAGS_JSON}}"

echo "==> 2. DynamoDB tables: ${AUTH_TABLE}, ${SLOTS_TABLE}"
if ! aws dynamodb describe-table --table-name "${AUTH_TABLE}" >/dev/null 2>&1; then
  aws dynamodb create-table     --table-name "${AUTH_TABLE}"     --attribute-definitions AttributeName=pk,AttributeType=S AttributeName=sk,AttributeType=S     --key-schema AttributeName=pk,KeyType=HASH AttributeName=sk,KeyType=RANGE     --billing-mode PAY_PER_REQUEST     --tags Key=Project,Value=ABTBlog Key=Service,Value=StudioEmpireCloudSaves >/dev/null
  aws dynamodb wait table-exists --table-name "${AUTH_TABLE}"
fi

TTL_STATUS="$(aws dynamodb describe-time-to-live --table-name "${AUTH_TABLE}" --query 'TimeToLiveDescription.TimeToLiveStatus' --output text)"
if [ "${TTL_STATUS}" != "ENABLED" ] && [ "${TTL_STATUS}" != "ENABLING" ]; then
  aws dynamodb update-time-to-live     --table-name "${AUTH_TABLE}"     --time-to-live-specification Enabled=true,AttributeName=ttl >/dev/null
fi

if ! aws dynamodb describe-table --table-name "${SLOTS_TABLE}" >/dev/null 2>&1; then
  aws dynamodb create-table     --table-name "${SLOTS_TABLE}"     --attribute-definitions AttributeName=userId,AttributeType=S AttributeName=slot,AttributeType=S     --key-schema AttributeName=userId,KeyType=HASH AttributeName=slot,KeyType=RANGE     --billing-mode PAY_PER_REQUEST     --tags Key=Project,Value=ABTBlog Key=Service,Value=StudioEmpireCloudSaves >/dev/null
  aws dynamodb wait table-exists --table-name "${SLOTS_TABLE}"
fi

echo "==> 3. IAM role: ${ROLE_NAME}"
TRUST_POLICY='{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "lambda.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}'
if ! aws iam get-role --role-name "${ROLE_NAME}" >/dev/null 2>&1; then
  aws iam create-role     --role-name "${ROLE_NAME}"     --assume-role-policy-document "${TRUST_POLICY}"     --tags Key=Project,Value=ABTBlog Key=Service,Value=StudioEmpireCloudSaves >/dev/null
  aws iam attach-role-policy     --role-name "${ROLE_NAME}"     --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
  sleep 8
fi

ROLE_ARN="$(aws iam get-role --role-name "${ROLE_NAME}" --query 'Role.Arn' --output text)"
INLINE_POLICY="{
  \"Version\": \"2012-10-17\",
  \"Statement\": [
    {
      \"Effect\": \"Allow\",
      \"Action\": [
        \"dynamodb:GetItem\",
        \"dynamodb:PutItem\",
        \"dynamodb:UpdateItem\",
        \"dynamodb:DeleteItem\",
        \"dynamodb:Query\",
        \"dynamodb:BatchWriteItem\"
      ],
      \"Resource\": [
        \"arn:aws:dynamodb:${REGION}:${ACCOUNT_ID}:table/${AUTH_TABLE}\",
        \"arn:aws:dynamodb:${REGION}:${ACCOUNT_ID}:table/${SLOTS_TABLE}\"
      ]
    },
    {
      \"Effect\": \"Allow\",
      \"Action\": [
        \"s3:GetObject\",
        \"s3:PutObject\",
        \"s3:DeleteObject\",
        \"s3:DeleteObjectVersion\",
        \"s3:ListBucket\",
        \"s3:ListBucketVersions\"
      ],
      \"Resource\": [
        \"arn:aws:s3:::${BUCKET}\",
        \"arn:aws:s3:::${BUCKET}/*\"
      ]
    }
  ]
}"
aws iam put-role-policy   --role-name "${ROLE_NAME}"   --policy-name StudioEmpireCloudSavesPolicy   --policy-document "${INLINE_POLICY}"

echo "==> 4. Package & deploy Lambda: ${FN_NAME}"
rm -f "${ZIP_FILE}"
(cd "${LAMBDA_DIR}" && python3 -c '
import zipfile
with zipfile.ZipFile("'"${ZIP_FILE}"'", "w", zipfile.ZIP_DEFLATED) as z:
    z.write("index.mjs", "index.mjs")
')

ENV_VARS="Variables={AUTH_TABLE=${AUTH_TABLE},SLOTS_TABLE=${SLOTS_TABLE},SAVES_BUCKET=${BUCKET},SESSION_TTL_DAYS=30,MAX_SAVE_BYTES=5242880}"
if ! aws lambda get-function --function-name "${FN_NAME}" >/dev/null 2>&1; then
  aws lambda create-function     --function-name "${FN_NAME}"     --runtime nodejs22.x     --role "${ROLE_ARN}"     --handler index.handler     --zip-file "fileb://${ZIP_FILE}"     --timeout 15     --memory-size 512     --environment "${ENV_VARS}"     --tags Project=ABTBlog,Service=StudioEmpireCloudSaves >/dev/null
  aws lambda wait function-active-v2 --function-name "${FN_NAME}"
else
  aws lambda update-function-code     --function-name "${FN_NAME}"     --zip-file "fileb://${ZIP_FILE}" >/dev/null
  aws lambda wait function-updated-v2 --function-name "${FN_NAME}"
  aws lambda update-function-configuration     --function-name "${FN_NAME}"     --runtime nodejs22.x     --timeout 15     --memory-size 512     --environment "${ENV_VARS}" >/dev/null
  aws lambda wait function-updated-v2 --function-name "${FN_NAME}"
fi
rm -f "${ZIP_FILE}"

FN_ARN="$(aws lambda get-function --function-name "${FN_NAME}" --query 'Configuration.FunctionArn' --output text)"

echo "==> 5. API Gateway HTTP API v2: ${API_NAME}"
API_ID="$(aws apigatewayv2 get-apis --query "Items[?Name=='${API_NAME}'].ApiId | [0]" --output text)"
if [ -z "${API_ID}" ] || [ "${API_ID}" = "None" ]; then
  API_ID="$(aws apigatewayv2 create-api     --name "${API_NAME}"     --protocol-type HTTP     --tags Project=ABTBlog,Service=StudioEmpireCloudSaves     --query ApiId --output text)"
fi

INTEGRATION_ID="$(aws apigatewayv2 get-integrations --api-id "${API_ID}" --query 'Items[0].IntegrationId' --output text)"
if [ -z "${INTEGRATION_ID}" ] || [ "${INTEGRATION_ID}" = "None" ]; then
  INTEGRATION_ID="$(aws apigatewayv2 create-integration     --api-id "${API_ID}"     --integration-type AWS_PROXY     --integration-uri "${FN_ARN}"     --payload-format-version 2.0     --query IntegrationId --output text)"
fi

EXISTING_ROUTES="$(aws apigatewayv2 get-routes --api-id "${API_ID}" --query 'Items[].RouteKey' --output text)"
for ROUTE in   "GET /health"   "POST /auth/register"   "POST /auth/login"   "POST /auth/logout"   "DELETE /account"   "GET /saves"   "GET /saves/{slot}"   "PUT /saves/{slot}"   "DELETE /saves/{slot}"   "OPTIONS /{proxy+}"; do
  if ! echo "${EXISTING_ROUTES}" | grep -Fq "${ROUTE}"; then
    aws apigatewayv2 create-route       --api-id "${API_ID}"       --route-key "${ROUTE}"       --target "integrations/${INTEGRATION_ID}" >/dev/null
  fi
done

if ! aws apigatewayv2 get-stage --api-id "${API_ID}" --stage-name '$default' >/dev/null 2>&1; then
  aws apigatewayv2 create-stage     --api-id "${API_ID}"     --stage-name '$default'     --auto-deploy     --default-route-settings ThrottlingRateLimit=20,ThrottlingBurstLimit=40 >/dev/null
else
  aws apigatewayv2 update-stage     --api-id "${API_ID}"     --stage-name '$default'     --auto-deploy     --default-route-settings ThrottlingRateLimit=20,ThrottlingBurstLimit=40 >/dev/null
fi

aws lambda add-permission   --function-name "${FN_NAME}"   --statement-id "apigwv2-${API_ID}"   --action lambda:InvokeFunction   --principal apigateway.amazonaws.com   --source-arn "arn:aws:execute-api:${REGION}:${ACCOUNT_ID}:${API_ID}/*/*" >/dev/null 2>&1 || true

API_ENDPOINT="$(aws apigatewayv2 get-api --api-id "${API_ID}" --query ApiEndpoint --output text)"

echo ""
echo "=== DEPLOY COMPLETE ==="
echo "REGION=${REGION}"
echo "BUCKET=${BUCKET}"
echo "AUTH_TABLE=${AUTH_TABLE}"
echo "SLOTS_TABLE=${SLOTS_TABLE}"
echo "LAMBDA=${FN_NAME}"
echo "API_ID=${API_ID}"
echo "API_ENDPOINT=${API_ENDPOINT}"
