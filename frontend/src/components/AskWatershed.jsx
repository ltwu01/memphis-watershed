import { useState } from "react";
import { askQuestion } from "../api";

export default function AskWatershed() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    if (question.trim().length < 3) return;
    setLoading(true);
    setError(null);
    setResult(null);
    askQuestion(question)
      .then(setResult)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  return (
    <section className="ask-watershed">
      <h3>Ask the watershed</h3>
      <form onSubmit={handleSubmit} className="ask-watershed__form">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Why is Wolf River getting worse?"
          maxLength={500}
        />
        <button type="submit" disabled={loading || question.trim().length < 3}>
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>

      {error && (
        <p className="ask-watershed__error">
          {error.includes("OPENAI_API_KEY")
            ? "This needs an OpenAI API key set in api/.env."
            : `Couldn't get an answer: ${error}`}
        </p>
      )}

      {result && (
        <div className="ask-watershed__result">
          <p>{result.answer}</p>
          {result.matched_station && (
            <span className="ask-watershed__note">
              Grounded on data from {result.matched_station.name}.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
