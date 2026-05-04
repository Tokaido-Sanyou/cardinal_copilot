export type AppMode = "demo" | "full_google";

export type SourceToggles = {
  email: boolean;
  web: boolean;
  stanfordResources: boolean;
};

export type Credentials = {
  geminiApiKey: string;
  googleClientId: string;
  googleApiKey: string;
};

export type ToolTrace = {
  label: string;
  status: "queued" | "running" | "done" | "blocked" | "error";
};

export type Citation = {
  title: string;
  detail: string;
  url?: string;
  source: "email" | "web" | "stanford";
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  traces?: ToolTrace[];
  citations?: Citation[];
};

export type DemoScenario = {
  id: string;
  prompt: string;
  title: string;
  sources: SourceToggles;
  traces: ToolTrace[];
  answer: string;
  citations: Citation[];
};

export type ChatRequest = {
  message: string;
  mode: AppMode;
  sources: SourceToggles;
  credentials: Credentials;
};
