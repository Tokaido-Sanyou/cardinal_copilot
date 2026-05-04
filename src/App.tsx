import {
  ArrowUp,
  CalendarDays,
  Check,
  ChevronRight,
  Globe2,
  GraduationCap,
  Inbox,
  Loader2,
  LockKeyhole,
  Mail,
  MessageSquare,
  Search,
  Settings2,
  Sparkles,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { demoScenarios, fallbackDemo } from "./data/demoFixtures";
import { generateGeminiAnswer, requestGmailToken, searchGmail } from "./services/google";
import type { AppMode, ChatMessage, Credentials, DemoScenario, SourceToggles, ToolTrace } from "./types";
import stanfordSkill from "../skills/stanford_resources.md?raw";

const defaultCredentials: Credentials = {
  geminiApiKey: "",
  googleClientId: "",
  googleApiKey: "",
};

const defaultSources: SourceToggles = {
  email: true,
  web: true,
  stanfordResources: true,
};

const welcomeMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Ask me to find Stanford events by topic, time, audience, or commitment level. Demo mode uses presentation-ready mocked searches; Full Google mode uses your Gemini key and Gmail OAuth token.",
  traces: [
    { label: "Demo cases ready", status: "done" },
    { label: "Gmail read-only supported", status: "queued" },
    { label: "Gemini web grounding supported", status: "queued" },
  ],
};

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function matchDemoScenario(message: string): DemoScenario {
  const normalized = message.toLowerCase();
  const exact = demoScenarios.find((scenario) => scenario.prompt.toLowerCase() === normalized);
  if (exact) return exact;

  if (normalized.includes("career") || normalized.includes("product") || normalized.includes("vc")) {
    return demoScenarios[2];
  }
  if (normalized.includes("weekend") || normalized.includes("arts") || normalized.includes("sports")) {
    return demoScenarios[3];
  }
  if (normalized.includes("after 5") || normalized.includes("low-commitment") || normalized.includes("drop")) {
    return demoScenarios[1];
  }
  if (normalized.includes("ai") || normalized.includes("entrepreneur")) {
    return demoScenarios[0];
  }

  return fallbackDemo;
}

function traceForSources(sources: SourceToggles): ToolTrace[] {
  const traces: ToolTrace[] = [];
  if (sources.email) traces.push({ label: "Searching Gmail", status: "running" });
  if (sources.web) traces.push({ label: "Grounding with Google Search", status: "running" });
  if (sources.stanfordResources) traces.push({ label: "Injecting Stanford skill", status: "done" });
  return traces;
}

function sourceIcon(source: string) {
  if (source === "email") return <Mail size={14} />;
  if (source === "web") return <Globe2 size={14} />;
  return <GraduationCap size={14} />;
}

function App() {
  const [mode, setMode] = useState<AppMode>("demo");
  const [sources, setSources] = useState<SourceToggles>(defaultSources);
  const [credentials, setCredentials] = useState<Credentials>(defaultCredentials);
  const [accessToken, setAccessToken] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [connectionError, setConnectionError] = useState("");

  const isGmailConnected = Boolean(accessToken);
  const canUseFullGoogle = Boolean(credentials.geminiApiKey.trim());

  const connectionStatus = useMemo(() => {
    if (mode === "demo") return "Demo sources active";
    if (!credentials.geminiApiKey.trim()) return "Gemini key needed";
    if (sources.email && !isGmailConnected) return "Connect Gmail";
    return "Full Google ready";
  }, [credentials.geminiApiKey, isGmailConnected, mode, sources.email]);

  function updateSource(key: keyof SourceToggles) {
    setSources((current) => ({ ...current, [key]: !current[key] }));
  }

  function updateCredential(key: keyof Credentials, value: string) {
    setCredentials((current) => ({ ...current, [key]: value }));
    if (key === "googleClientId") {
      setAccessToken("");
    }
  }

  async function connectGmail() {
    setConnectionError("");
    try {
      const token = await requestGmailToken(credentials.googleClientId);
      setAccessToken(token);
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : "Gmail connection failed.");
    }
  }

  function addExchange(userText: string, assistant: ChatMessage) {
    setMessages((current) => [
      ...current,
      { id: createId("user"), role: "user", content: userText },
      assistant,
    ]);
  }

  async function runPrompt(prompt: string, sourceOverride?: SourceToggles) {
    const trimmed = prompt.trim();
    if (!trimmed || isSending) return;

    const activeSources = sourceOverride ?? sources;
    setInput("");
    setIsSending(true);
    setConnectionError("");

    if (mode === "demo") {
      const scenario = matchDemoScenario(trimmed);
      setSources(sourceOverride ?? scenario.sources);
      window.setTimeout(() => {
        addExchange(trimmed, {
          id: createId("assistant"),
          role: "assistant",
          content: scenario.answer,
          traces: scenario.traces,
          citations: scenario.citations,
        });
        setIsSending(false);
      }, 350);
      return;
    }

    if (!canUseFullGoogle) {
      addExchange(trimmed, {
        id: createId("assistant"),
        role: "assistant",
        content: "Full Google mode needs a Gemini API key before I can answer.",
        traces: [{ label: "Gemini API key missing", status: "blocked" }],
      });
      setIsSending(false);
      return;
    }

    if (activeSources.email && !isGmailConnected) {
      addExchange(trimmed, {
        id: createId("assistant"),
        role: "assistant",
        content: "Email search is enabled, but Gmail is not connected. Add your OAuth Client ID, connect Gmail, or turn off the Email source.",
        traces: [{ label: "Gmail OAuth required", status: "blocked" }],
      });
      setIsSending(false);
      return;
    }

    setMessages((current) => [
      ...current,
      { id: createId("user"), role: "user", content: trimmed },
      {
        id: "thinking",
        role: "assistant",
        content: "Searching selected sources...",
        traces: traceForSources(activeSources),
      },
    ]);

    try {
      const gmailSnippets = activeSources.email ? await searchGmail(accessToken, trimmed) : [];
      const result = await generateGeminiAnswer({
        credentials,
        message: trimmed,
        sources: activeSources,
        gmailSnippets,
        stanfordSkill,
      });

      setMessages((current) => [
        ...current.filter((message) => message.id !== "thinking"),
        {
          id: createId("assistant"),
          role: "assistant",
          content: result.text,
          traces: traceForSources(activeSources).map((trace) => ({ ...trace, status: "done" })),
          citations: result.citations,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current.filter((message) => message.id !== "thinking"),
        {
          id: createId("assistant"),
          role: "assistant",
          content: error instanceof Error ? error.message : "Full Google mode failed.",
          traces: [{ label: "Full Google request failed", status: "error" }],
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runPrompt(input);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Sparkles size={20} />
          </div>
          <div>
            <h1>Stanford Copilot</h1>
            <span>stanford_copilot</span>
          </div>
        </div>

        <section className="panel">
          <div className="panel-title">
            <Settings2 size={16} />
            Mode
          </div>
          <div className="segmented" role="tablist" aria-label="Mode">
            <button className={mode === "demo" ? "active" : ""} onClick={() => setMode("demo")} type="button">
              Demo
            </button>
            <button className={mode === "full_google" ? "active" : ""} onClick={() => setMode("full_google")} type="button">
              Full Google
            </button>
          </div>
          <div className={`status ${mode === "full_google" && connectionStatus !== "Full Google ready" ? "warn" : ""}`}>
            <span />
            {connectionStatus}
          </div>
        </section>

        <section className="panel">
          <div className="panel-title">
            <Search size={16} />
            Sources
          </div>
          <button className={`source-row ${sources.email ? "enabled" : ""}`} onClick={() => updateSource("email")} type="button">
            <Inbox size={16} />
            <span>Email</span>
            {sources.email && <Check size={15} />}
          </button>
          <button className={`source-row ${sources.web ? "enabled" : ""}`} onClick={() => updateSource("web")} type="button">
            <Globe2 size={16} />
            <span>Web</span>
            {sources.web && <Check size={15} />}
          </button>
          <button
            className={`source-row ${sources.stanfordResources ? "enabled" : ""}`}
            onClick={() => updateSource("stanfordResources")}
            type="button"
          >
            <GraduationCap size={16} />
            <span>Stanford Resources</span>
            {sources.stanfordResources && <Check size={15} />}
          </button>
        </section>

        {mode === "full_google" && (
          <section className="panel credentials">
            <div className="panel-title">
              <LockKeyhole size={16} />
              Credentials
            </div>
            <label>
              Gemini API key
              <input
                type="password"
                value={credentials.geminiApiKey}
                placeholder="AI Studio key"
                onChange={(event) => updateCredential("geminiApiKey", event.target.value)}
              />
            </label>
            <label>
              OAuth Client ID
              <input
                type="password"
                value={credentials.googleClientId}
                placeholder="Google Cloud OAuth client"
                onChange={(event) => updateCredential("googleClientId", event.target.value)}
              />
            </label>
            <label>
              Google API key
              <input
                type="password"
                value={credentials.googleApiKey}
                placeholder="Optional"
                onChange={(event) => updateCredential("googleApiKey", event.target.value)}
              />
            </label>
            <button className="connect-button" type="button" onClick={connectGmail}>
              {isGmailConnected ? <Check size={16} /> : <Mail size={16} />}
              {isGmailConnected ? "Gmail connected" : "Connect Gmail"}
            </button>
            {connectionError && <p className="error-text">{connectionError}</p>}
          </section>
        )}

        <section className="panel sample-panel">
          <div className="panel-title">
            <CalendarDays size={16} />
            Sample prompts
          </div>
          {demoScenarios.map((scenario) => (
            <button key={scenario.id} type="button" className="sample-button" onClick={() => void runPrompt(scenario.prompt, scenario.sources)}>
              <span>{scenario.title}</span>
              <ChevronRight size={15} />
            </button>
          ))}
        </section>
      </aside>

      <main className="chat-area">
        <header className="chat-header">
          <div>
            <span className="eyebrow">Stanford event search copilot</span>
            <h2>Stanford Copilot</h2>
          </div>
          <div className="header-pill">
            <MessageSquare size={15} />
            {mode === "demo" ? "Demo mode" : "Full Google mode"}
          </div>
        </header>

        <section className="messages" aria-live="polite">
          {messages.map((message) => (
            <article key={message.id} className={`message ${message.role}`}>
              <div className="avatar">{message.role === "assistant" ? <Sparkles size={17} /> : "You"}</div>
              <div className="bubble">
                <p>{message.content}</p>
                {message.traces && (
                  <div className="traces">
                    {message.traces.map((trace) => (
                      <span key={`${message.id}-${trace.label}`} className={`trace ${trace.status}`}>
                        {trace.status === "running" && <Loader2 size={13} />}
                        {trace.status !== "running" && <span className="trace-dot" />}
                        {trace.label}
                      </span>
                    ))}
                  </div>
                )}
                {message.citations && message.citations.length > 0 && (
                  <div className="citations">
                    {message.citations.map((citation, index) => (
                      <a
                        key={`${message.id}-${citation.title}-${index}`}
                        href={citation.url}
                        target="_blank"
                        rel="noreferrer"
                        className={!citation.url ? "disabled-link" : ""}
                        onClick={(event) => {
                          if (!citation.url) event.preventDefault();
                        }}
                      >
                        {sourceIcon(citation.source)}
                        <span>
                          <strong>{citation.title}</strong>
                          <small>{citation.detail}</small>
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>

        <form className="composer" onSubmit={handleSubmit}>
          <textarea
            value={input}
            rows={1}
            placeholder="Ask about Stanford events, talks, career sessions, arts, sports..."
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button type="submit" disabled={!input.trim() || isSending} aria-label="Send">
            {isSending ? <Loader2 size={18} /> : <ArrowUp size={18} />}
          </button>
        </form>
      </main>
    </div>
  );
}

export default App;
