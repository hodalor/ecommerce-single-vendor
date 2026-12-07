#!/usr/bin/env bash
# One-shot deploy of the EBK API to Cloud Run.
# Prerequisites: gcloud auth login && gcloud config set project YOUR_PROJECT_ID
#
# Usage:
#   chmod +x deploy.sh
#   ./deploy.sh
#   REGION=europe-west1 SERVICE=ebk-api ./deploy.sh

set -euo pipefail

SERVICE="${SERVICE:-ebk-api}"
REGION="${REGION:-europe-west1}"
REPO="${REPO:-ebk}"
PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"

if [[ -z "${PROJECT_ID}" || "${PROJECT_ID}" == "(unset)" ]]; then
  echo "Set a GCP project: gcloud config set project YOUR_PROJECT_ID"
  exit 1
fi

IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/${SERVICE}"

echo "→ Ensuring Artifact Registry repo '${REPO}' exists in ${REGION}…"
gcloud artifacts repositories describe "${REPO}" --location="${REGION}" >/dev/null 2>&1 \
  || gcloud artifacts repositories create "${REPO}" \
       --repository-format=docker \
       --location="${REGION}" \
       --description="EBK container images"

echo "→ Building ${IMAGE}:latest"
gcloud builds submit --tag "${IMAGE}:latest" .

echo "→ Deploying Cloud Run service '${SERVICE}'"
gcloud run deploy "${SERVICE}" \
  --image "${IMAGE}:latest" \
  --region "${REGION}" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 10 \
  --timeout 60s

URL="$(gcloud run services describe "${SERVICE}" --region "${REGION}" --format='value(status.url)')"
echo ""
echo "Deployed: ${URL}"
echo ""
echo "Next — set env vars on the service (Console → Cloud Run → ${SERVICE} → Edit & deploy new revision → Variables):"
echo "  MONGODB_URI"
echo "  JWT_SECRET"
echo "  CLIENT_ORIGINS=https://YOUR-STORE.netlify.app,https://YOUR-ADMIN.netlify.app"
echo "  PUBLIC_API_URL=${URL}"
echo "  WEB_URL=https://YOUR-STORE.netlify.app"
echo "  GCS_BUCKET / GCS_PROJECT_ID / GCS_CREDENTIALS_BASE64  (recommended in production)"
echo "  PAYSTACK_SECRET_KEY / PAYSTACK_PUBLIC_KEY"
echo ""
echo "Then on each Netlify site set: VITE_API_URL=${URL}"
echo "Paystack webhook: ${URL}/api/payments/paystack/webhook"
