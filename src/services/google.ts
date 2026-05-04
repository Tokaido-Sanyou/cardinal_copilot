import { GoogleGenAI } from "@google/genai";
import type { Citation, Credentials, SourceToggles } from "../types";

type TokenClientConfig = {
  client_id: string;
  scope: string;
  callback: (response: { access_token?: string; error?: string }) => void;
};

type TokenClient = {
  requestAccessToken: (options?: { prompt?: string }) => void;
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: TokenClientConfig) => TokenClient;
        };
      };
    };
  }
}

const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GOOGLE_IDENTITY_SRC = "https://accounts.google.com/gsi/client";

export type GmailSnippet = {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
};

export type GeminiAnswer = {
  text: string;
  citations: Citation[];
};

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve();
      } else {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
      }
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.defer = true;
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    });
    script.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)));
    document.head.appendChild(script);
  });
}

export async function requestGmailToken(clientId: string): Promise<string> {
  if (!clientId.trim()) {
    throw new Error("Google OAuth Client ID is required before connecting Gmail.");
  }

  await loadScript(GOOGLE_IDENTITY_SRC);

  const oauth = window.google?.accounts?.oauth2;
  if (!oauth) {
    throw new Error("Google Identity Services did not initialize.");
  }

  return new Promise((resolve, reject) => {
    const tokenClient = oauth.initTokenClient({
      client_id: clientId.trim(),
      scope: GMAIL_SCOPE,
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error));
          return;
        }
        if (!response.access_token) {
          reject(new Error("Google did not return an access token."));
          return;
        }
        resolve(response.access_token);
      },
    });

    tokenClient.requestAccessToken({ prompt: "consent" });
  });
}

function getHeader(headers: Array<{ name?: string; value?: string }> | undefined, name: string): string {
  return headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

export async function searchGmail(accessToken: string, userQuery: string): Promise<GmailSnippet[]> {
  const query = encodeURIComponent(`(${userQuery}) newer_than:90d`);
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=5`;
  const listResponse = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listResponse.ok) {
    throw new Error(`Gmail search failed with ${listResponse.status}.`);
  }

  const listBody = (await listResponse.json()) as { messages?: Array<{ id: string }> };
  const messages = listBody.messages ?? [];

  const details = await Promise.all(
    messages.map(async (message) => {
      const detailUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`;
      const detailResponse = await fetch(detailUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!detailResponse.ok) {
        throw new Error(`Gmail message fetch failed with ${detailResponse.status}.`);
      }

      const body = (await detailResponse.json()) as {
        id: string;
        snippet?: string;
        payload?: { headers?: Array<{ name?: string; value?: string }> };
      };

      return {
        id: body.id,
        subject: getHeader(body.payload?.headers, "Subject") || "Untitled email",
        from: getHeader(body.payload?.headers, "From") || "Unknown sender",
        date: getHeader(body.payload?.headers, "Date") || "Unknown date",
        snippet: body.snippet ?? "",
      };
    }),
  );

  return details;
}

function buildGeminiPrompt(params: {
  message: string;
  sources: SourceToggles;
  gmailSnippets: GmailSnippet[];
  stanfordSkill: string;
}): string {
  const gmailContext =
    params.gmailSnippets.length > 0
      ? params.gmailSnippets
          .map(
            (email, index) =>
              `${index + 1}. Subject: ${email.subject}\nFrom: ${email.from}\nDate: ${email.date}\nSnippet: ${email.snippet}`,
          )
          .join("\n\n")
      : "No Gmail snippets were provided.";

  return `You are Stanford Copilot, an LLM assistant for Stanford school event searching.

User request:
${params.message}

Enabled sources:
- Email: ${params.sources.email ? "enabled" : "disabled"}
- Web: ${params.sources.web ? "enabled" : "disabled"}
- Stanford Resources: ${params.sources.stanfordResources ? "enabled" : "disabled"}

Stanford resource skill:
${params.sources.stanfordResources ? params.stanfordSkill : "Not enabled for this request."}

Gmail context:
${params.sources.email ? gmailContext : "Email source not enabled for this request."}

Answer as a concise event-search copilot. Include event names, times if known, locations if known, why each match is relevant, and source notes. If a fact is uncertain, say so.`;
}

function extractGroundingCitations(response: unknown): Citation[] {
  const candidate = (response as { candidates?: Array<{ groundingMetadata?: unknown; grounding_metadata?: unknown }> })
    .candidates?.[0];
  const metadata = (candidate?.groundingMetadata ?? candidate?.grounding_metadata) as
    | { groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>; grounding_chunks?: Array<{ web?: { title?: string; uri?: string } }> }
    | undefined;
  const chunks = metadata?.groundingChunks ?? metadata?.grounding_chunks ?? [];

  return chunks
    .map((chunk) => chunk.web)
    .filter((web): web is { title?: string; uri?: string } => Boolean(web?.uri || web?.title))
    .slice(0, 5)
    .map((web) => ({
      title: web.title || "Grounded web result",
      detail: web.uri || "Gemini Google Search grounding",
      url: web.uri,
      source: "web" as const,
    }));
}

export async function generateGeminiAnswer(params: {
  credentials: Credentials;
  message: string;
  sources: SourceToggles;
  gmailSnippets: GmailSnippet[];
  stanfordSkill: string;
}): Promise<GeminiAnswer> {
  const apiKey = params.credentials.geminiApiKey.trim();
  if (!apiKey) {
    throw new Error("Gemini API key is required.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: buildGeminiPrompt(params),
    config: params.sources.web
      ? ({
          tools: [{ googleSearch: {} }],
        } as never)
      : undefined,
  });

  const emailCitations: Citation[] = params.gmailSnippets.slice(0, 5).map((email) => ({
    title: email.subject,
    detail: `${email.from} - ${email.date}`,
    source: "email",
  }));

  const webCitations = params.sources.web ? extractGroundingCitations(response) : [];

  return {
    text: response.text ?? "Gemini returned an empty response.",
    citations: [...emailCitations, ...webCitations],
  };
}
