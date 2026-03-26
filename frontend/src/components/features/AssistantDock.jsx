import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, X, Send, Sparkles } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  ASSISTANT_ROLES,
  useAssistant,
} from "../../context/AssistantContext.jsx";
import {
  getAssistantWelcome,
  getSuggestedPrompts,
  matchAssistantReply,
} from "../../data/assistantCopy.js";

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function AssistantDock() {
  const { role } = useAuth();
  const { isOpen, closeAssistant, toggleAssistant } = useAssistant();
  const location = useLocation();
  const panelId = useId();
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);

  const enabled = role && ASSISTANT_ROLES.includes(role);

  const welcome = enabled ? getAssistantWelcome(role) : null;
  const suggestions = enabled ? getSuggestedPrompts(role) : [];

  useEffect(() => {
    if (!enabled || !isOpen) return;
    setMessages((prev) => {
      if (prev.length > 0) return prev;
      return [
        {
          id: uid(),
          from: "assistant",
          text: `${welcome.intro}\n\nTry a suggested question below or type your own.`,
        },
      ];
    });
  }, [enabled, isOpen, welcome?.intro]);

  useEffect(() => {
    if (!isOpen) return;
    const t = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, thinking, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeAssistant();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, closeAssistant]);

  const sendText = useCallback(
    (raw) => {
      const trimmed = raw.trim();
      if (!trimmed || thinking || !enabled) return;
      const userMsg = { id: uid(), from: "user", text: trimmed };
      setMessages((m) => [...m, userMsg]);
      setInput("");
      setThinking(true);
      window.setTimeout(
        () => {
          const reply = matchAssistantReply(trimmed, role, location.pathname);
          setMessages((m) => [
            ...m,
            { id: uid(), from: "assistant", text: reply },
          ]);
          setThinking(false);
        },
        520 + Math.random() * 380,
      );
    },
    [thinking, enabled, role, location.pathname],
  );

  const onSubmit = (e) => {
    e.preventDefault();
    sendText(input);
  };

  if (!enabled) return null;

  const fabBottomClass = "bottom-[4.5rem] md:bottom-8";

  return (
    <>
      {/* Launcher */}
      <motion.button
        type="button"
        aria-label={isOpen ? "Close assistant" : "Open batch assistant"}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggleAssistant}
        className={`fixed right-12 z-[105] flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg ${fabBottomClass}`}
        style={{
          background: "var(--teal)",
          color: "#fff",
          boxShadow: "var(--shadow-teal)",
          border: "none",
          cursor: "pointer",
        }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
      >
        {isOpen ?
          <X size={22} strokeWidth={2} />
        : <MessageSquare size={22} strokeWidth={1.8} />}
      </motion.button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <>
                <motion.div
                  key="backdrop"
                  role="presentation"
                  className="fixed inset-0 z-[106] bg-black/45 md:bg-black/35"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={closeAssistant}
                />
                <motion.div
                  id={panelId}
                  key="panel"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={`${panelId}-title`}
                  className="fixed right-0 top-0 z-[107] flex h-[100dvh] w-full max-w-md flex-col overflow-hidden shadow-2xl md:bottom-6 md:right-6 md:top-6 md:h-[min(640px,calc(100vh-3rem))] md:max-h-[calc(100vh-3rem)] md:rounded-2xl"
                  style={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                  }}
                  initial={{ x: "100%", opacity: 0.9 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: "100%", opacity: 0.9 }}
                  transition={{ type: "spring", damping: 28, stiffness: 320 }}
                >
                  <div
                    className="flex shrink-0 items-start justify-between gap-3 border-b px-4 py-3"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-0.5 flex items-center gap-2">
                        <Sparkles
                          size={16}
                          style={{ color: "var(--teal-light)", flexShrink: 0 }}
                        />
                        <h2
                          id={`${panelId}-title`}
                          className="truncate text-sm font-semibold"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {welcome.title}
                        </h2>
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Demo · keyword answers · same panel as sidebar
                        “Assistant”
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={closeAssistant}
                      className="shrink-0 rounded-lg p-2 transition-opacity hover:opacity-80"
                      style={{
                        color: "var(--text-muted)",
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                      }}
                      aria-label="Close"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div
                    ref={listRef}
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3"
                  >
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className="max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap"
                          style={
                            m.from === "user" ?
                              {
                                background: "var(--teal-dim)",
                                color: "var(--text-primary)",
                                border: "1px solid var(--border)",
                              }
                            : {
                                background: "var(--surface)",
                                color: "var(--text-secondary)",
                                border: "1px solid var(--border-dim)",
                              }
                          }
                        >
                          {m.text}
                        </div>
                      </div>
                    ))}
                    {thinking && (
                      <div className="flex justify-start">
                        <div
                          className="rounded-2xl px-3.5 py-2.5 font-mono text-xs"
                          style={{
                            color: "var(--text-muted)",
                            background: "var(--surface)",
                            border: "1px solid var(--border-dim)",
                          }}
                        >
                          …
                        </div>
                      </div>
                    )}
                  </div>

                  {suggestions.length > 0 &&
                    messages.length <= 1 &&
                    !thinking && (
                      <div
                        className="shrink-0 border-t px-3 py-2"
                        style={{ borderColor: "var(--border-dim)" }}
                      >
                        <p
                          className="mb-1.5 px-1 font-mono text-[10px] uppercase tracking-wide"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Suggested
                        </p>
                        <div className="flex flex-col gap-1.5">
                          {suggestions.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => sendText(s)}
                              className="rounded-lg px-3 py-2 text-left text-xs leading-snug transition-opacity hover:opacity-90"
                              style={{
                                background: "var(--surface)",
                                color: "var(--text-secondary)",
                                border: "1px solid var(--border)",
                                cursor: "pointer",
                                fontFamily: "var(--font-sans)",
                              }}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                  <form
                    onSubmit={onSubmit}
                    className="shrink-0 border-t p-3"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <div className="flex gap-2">
                      <input
                        ref={inputRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask about batches, yields, carbon, QR custody…"
                        className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm outline-none"
                        style={{
                          background: "var(--surface)",
                          border: "1px solid var(--border)",
                          color: "var(--text-primary)",
                          fontFamily: "var(--font-sans)",
                        }}
                        autoComplete="off"
                      />
                      <button
                        type="submit"
                        disabled={!input.trim() || thinking}
                        className="flex shrink-0 items-center justify-center rounded-xl px-3 py-2 transition-opacity disabled:opacity-40"
                        style={{
                          background: "var(--teal)",
                          color: "#fff",
                          border: "none",
                          cursor:
                            input.trim() && !thinking ?
                              "pointer"
                            : "not-allowed",
                        }}
                        aria-label="Send"
                      >
                        <Send size={18} />
                      </button>
                    </div>
                  </form>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
