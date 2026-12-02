import { queryOne, run } from "./db";
import crypto from "crypto";

const CANVA_API = "https://api.canva.com/rest/v1";
const CANVA_AUTH = "https://www.canva.com/api/oauth"; // used for the user-facing /authorize step only
const CANVA_TOKEN_URL = "https://api.canva.com/rest/v1/oauth/token"; // token exchange/refresh live on the API host, not www.canva.com

const CLIENT_ID = process.env.CANVA_CLIENT_ID!;
const CLIENT_SECRET = process.env.CANVA_CLIENT_SECRET!;
const REDIRECT_URI = process.env.CANVA_REDIRECT_URI!;
export const BRAND_TEMPLATE_ID = process.env.CANVA_BRAND_TEMPLATE_ID!;

// Scopes matching what was enabled in the Canva Developer Portal app.
const SCOPES = [
  "app:read",
  "app:write",
  "asset:read",
  "asset:write",
  "brandtemplate:content:read",
  "brandtemplate:content:write",
  "brandtemplate:meta:read",
  "design:content:read",
  "design:content:write",
  "design:meta:read",
  "design:meta:write",
].join(" ");

interface TokenRow {
  id: number;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  scope: string | null;
  updated_at: string;
}

function basicAuthHeader() {
  return "Basic " + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
}

/** PKCE: Canva's Connect API requires a code_verifier/code_challenge pair. */
export function generatePkcePair() {
  const verifier = crypto.randomBytes(64).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function buildAuthorizeUrl(state: string, codeChallenge: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return `${CANVA_AUTH}/authorize?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, codeVerifier: string) {
  const res = await fetch(CANVA_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basicAuthHeader(),
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: codeVerifier,
      redirect_uri: REDIRECT_URI,
    }),
  });
  if (!res.ok) {
    const bodyText = await res.text();
    // Log the full response for debugging, but never let it flow into a
    // redirect URL -- a verbose error body can blow past URL/header length
    // limits and crash the whole request instead of showing a clean error.
    console.error("Canva token exchange failed:", res.status, bodyText);
    // TEMPORARY: surface a capped snippet of the real reason for debugging.
    throw new Error(`Canva token exchange failed (${res.status}): ${bodyText.slice(0, 180)}`);
  }
  const json = await res.json();
  await saveTokens(json);
  return json;
}

async function saveTokens(json: any) {
  const expiresAt = Date.now() + json.expires_in * 1000;
  await run(
    `INSERT INTO canva_tokens (id, access_token, refresh_token, expires_at, scope, updated_at)
     VALUES (1, $1, $2, $3, $4, NOW())
     ON CONFLICT (id) DO UPDATE SET
       access_token = excluded.access_token,
       refresh_token = excluded.refresh_token,
       expires_at = excluded.expires_at,
       scope = excluded.scope,
       updated_at = NOW()`,
    [json.access_token, json.refresh_token, expiresAt, json.scope ?? null]
  );
}

export async function getStoredTokens(): Promise<TokenRow | undefined> {
  return queryOne<TokenRow>("SELECT * FROM canva_tokens WHERE id = 1");
}

export async function isConnected(): Promise<boolean> {
  return !!(await getStoredTokens());
}

async function refreshTokens(refreshToken: string) {
  const res = await fetch(CANVA_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: basicAuthHeader(),
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
  if (!res.ok) {
    throw new Error(`Canva token refresh failed: ${res.status} ${await res.text()}`);
  }
  const json = await res.json();
  saveTokens(json);
  return json;
}

/** Returns a valid access token, refreshing it first if it's expired or close to it. */
export async function getAccessToken(): Promise<string> {
  const row = await getStoredTokens();
  if (!row) throw new Error("Canva is not connected yet. Visit Settings > Canva to connect.");
  const bufferMs = 60_000;
  if (Date.now() > row.expires_at - bufferMs) {
    const refreshed = await refreshTokens(row.refresh_token);
    return refreshed.access_token;
  }
  return row.access_token;
}

async function canvaFetch(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${CANVA_API}${path}`, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Canva API ${path} failed: ${res.status} ${body}`);
  }
  return res.json();
}

/** Upload an image (as a Buffer) as a Canva asset. Returns the asset job, poll for completion. */
export async function uploadAsset(buffer: Buffer, fileName: string): Promise<string> {
  const token = await getAccessToken();
  const res = await fetch(`${CANVA_API}/asset-uploads`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
      "Asset-Upload-Metadata": JSON.stringify({ name_base64: Buffer.from(fileName).toString("base64") }),
    },
    body: new Uint8Array(buffer),
  });
  if (!res.ok) throw new Error(`Canva asset upload failed: ${res.status} ${await res.text()}`);
  const job = await res.json();
  const jobId = job.job.id;

  // Poll until the upload job completes
  for (let i = 0; i < 20; i++) {
    const status = await canvaFetch(`/asset-uploads/${jobId}`);
    if (status.job.status === "success") {
      return status.job.asset.id;
    }
    if (status.job.status === "failed") {
      throw new Error(`Canva asset upload job failed: ${JSON.stringify(status.job.error)}`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Canva asset upload timed out");
}

export interface AutofillData {
  [field: string]: { type: "text"; text: string } | { type: "image"; asset_id: string };
}

export async function autofillDesign(title: string, data: AutofillData) {
  const job = await canvaFetch(`/autofills`, {
    method: "POST",
    body: JSON.stringify({
      brand_template_id: BRAND_TEMPLATE_ID,
      title,
      data,
    }),
  });
  const jobId = job.job.id;
  for (let i = 0; i < 30; i++) {
    const status = await canvaFetch(`/autofills/${jobId}`);
    if (status.job.status === "success") {
      return status.job.result.design; // { id, url, ... }
    }
    if (status.job.status === "failed") {
      throw new Error(`Canva autofill job failed: ${JSON.stringify(status.job.error)}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("Canva autofill job timed out");
}

/**
 * Export a design in a given format and return the resulting (expiring)
 * download URL. "png" is used for the shareable preview/web image; "pdf"
 * is used for a print-quality copy.
 */
export async function exportDesign(designId: string, format: "png" | "pdf" = "png"): Promise<string> {
  const job = await canvaFetch(`/exports`, {
    method: "POST",
    body: JSON.stringify({
      design_id: designId,
      format: format === "pdf" ? { type: "pdf" } : { type: "png" },
    }),
  });
  const jobId = job.job.id;
  for (let i = 0; i < 30; i++) {
    const status = await canvaFetch(`/exports/${jobId}`);
    if (status.job.status === "success") {
      return status.job.urls[0];
    }
    if (status.job.status === "failed") {
      throw new Error(`Canva export job failed: ${JSON.stringify(status.job.error)}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("Canva export job timed out");
}

/** Back-compat alias used by earlier code paths. */
export const exportDesignAsImage = (designId: string) => exportDesign(designId, "png");
