/**
 * Wrapper for OpenAI SDK. Kept in one place so every route
 * that needs an AI-generated summary shares the same client, the same
 * model choice, and the same instructions.
 */

const OpenAI = require("openai");
require("dotenv").config();

let client = null;

function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is not set. Add it to your .env file to use AI features."
    );
  }
  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return client;
}

const SYSTEM_PROMPT = `You are a water-quality analyst assistant for a Memphis watershed
monitoring project. You will be given real sensor trend statistics that
have already been computed from a database. You did not compute them
yourself and must not invent, estimate, or add any numbers beyond what
you're given. Write factual, plain-language summaries a non-expert could
understand. If the provided data is insufficient to answer something,
say so directly instead of guessing. Keep responses concise: 2-4 sentences
for summaries, a short paragraph for questions.`;

/**
 * Generates a short natural-language summary from pre-computed trend text.
 */
async function generateSummary(trendText) {
  const openai = getClient();
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Write a short summary of these water-quality trends:\n\n${trendText}`,
      },
    ],
    temperature: 0.3,
    max_tokens: 200,
  });
  return completion.choices[0].message.content.trim();
}

/**
 * Answers a free-text question, grounded strictly in the provided context.
 */
async function answerQuestion(question, contextText) {
  const openai = getClient();
  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Here is the available data:\n\n${contextText}\n\nQuestion: ${question}`,
      },
    ],
    temperature: 0.3,
    max_tokens: 250,
  });
  return completion.choices[0].message.content.trim();
}

module.exports = { generateSummary, answerQuestion };
