import React, { useEffect, useState, useRef } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../lib/firebase";
import { askHRAgent } from "../lib/aiClient";

interface FaqItem {
  question: string;
  keywords: string[];
  answer: string; // HTML string
}

interface Message {
  from: "user" | "bot";
  text?: string;
  html?: string;
  toolsUsed?: string[];
  mode?: string;
}

function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,iframe,object,embed,style,link").forEach((el) => el.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith("on") || val.startsWith("javascript:") || val.startsWith("data:text/html")) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return doc.body.innerHTML;
}

// --- AI Chatbot Panel ---
function AIChatbotPanel({ messages, faqData }: { messages: Message[]; faqData: FaqItem[] }) {
  // Proactive reminders: if user hasn't asked about leave, remind about leave policy
  const leaveReminder = React.useMemo(() => {
    if (!messages.some(m => m.text?.toLowerCase().includes('leave'))) {
      return "Don't forget to check your leave balance and policy!";
    }
    return null;
  }, [messages]);

  // Sentiment analysis: if user is frustrated (e.g., 'not working', 'problem', 'angry')
  const negativeWords = ['not working', 'problem', 'angry', 'frustrated', 'issue', 'error'];
  const negative = React.useMemo(() => {
    return messages.some(m => m.text && negativeWords.some(w => m.text.toLowerCase().includes(w)));
  }, [messages]);

  // FAQ suggestions: top 3 most common questions
  const topFaqs = faqData.slice(0, 3);

  return (
        <div className="mb-4 bg-white dark:bg-dark-surface border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs p-5">
      <h3 className="font-semibold text-sm text-slate-900 dark:text-white mb-3 flex items-center gap-2">
        HR Assistant Insights
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1 text-xs">Proactive Reminder</h4>
          {leaveReminder ? <div className="text-xs text-slate-600 dark:text-slate-400">{leaveReminder}</div> : <div className="text-xs text-slate-400">No reminders</div>}
        </div>
        <div>
          <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1 text-xs">Conversation Tone</h4>
          {negative ? <div className="text-xs text-rose-600">User seems frustrated. Offer help or escalate.</div> : <div className="text-xs text-slate-500">Normal</div>}
        </div>
        <div>
          <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-1 text-xs">Suggested Topics</h4>
          <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            {topFaqs.map((faq, i) => <li key={i}>{faq.question}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}

const Chatbot: React.FC = () => {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [faqData, setFaqData] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchFAQs = async () => {
      setLoading(true);
      setError(null);
      try {
        const snapshot = await getDocs(collection(db, "faq"));
        const data: FaqItem[] = snapshot.docs.map((doc) => doc.data() as FaqItem);
        setFaqData(data);
        setLoading(false);
      } catch (err: any) {
        setError("Failed to load FAQs. " + (err?.message || ""));
        setLoading(false);
      }
    };
    fetchFAQs();
  }, []);

  // Scroll to bottom on new message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const [asking, setAsking] = useState(false);

  const handleSend = async () => {
    const question = input.trim();
    if (!question || asking) return;

    const userMessage: Message = { from: "user", text: question };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setAsking(true);

    try {
      const agentRes = await askHRAgent(question);
      setMessages((prev) => [
        ...prev,
        {
          from: "bot",
          text: agentRes.answer,
          toolsUsed: agentRes.toolsUsed,
          mode: `${agentRes.model} (${agentRes.mode})`,
        },
      ]);
    } catch {
      const botResponse = getBotResponse(question);
      setMessages((prev) => [...prev, botResponse]);
    } finally {
      setAsking(false);
    }
  };

  const getBotResponse = (question: string): Message => {
    const lowerQ = question.toLowerCase();
    if (!faqData.length) {
      return { from: "bot", text: "Sorry, FAQ data is not available right now." };
    }
    // Efficient keyword matching
    let bestMatch: FaqItem | null = null;
    let maxMatches = 0;
    for (const faq of faqData) {
      let matches = 0;
      for (const keyword of faq.keywords) {
        if (lowerQ.includes(keyword.toLowerCase())) matches++;
      }
      if (matches > maxMatches) {
        maxMatches = matches;
        bestMatch = faq;
      }
    }
    if (bestMatch && maxMatches > 0) {
      return { from: "bot", html: bestMatch.answer };
    }
    return { from: "bot", text: "Sorry, I don't understand that yet." };
  };

  return (
    <div className="max-w-2xl mx-auto p-4">
      <AIChatbotPanel messages={messages} faqData={faqData} />
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Enkonix AI Assistant</h1>
        <a
          href="/Faqadmin"
          className="ml-4 bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-2 rounded-lg transition-colors text-xs font-semibold"
          style={{ whiteSpace: 'nowrap' }}
        >
          FAQ Admin
        </a>
      </div>
      {loading && (
        <div className="text-center text-brand-600 animate-pulse mb-2">Loading FAQ data...</div>
      )}
      {error && (
        <div className="text-center text-red-600 mb-2">{error}</div>
      )}
      <div className="border rounded-lg h-[500px] overflow-y-auto p-4 flex flex-col gap-3 bg-slate-50">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`max-w-[70%] p-2 rounded-lg text-sm ${
              msg.from === "user"
                ? "bg-brand-500 text-white self-end"
                : "bg-white text-slate-800 self-start border"
            }`}
            tabIndex={0}
            aria-label={msg.from === "user" ? "User message" : "Bot message"}
          >
            {msg.html ? (
              <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(msg.html) }} />
            ) : (
              <div
                className="whitespace-pre-wrap"
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(
                    String(msg.text || "")
                      .replace(/&/g, "&amp;")
                      .replace(/</g, "&lt;")
                      .replace(/>/g, "&gt;")
                      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
                  ),
                }}
              />
            )}
            {msg.toolsUsed && msg.toolsUsed.length > 0 && (
              <div className="mt-1.5 pt-1 border-t border-slate-200 text-[10px] text-slate-500">
                Tools: {msg.toolsUsed.join(", ")}
              </div>
            )}
          </div>
        ))}
        {asking && (
          <div className="self-start text-xs text-slate-500 italic">HR Agent is thinking...</div>
        )}
        <div ref={chatEndRef} />
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        AI answers are generated using read-only, permission-checked HR tools (FAQ, attendance, leave, tasks, learning). Only your question and authorized HR context are processed.
      </p>

      <div className="mt-4 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !loading) handleSend();
          }}
          className="flex-1 px-4 py-2 border rounded-lg"
          placeholder="Ask a question..."
          aria-label="Ask a question"
          disabled={loading}
        />
        <button
          onClick={handleSend}
          className="bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700"
          disabled={loading || !input.trim()}
          aria-label="Send message"
        >
          Send
        </button>
      </div>
    </div>
  );
};

export default Chatbot;
