import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, X, Send, Sparkles, AlertCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import MessageBubble from "./MessageBubble.jsx";
import ConfirmationPrompt from "./ConfirmationPrompt.jsx";

const API_ENDPOINT = "https://8jdm42p1-8000.inc1.devtunnels.ms/api/nlp/process";

function generateSessionId() {
  return `S-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function generateMessageId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function ConversationInterface() {
  const { user, role } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Session state management
  const [sessionId] = useState(() => generateSessionId());
  const [stateToken, setStateToken] = useState(null);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [pendingIntent, setPendingIntent] = useState(null);
  const [pendingResponse, setPendingResponse] = useState(null);
  const [lastUserInput, setLastUserInput] = useState("");

  const listRef = useRef(null);
  const inputRef = useRef(null);

  const enabled = user && role === 'manager';

  // Map frontend roles to backend roles
  const getRoleForBackend = (frontendRole) => {
    const roleMap = {
      manager: 'plant_manager',
      worker: 'field_worker',
      brand: 'admin',
      partner: 'admin',
    };
    return roleMap[frontendRole] || frontendRole;
  };

  // Log component mount and user info
  useEffect(() => {
    if (enabled) {
      console.log("🚀 ConversationInterface initialized:", {
        user: user?.email,
        role,
        sessionId,
        enabled,
      });
    }
  }, [enabled, user, role, sessionId]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!isOpen) return;
    const el = listRef.current;
    if (el) {
      setTimeout(() => {
        el.scrollTop = el.scrollHeight;
      }, 0);
    }
  }, [messages, loading, confirmationPending, isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (!isOpen) return;
    const t = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(t);
  }, [isOpen]);

  // Prevent body scroll when modal open
  useEffect(() => {
    if (!isOpen) return;
    console.log("🎬 Modal opened:", {
      sessionId,
      messageCount: messages.length,
    });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      console.log("🎭 Modal closed:", {
        sessionId,
        messageCount: messages.length,
      });
    };
  }, [isOpen, sessionId, messages.length]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  /**
   * Send message to backend API
   */
  const sendToBackend = useCallback(
    async (userInput, isConfirm = false) => {
      setLoading(true);
      setError(null);

      const payload = {
        raw_input: userInput,
        user_id: user?.email?.replace("@circulens.app", "") || "user_01",
        role: getRoleForBackend(role),
        channel: "WEBCHAT",
        session_id: sessionId,
        confirmed: isConfirm,
        state_token: isConfirm ? stateToken : null,
      };

      console.log("📤 API Request:", {
        endpoint: API_ENDPOINT,
        method: "POST",
        payload,
        timestamp: new Date().toISOString(),
      });

      try {
        console.log("🔄 Fetching from:", API_ENDPOINT);

        // Fetch with 60-second timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000);

        const response = await fetch(API_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        console.log("📡 Response Status:", {
          status: response.status,
          statusText: response.statusText,
          ok: response.ok,
          headers: Object.fromEntries(response.headers.entries()),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error("❌ API Response Error:", {
            status: response.status,
            statusText: response.statusText,
            body: errorText,
          });
          throw new Error(
            `API error: ${response.status} ${response.statusText}`,
          );
        }

        const data = await response.json();
        console.log("✅ API Response Data:", {
          response: data.response,
          confirmation_pending: data.confirmation_pending,
          intent: data.intent,
          state_token: data.state_token ? "***" : null,
          session_id: data.session_id,
          trace_id: data.trace_id,
        });

        // Update state from response
        if (data.state_token) {
          console.log("🔐 State token received");
          setStateToken(data.state_token);
        }
        if (data.intent) {
          console.log("🎯 Intent:", data.intent);
          setPendingIntent(data.intent);
        }

        // Handle confirmation pending state
        if (data.confirmation_pending) {
          console.log("⏳ Confirmation pending");
          setConfirmationPending(true);
          setPendingResponse(data.response);
          setLastUserInput(userInput);
          // Add assistant message showing what needs confirmation
          setMessages((prev) => [
            ...prev,
            {
              id: generateMessageId(),
              from: "assistant",
              text: data.response,
              isConfirmationPrompt: true,
            },
          ]);
        } else {
          // Final response - no confirmation needed
          console.log("✨ Final response");
          setConfirmationPending(false);
          setPendingResponse(null);
          setStateToken(null); // Clear token after completion
          setMessages((prev) => [
            ...prev,
            {
              id: generateMessageId(),
              from: "assistant",
              text: data.response,
            },
          ]);
        }
      } catch (err) {
        console.error("❌ API Error Details:", {
          message: err.message,
          name: err.name,
          stack: err.stack,
          endpoint: API_ENDPOINT,
        });

        // Additional debugging info
        if (err.name === "AbortError") {
          console.error("🔴 Request Timeout (60s):", {
            message: "Backend took too long to respond",
            possibleCauses: [
              "1. Backend is processing slowly",
              "2. Backend is hanging/frozen",
              "3. Backend crashed during processing",
              "4. Network latency",
            ],
            endpoint: API_ENDPOINT,
            suggestion:
              "Check backend terminal for errors or hangs. Restart backend if needed.",
          });
        } else if (err.message.includes("Failed to fetch")) {
          console.error("🔴 Network/CORS Issue:", {
            possibleCauses: [
              "1. Backend API is not running",
              "2. ngrok tunnel is down or expired",
              "3. CORS not configured on backend",
              "4. Network connectivity issue",
              "5. API endpoint URL is incorrect",
            ],
            endpoint: API_ENDPOINT,
            suggestion:
              "Check Network tab in DevTools and verify backend is accessible",
          });
        }

        setError(err.message || "Failed to send message");
        setMessages((prev) => [
          ...prev,
          {
            id: generateMessageId(),
            from: "assistant",
            text: `Error: ${err.message}. Please try again.`,
            isError: true,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [user, role, sessionId, stateToken],
  );

  /**
   * Handle user sending a message
   */
  const handleSendMessage = useCallback(
    async (e) => {
      e.preventDefault();
      const trimmed = input.trim();
      if (!trimmed || loading || !enabled) return;

      console.log("💬 User message:", {
        text: trimmed,
        sessionId,
        timestamp: new Date().toISOString(),
      });

      // Add user message to history
      setMessages((prev) => [
        ...prev,
        {
          id: generateMessageId(),
          from: "user",
          text: trimmed,
        },
      ]);

      setInput("");
      await sendToBackend(trimmed, false);
    },
    [input, loading, enabled, sendToBackend, sessionId],
  );

  /**
   * Handle confirmation button click
   */
  const handleConfirm = useCallback(async () => {
    console.log("✅ User confirmed action:", {
      input: lastUserInput,
      stateToken: stateToken ? "***" : null,
      sessionId,
      timestamp: new Date().toISOString(),
    });
    setConfirmationPending(false);
    await sendToBackend(lastUserInput, true);
  }, [lastUserInput, sendToBackend, stateToken, sessionId]);

  /**
   * Handle cancel button click
   */
  const handleCancel = useCallback(() => {
    console.log("❌ User cancelled action:", {
      input: lastUserInput,
      sessionId,
      timestamp: new Date().toISOString(),
    });
    setConfirmationPending(false);
    setPendingResponse(null);
    setStateToken(null);
    setLastUserInput("");
    // Remove the last assistant message (confirmation prompt)
    setMessages((prev) => prev.slice(0, -1));
  }, [lastUserInput, sessionId]);

  if (!enabled) return null;

  const fabBottomClass = "bottom-[4.5rem] md:bottom-8";

  return (
    <>
      {/* Launcher FAB */}
      <motion.button
        type="button"
        aria-label={isOpen ? "Close chat" : "Open conversation"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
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
                  onClick={() => setIsOpen(false)}
                />
                <motion.div
                  key="panel"
                  role="dialog"
                  aria-modal="true"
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
                  {/* Header */}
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
                          className="truncate text-sm font-semibold"
                          style={{ color: "var(--text-primary)" }}
                        >
                          NLP Assistant
                        </h2>
                      </div>
                      <p
                        className="text-[11px] leading-relaxed"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Natural language commands with confirmation
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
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

                  {/* Messages */}
                  <div
                    ref={listRef}
                    className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3"
                  >
                    {messages.length === 0 ?
                      <div
                        className="flex h-full items-center justify-center text-center"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <div>
                          <Sparkles
                            size={32}
                            className="mx-auto mb-2 opacity-50"
                          />
                          <p className="text-sm">
                            Start a conversation by typing a command, e.g.,
                            "dispatch 100 kg ewaste from batch X to buyer Y"
                          </p>
                        </div>
                      </div>
                    : messages.map((msg) => (
                        <MessageBubble key={msg.id} message={msg} />
                      ))
                    }

                    {/* Loading indicator */}
                    {loading && (
                      <div className="flex justify-start">
                        <div
                          className="rounded-2xl px-3.5 py-2.5 font-mono text-xs"
                          style={{
                            color: "var(--text-muted)",
                            background: "var(--surface)",
                            border: "1px solid var(--border-dim)",
                          }}
                        >
                          Processing…
                        </div>
                      </div>
                    )}

                    {/* Error message */}
                    {error && (
                      <div className="flex justify-start">
                        <div
                          className="flex max-w-[92%] items-start gap-2 rounded-2xl px-3.5 py-2.5"
                          style={{
                            background: "rgba(220, 38, 38, 0.1)",
                            border: "1px solid rgba(220, 38, 38, 0.3)",
                          }}
                        >
                          <AlertCircle
                            size={16}
                            style={{
                              color: "#dc2626",
                              flexShrink: 0,
                              marginTop: 2,
                            }}
                          />
                          <p
                            className="text-[13px]"
                            style={{ color: "#dc2626" }}
                          >
                            {error}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirmation Prompt */}
                  {confirmationPending && (
                    <ConfirmationPrompt
                      onConfirm={handleConfirm}
                      onCancel={handleCancel}
                      loading={loading}
                    />
                  )}

                  {/* Input Form */}
                  <form
                    onSubmit={handleSendMessage}
                    className="shrink-0 border-t p-3"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <div className="flex gap-2">
                      <input
                        ref={inputRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={confirmationPending || loading}
                        placeholder="Describe your action..."
                        className="min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm outline-none disabled:opacity-50"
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
                        disabled={
                          !input.trim() || loading || confirmationPending
                        }
                        className="flex shrink-0 items-center justify-center rounded-xl px-3 py-2 transition-opacity disabled:opacity-40"
                        style={{
                          background: "var(--teal)",
                          color: "#fff",
                          border: "none",
                          cursor:
                            input.trim() && !loading && !confirmationPending ?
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
