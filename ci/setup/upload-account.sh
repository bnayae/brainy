#!/usr/bin/env bash
# Makes the account that uploads brainy to Google Play. Run once by the owner in Google Cloud Shell; safe to run again.
# No key is made: GitHub signs in for a few minutes at a time, and only from main of this one repository.
# The account can do nothing until it is invited in Play Console.
set -euo pipefail
P="${1:-eshet-brainy}"
REPO="bnayae/brainy" REPO_ID=1515235528
SA="play-upload@$P.iam.gserviceaccount.com"
q() { "$@" >/dev/null 2>&1; }

q gcloud projects describe "$P" || gcloud projects create "$P" --name brainy ||
  { echo "STOPPED: Google didn't make the project \"$P\". Send Claude the lines above."; exit 1; }
gcloud services enable androidpublisher.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com --project "$P"
q gcloud iam service-accounts describe "$SA" --project "$P" ||
  gcloud iam service-accounts create play-upload --project "$P" --display-name "brainy: upload to Play Internal testing"
q gcloud iam workload-identity-pools describe github --project "$P" --location global ||
  gcloud iam workload-identity-pools create github --project "$P" --location global --display-name GitHub
q gcloud iam workload-identity-pools providers describe github --project "$P" --location global --workload-identity-pool github ||
  gcloud iam workload-identity-pools providers create-oidc github --project "$P" --location global --workload-identity-pool github \
    --issuer-uri https://token.actions.githubusercontent.com \
    --attribute-mapping "google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
    --attribute-condition "assertion.repository_id=='$REPO_ID' && assertion.ref=='refs/heads/main'"
N="$(gcloud projects describe "$P" --format 'value(projectNumber)')"
MEMBER="principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPO_ID"
# A new account can take a minute to be known everywhere.
done_=""
for _ in 1 2 3 4 5 6; do
  if q gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$P" --role roles/iam.workloadIdentityUser --member "$MEMBER"; then done_=1; break; fi
  sleep 10
done
[ -n "$done_" ] || { echo "STOPPED: couldn't let $REPO use the account. Run the same line again in a minute."; exit 1; }
printf '\nDONE. Copy these two lines to Claude (they are not secrets):\nPLAY_UPLOAD_ACCOUNT=%s\nGOOGLE_WIF_PROVIDER=projects/%s/locations/global/workloadIdentityPools/github/providers/github\n' "$SA" "$N"
