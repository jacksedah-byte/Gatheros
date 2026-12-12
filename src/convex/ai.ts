import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { action, internalMutation, query } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { consumeRateLimit } from "./lib/rateLimit";

/**
 * Free-model bridge.
 *
 * The model never reads the database directly. We first ask the existing
 * rules query (api.overview.assistant) for the facts this role can see, then
 * we pass those facts to the model and ask it to explain them.
 *
 * If no key is set, the answer is the rules answer. Nothing breaks.
 */

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL_CANDIDATES = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-2.5-flash",
];
const QUESTIONS_PER_HOUR = 30;
const MAX_QUESTION = 800;

function apiKey() {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_AI_STUDIO_KEY ||
    process.env.GOOGLE_API_KEY ||
    ""
  ).trim();
}

function preferredModel() {
  return (process.env.GEMINI_MODEL || "").trim();
}

function modelList() {
  return [...new Set([preferredModel(), ...MODEL_CANDIDATES])].filter(Boolean);
}

function readableError(status: number, body: string) {
  if (status === 400 || status === 403) {
    return "Google refused the request. The API key is missing, wrong, or not allowed to use this model. Check GEMINI_API_KEY in the Convex settings.";
  }
  if (status === 404) return "This model name is not available for your key.";
  if (status === 429) {
    return "The free daily or per-minute limit is used up. Wait, then try again. Groq is a free backup option.";
  }
  if (status >= 500) return "Google had a problem. Try again in a moment.";
  return `Google returned an error (${status}). ${body.slice(0, 200)}`;
}

export const status = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    return {
      signedIn: Boolean(userId),
      configured: Boolean(apiKey()),
      model: preferredModel() || MODEL_CANDIDATES[0],
      models: modelList(),
      questionsPerHour: QUESTIONS_PER_HOUR,
    };
  },
});

export const consume = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    await consumeRateLimit(ctx, {
      key: `assistant:${args.userId}`,
      limit: QUESTIONS_PER_HOUR,
      windowMs: 60 * 60 * 1000,
      message: `You have asked ${QUESTIONS_PER_HOUR} questions this hour. Wait a while, then ask again.`,
    });
  },
});

type Reference = { label: string; href: string };

type AssistantAnswer = {
  mode: string;
  answer: string;
  references: Reference[];
  note: string;
  model: string | null;
};

type Facts = {
  mode: string;
  answer: string;
  references: Reference[];
  note: string;
};

export const ask = action({
  args: { question: v.string() },
  handler: async (ctx, args): Promise<AssistantAnswer> => {
    const question = args.question.trim().slice(0, MAX_QUESTION);
    if (question.length < 2) {
      throw new ConvexError("Type a question first.");
    }
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to use the assistant.");

    // Facts first. This also enforces the role permissions.
    const facts: Facts = await ctx.runQuery(api.overview.assistant, {
      question,
    });

    const key = apiKey();
    if (!key) {
      return {
        mode: facts.mode,
        answer: facts.answer,
        references: facts.references,
        note: `${facts.note} No AI key is set, so this answer comes from the records only.`,
        model: null as string | null,
      };
    }

    await ctx.runMutation(internal.ai.consume, { userId });

    const instructions = [
      "You are the GatherOS operations assistant for an events company.",
      "Use only the FACTS below. Do not invent numbers, names or dates.",
      "Quote figures exactly as written. If a figure is not in the facts, say it is not recorded.",
      "Answer in short, plain English. Use short sentences.",
      "Start with the direct answer. Then add the reason in one or two sentences.",
      "Never give legal, tax or investment advice. Point to the record instead.",
    ].join(" ");

    const prompt = [
      "FACTS:",
      facts.answer,
      "",
      `QUESTION: ${question}`,
    ].join("\n");

    let lastError = "";

    for (const model of modelList()) {
      const response = await fetch(
        `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: instructions }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 900,
            },
          }),
        },
      );

      if (response.status === 404) {
        lastError = `Model ${model} is not available for this key.`;
        continue;
      }

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new ConvexError(readableError(response.status, body));
      }

      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        promptFeedback?: { blockReason?: string };
      };

      const answer = (data.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? "")
        .join("")
        .trim();

      if (!answer) {
        lastError = data.promptFeedback?.blockReason
          ? `The model blocked this question (${data.promptFeedback.blockReason}).`
          : "The model returned an empty answer.";
        continue;
      }

      return {
        mode: "gemini",
        answer,
        references: facts.references,
        note: `Written by ${model} from the GatherOS records your role can open. Open the source records and check the figures before you act.`,
        model,
      };
    }

    return {
      mode: facts.mode,
      answer: facts.answer,
      references: facts.references,
      note: `${facts.note} The AI model did not answer: ${lastError}`,
      model: null as string | null,
    };
  },
});
