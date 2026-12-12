import { PageHeader, Panel, StatusPill } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { useAction, useQuery } from "convex/react";
import {
  ArrowUpRight,
  BrainCircuit,
  CornerDownLeft,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

const SUGGESTIONS = [
  "What needs attention across projects this week?",
  "Summarise our receivables and cash position",
  "Which event properties have licences expiring soon?",
  "What is the status of the Kilimani Hall refurbishment?",
  "Which sponsorship benefits are still outstanding?",
  "What events are coming up?",
];

type Answer = {
  mode: string;
  answer: string;
  references: { label: string; href: string }[];
  note: string;
  model?: string | null;
};

export default function Assistant() {
  const [input, setInput] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const runAsk = useAction(api.ai.ask);
  const model = useQuery(api.ai.status);

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    setQuestion(trimmed);
    setAnswer(null);
    setError(null);
    setPending(true);
    setHistory((prev) =>
      [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 6),
    );
    setInput("");
    try {
      const result = await runAsk({ question: trimmed });
      setAnswer(result as Answer);
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : "The assistant could not answer. Try again.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Module 23 · GatherOS Intelligence"
        title="Operations assistant"
        description="Ask about projects, cash, events, sponsors and properties. Answers come from the records your role can open, with links back to the source."
        actions={
          <StatusPill
            value={model?.configured ? "active" : "restricted"}
            label={
              model?.configured
                ? `Record-grounded · ${model.model}`
                : "Record-grounded mode"
            }
          />
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Panel
            className="border-[#1F5F8B]/30 bg-gradient-to-br from-[#145C46] to-[#0D3B2E] text-[#F2F6F3]"
            bodyClassName="p-5"
          >
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#2F7D5F]/40 bg-[#2F7D5F]/15 text-[#A8D8C4]">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold">
                  What do you need to know?
                </h2>
                <p className="mt-1 text-[11px] leading-5 text-[#F2F6F3]/65">
                  Answers quote live figures from your records and link back to
                  the source. Financial answers respect your finance
                  permissions.
                </p>
              </div>
            </div>
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              placeholder="e.g. What needs attention across projects this week?"
              rows={3}
              className="mt-4 border-white/15 bg-white/5 text-[#F2F6F3] placeholder:text-[#F2F6F3]/40 focus-visible:border-[#2F7D5F]/60"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[11px] text-[#F2F6F3]/45">
                <CornerDownLeft className="size-3" /> Enter to ask · Shift+Enter
                for a new line
              </span>
                              <Button
                size="sm"
                className="gap-1.5 bg-[#2F7D5F] text-[#F4FBF7] hover:bg-[#3A8F6D]"
                onClick={() => void ask(input)}
                disabled={!input.trim() || pending}
              >
                <Search className="size-3.5" />{" "}
                {pending ? "Thinking…" : "Ask GatherOS"}
              </Button>
            </div>
          </Panel>

          {question && (
            <Panel title="Answer" description={question}>
              {error ? (
                <div className="space-y-2 border border-destructive/40 bg-destructive/5 p-3">
                  <p className="text-[12.5px] leading-5">{error}</p>
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    The records still work without the model. Ask again, or use
                    the rule answers while the key is fixed.
                  </p>
                </div>
              ) : !answer ? (
                <p className="text-xs text-muted-foreground">
                  {pending
                    ? "Reading current records and writing the answer…"
                    : "Reading current records…"}
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="whitespace-pre-line text-[13px] leading-6">
                    {answer.answer}
                  </div>
                  {answer.references.length > 0 && (
                    <div>
                      <p className="label-eyebrow mb-1.5 text-muted-foreground">
                        Source records
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {answer.references.map((ref) => (
                          <Link
                            key={`${ref.href}-${ref.label}`}
                            to={ref.href}
                            className="inline-flex items-center gap-1 rounded border border-border bg-muted/30 px-2 py-1 text-[11.5px] hover:border-[#1F5F8B]/40"
                          >
                            {ref.label} <ArrowUpRight className="size-2.5" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="flex items-start gap-1.5 border-t border-border pt-2 text-[11.5px] leading-4 text-muted-foreground">
                    <ShieldCheck className="mt-0.5 size-3 shrink-0" />{" "}
                    {answer.note}
                  </p>
                </div>
              )}
            </Panel>
          )}

          <Panel
            title="Try asking"
            description="These prompts map to the record summaries the assistant can produce."
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void ask(suggestion)}
                  className="flex items-start justify-between gap-2 border border-border p-2.5 text-left text-[11px] leading-5 transition-colors hover:border-[#1F5F8B]/40 hover:bg-[#1F5F8B]/4"
                >
                  {suggestion}
                  <ArrowUpRight className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </Panel>

          {history.length > 0 && (
            <Panel title="Recent questions in this session" bodyClassName="p-0">
              <div className="divide-y divide-border">
                {history.map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => void ask(entry)}
                    className="block w-full px-3 py-2 text-left text-[11px] hover:bg-muted/30"
                  >
                    {entry}
                  </button>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Panel title="AI model">
            {!model ? (
              <p className="text-[11px] leading-5 text-muted-foreground">
                Checking the model connection…
              </p>
            ) : model.configured ? (
              <div className="space-y-1.5 text-[11px] leading-5 text-muted-foreground">
                <p className="text-foreground">
                  Connected: <strong>{model.models[0]}</strong>
                </p>
                <p>
                  Answers come from your records and are written by the free
                  Google Gemini tier. Limit: {model.questionsPerHour} questions
                  per person per hour.
                </p>
                <p>
                  Free-tier questions may be used by Google to improve its
                  products. Do not paste client secrets into the box.
                </p>
              </div>
            ) : (
              <div className="space-y-2 text-[11px] leading-5 text-muted-foreground">
                <p className="text-foreground">
                  No model key yet. Answers use the rules engine only.
                </p>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>
                    Open <span className="text-foreground">aistudio.google.com/apikey</span>{" "}
                    and make a free API key.
                  </li>
                  <li>
                    Open the Convex dashboard, then Settings, then Environment
                    Variables.
                  </li>
                  <li>
                    Add <span className="text-foreground">GEMINI_API_KEY</span>{" "}
                    with the key as its value, then save.
                  </li>
                </ol>
                <p>Reload this page. This panel turns green when the key is set.</p>
              </div>
            )}
          </Panel>

          <Panel title="How answers are produced">
            <div className="space-y-3 text-[11px] leading-5 text-muted-foreground">
              <div className="flex gap-2">
                <BrainCircuit className="mt-0.5 size-4 shrink-0 text-[#1F5F8B]" />
                <p>
                  Deterministic rules read current Convex records and produce a
                  structured summary. The same question on the same data returns
                  the same answer.
                </p>
              </div>
              <div className="flex gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#1F5F8B]" />
                <p>
                  Finance summaries require the finance permission. Event,
                  sponsorship and property summaries are limited to modules your
                  role can read.
                </p>
              </div>
              <div className="flex gap-2">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-[#1F5F8B]" />
                <p>
                  The model sees only the summary your role can already open. It
                  does not read the database itself. Without a key, the rules
                  answer is returned unchanged.
                </p>
              </div>
            </div>
          </Panel>

          <Panel title="Good use cases">
            <ul className="space-y-1.5 text-[11px] leading-5 text-muted-foreground">
              <li>· Pre-meeting briefings on project health</li>
              <li>· Receivables and cash summaries for finance review</li>
              <li>· Licence and compliance date checks</li>
              <li>· Sponsorship deliverable follow-up</li>
              <li>· Event pipeline and readiness summaries</li>
            </ul>
          </Panel>

          <Panel title="Not a replacement for">
            <p className="text-[11px] leading-5 text-muted-foreground">
              Audited financial statements, legal advice, statutory filings or
              management judgement. Always open the referenced records and
              verify figures before acting.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
