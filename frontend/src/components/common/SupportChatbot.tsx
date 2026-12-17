import { FormEvent, useEffect, useRef, useState } from "react";
import { FaComments, FaPaperPlane, FaTimes } from "react-icons/fa";
import { useLocation, useNavigate } from "react-router-dom";

interface ChatMessage {
  id: number;
  sender: "assistant" | "visitor";
  text: string;
  action?: string;
}

const quickQuestions = [
  "How do I enroll?",
  "How do certificates work?",
  "I need payment help",
  "Contact support",
];

const getAnswer = (question: string) => {
  const text = question.toLowerCase();

  if (/(enroll|join|course|access)/.test(text)) {
    return "Open a course page and select Enroll Now. Free courses are available right away; paid courses unlock after successful payment.";
  }
  if (/(certificate|completion|complete)/.test(text)) {
    return "Complete every lesson in the course. If the course has a published quiz, you’ll also need to pass it before your certificate is available.";
  }
  if (/(payment|paid|refund|billing)/.test(text)) {
    return "For an eligible purchase, open Payments & refunds in your dashboard to request a full refund within 7 days. Course access stays active during review and is revoked after the gateway accepts an approved refund. Never share full card or bank details.";
  }
  if (/(otp|email|verify|verification|login|password|account)/.test(text)) {
    return "Check your inbox and spam folder for verification emails. For login, password reset, or OTP issues, contact our support team and we’ll help.";
  }
  if (/(contact|support|human|team|help)/.test(text)) {
    return "I can help with common LearnyFy questions. For anything else, send our support team a message and we’ll follow up by email.";
  }

  return "I don’t have a reliable answer for that yet. Send your question to our support team and we’ll get back to you by email.";
};

const SupportChatbot = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [supportContext, setSupportContext] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "assistant",
      text: "Hi! I’m LearnyFy’s support assistant. Ask me about courses, payments, certificates, or account help. I can also connect you with our support team.",
    },
  ]);
  const messageEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    const openSupportChat = () => setIsOpen(true);
    window.addEventListener("learnyfy:open-support-chat", openSupportChat);

    return () => {
      window.removeEventListener("learnyfy:open-support-chat", openSupportChat);
    };
  }, []);

  const openContactPage = () => {
    setIsOpen(false);
    navigate("/contact", { state: { message: supportContext } });
  };

  const sendMessage = (text: string) => {
    const question = text.trim();
    if (!question) return;
    setSupportContext(question);

    const needsSupport =
      /(contact|support|human|team|help)/i.test(question) ||
      getAnswer(question).startsWith("I don’t have");

    setMessages((current) => [
      ...current,
      { id: Date.now(), sender: "visitor", text: question },
      {
        id: Date.now() + 1,
        sender: "assistant",
        text: getAnswer(question),
        action: needsSupport ? "Contact support" : undefined,
      },
    ]);
    setDraft("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMessage(draft);
  };

  return (
    <div className="fixed bottom-5 right-5 z-[60]">
      {isOpen && (
        <section
          aria-label="LearnyFy support chat"
          className="mb-3 flex h-[min(34rem,calc(100vh-7rem))] w-[min(22rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between bg-[#171329] px-4 py-4 text-white">
            <div>
              <h2 className="font-semibold">LearnyFy Support</h2>
              <p className="mt-0.5 text-xs text-indigo-200">FAQ assistant · Contact team by email</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close support chat"
              className="rounded-lg p-2 text-indigo-100 transition hover:bg-white/10"
            >
              <FaTimes />
            </button>
          </header>

          <div
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
          >
            {messages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[90%] rounded-2xl px-3.5 py-3 text-sm leading-6 ${
                  message.sender === "assistant"
                    ? "mr-auto rounded-bl-md border border-slate-200 bg-white text-slate-700"
                    : "ml-auto rounded-br-md bg-indigo-600 text-white"
                }`}
              >
                <p>{message.text}</p>
                {message.action && (
                  <button
                    type="button"
                    onClick={openContactPage}
                    className="mt-2 font-semibold text-indigo-700 underline underline-offset-2"
                  >
                    {message.action}
                  </button>
                )}
              </div>
            ))}
            <div ref={messageEndRef} />
          </div>

          <div className="border-t border-slate-200 bg-white p-3">
            <div className="mb-3 flex flex-wrap gap-2">
              {quickQuestions.map((question) => (
                <button
                  type="button"
                  key={question}
                  onClick={() => sendMessage(question)}
                  className="rounded-full border border-indigo-100 px-2.5 py-1.5 text-left text-xs text-indigo-700 transition hover:bg-indigo-50"
                >
                  {question}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-label="Type your support question"
                placeholder="Type your question..."
                maxLength={500}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:text-white"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FaPaperPlane className="text-sm" />
              </button>
            </form>
          </div>
        </section>
      )}

      {pathname !== "/contact" && (
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={isOpen ? "Close support chat" : "Open LearnyFy support chat"}
          aria-expanded={isOpen}
          className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-xl text-white shadow-xl shadow-indigo-950/25 transition hover:scale-105 hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-300"
        >
          {isOpen ? <FaTimes /> : <FaComments />}
        </button>
      )}
    </div>
  );
};

export default SupportChatbot;
