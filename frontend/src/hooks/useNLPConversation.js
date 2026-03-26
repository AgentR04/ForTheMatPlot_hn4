import { useCallback, useState } from "react";

const API_ENDPOINT = "https://8jdm42p1-8000.inc1.devtunnels.ms/api/nlp/process";

/**
 * Hook for managing NLP conversation flow with confirmation
 * Handles:
 * - Initial request → confirmation pending → final response
 * - Session ID generation and persistence
 * - State token management
 * - Error handling and retries
 */
export function useNLPConversation(user, role) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const sendMessage = useCallback(async (payload) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return data;
    } catch (err) {
      const errorMsg = err.message || "Failed to send message";
      setError(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { sendMessage, loading, error, clearError };
}
