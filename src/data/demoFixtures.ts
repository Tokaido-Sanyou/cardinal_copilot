import type { DemoScenario } from "../types";

export const demoScenarios: DemoScenario[] = [
  {
    id: "ai-events",
    title: "AI events this week",
    prompt: "What AI or entrepreneurship events can I attend this week?",
    sources: { email: true, web: true, stanfordResources: true },
    traces: [
      { label: "Searching Gmail", status: "done" },
      { label: "Checking Stanford Events", status: "done" },
      { label: "Grounded web results", status: "done" },
    ],
    answer:
      "I found three strong options. The highest-signal pick is the HAI seminar on trustworthy agents because it has a concrete research focus and shows up in both your inbox and Stanford Events. If you want founder energy, the BASES startup mixer is later the same evening and looks more networking-heavy. For a lower-commitment option, the MS&E lunch talk on AI product evaluation is close by and has a smaller format.\n\nSuggested plan: attend the MS&E lunch talk first, then choose either HAI for research depth or BASES for founder networking.",
    citations: [
      {
        title: "HAI Seminar: Trustworthy AI Agents",
        detail: "Thu 4:30 PM, Jen-Hsun Huang Engineering Center",
        source: "web",
        url: "https://events.stanford.edu",
      },
      {
        title: "BASES Startup Mixer",
        detail: "Email invite from bases-board@stanford.edu, Thu 6:00 PM",
        source: "email",
      },
      {
        title: "MS&E AI Product Evaluation Lunch",
        detail: "Department newsletter, Wed 12:15 PM",
        source: "stanford",
      },
    ],
  },
  {
    id: "low-commitment",
    title: "Low-commitment events",
    prompt: "Find low-commitment events near campus after 5pm.",
    sources: { email: true, web: true, stanfordResources: true },
    traces: [
      { label: "Searching Gmail", status: "done" },
      { label: "Checking Stanford Events", status: "done" },
      { label: "Filtering by time", status: "done" },
    ],
    answer:
      "Two events match the low-commitment filter. The Cantor evening reception is the easiest drop-in option because it is open-house style and does not require staying for a full program. The d.school design jam is more interactive, but still lightweight if you want something social and creative.\n\nI would skip the longer department colloquia for this ask because they are structured talks and less flexible once they begin.",
    citations: [
      {
        title: "Cantor Arts Center Evening Reception",
        detail: "Fri 5:30 PM, drop-in format",
        source: "web",
        url: "https://museum.stanford.edu",
      },
      {
        title: "d.school Design Jam",
        detail: "Student activities digest, Tue 6:00 PM",
        source: "email",
      },
    ],
  },
  {
    id: "career",
    title: "Career-focused search",
    prompt: "What career events are relevant for product management or VC?",
    sources: { email: true, web: true, stanfordResources: true },
    traces: [
      { label: "Searching Gmail", status: "done" },
      { label: "Checking CareerEd", status: "done" },
      { label: "Ranking relevance", status: "done" },
    ],
    answer:
      "The best match is the Product Management alumni panel because it directly matches PM and has a practical Q&A format. For VC, the GSB entrepreneurship club coffee chat is smaller and likely higher-value if you want conversations rather than a lecture. I also found a CareerEd resume clinic, but it is more general and should be secondary.",
    citations: [
      {
        title: "Product Management Alumni Panel",
        detail: "CareerEd event listing, Mon 5:00 PM",
        source: "web",
        url: "https://careered.stanford.edu",
      },
      {
        title: "VC Coffee Chat",
        detail: "GSB Entrepreneurship Club email, Wed 4:45 PM",
        source: "email",
      },
      {
        title: "CareerEd Resume Clinic",
        detail: "Useful if you are actively recruiting",
        source: "stanford",
      },
    ],
  },
  {
    id: "weekend",
    title: "Weekend ideas",
    prompt: "Give me a weekend plan with arts, sports, and one academic event.",
    sources: { email: false, web: true, stanfordResources: true },
    traces: [
      { label: "Checking Stanford Arts", status: "done" },
      { label: "Checking Athletics", status: "done" },
      { label: "Checking Stanford Events", status: "done" },
    ],
    answer:
      "Here is a balanced weekend plan: start with the Friday evening student gallery opening, go to the Saturday tennis match, then use Sunday afternoon for the public policy lecture. This keeps travel minimal and avoids stacking all three events on one day.",
    citations: [
      {
        title: "Student Gallery Opening",
        detail: "Fri 6:00 PM, McMurtry Building",
        source: "web",
        url: "https://arts.stanford.edu",
      },
      {
        title: "Stanford Tennis Home Match",
        detail: "Sat 1:00 PM, Taube Family Tennis Stadium",
        source: "web",
        url: "https://gostanford.com",
      },
      {
        title: "Public Policy Lecture",
        detail: "Sun 3:00 PM, public event listing",
        source: "stanford",
      },
    ],
  },
];

export const fallbackDemo: DemoScenario = {
  id: "fallback",
  title: "General Stanford event search",
  prompt: "Find interesting Stanford events for me.",
  sources: { email: true, web: true, stanfordResources: true },
  traces: [
    { label: "Searching Gmail", status: "done" },
    { label: "Checking Stanford Events", status: "done" },
    { label: "Ranking matches", status: "done" },
  ],
  answer:
    "I searched the demo inbox, Stanford event sources, and the local Stanford resource guide. The strongest pattern is that research talks are best found through Stanford Events and department newsletters, while student mixers and informal opportunities are more likely to appear in email digests. Try asking for a time window, topic, or commitment level to narrow the results.",
  citations: [
    {
      title: "Stanford Events",
      detail: "Primary campus-wide public events calendar",
      source: "stanford",
      url: "https://events.stanford.edu",
    },
    {
      title: "Student activities email digests",
      detail: "Best for mixers, club events, and informal opportunities",
      source: "email",
    },
  ],
};
