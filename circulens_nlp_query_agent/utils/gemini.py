import logging
import os
from tenacity import retry, stop_after_attempt, wait_exponential

logger = logging.getLogger("circulens.gemini")

_client = None
_provider = None


def _get_provider() -> str:
    """Get the LLM provider from environment, default to 'gemini'"""
    global _provider
    if _provider is None:
        _provider = os.getenv("LLM_PROVIDER", "gemini").lower()
        if _provider not in ("gemini", "groq"):
            raise ValueError(f"LLM_PROVIDER must be 'gemini' or 'groq', got '{_provider}'")
        logger.info(f"[LLM] Using provider: {_provider}")
    return _provider


def _get_client():
    """Get the LLM client (Gemini or Groq)"""
    global _client
    if _client is None:
        provider = _get_provider()
        if provider == "gemini":
            from google import genai
            api_key = os.getenv("GEMINI_API_KEY")
            if not api_key:
                raise ValueError("GEMINI_API_KEY is not set")
            _client = genai.Client(api_key=api_key)
            logger.debug(f"[LLM] Initialized Gemini client")
        else:  # groq
            from groq import Groq
            api_key = os.getenv("GROQ_API_KEY")
            if not api_key:
                raise ValueError("GROQ_API_KEY is not set")
            _client = Groq(api_key=api_key)
            logger.debug(f"[LLM] Initialized Groq client")
    return _client


def _log_retry(retry_state) -> None:
    e = retry_state.outcome.exception() if retry_state.outcome else None
    provider = _get_provider()
    logger.warning(f"[LLM] ({provider}) retrying after error: {e}")


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    before_sleep=_log_retry,
)
async def call_gemini(
    prompt: str,
    system_prompt: str,
    temperature: float = 0.1,
    max_tokens: int = 512
) -> str:
    provider = _get_provider()
    logger.debug(f"[LLM] ({provider}) model call | temperature={temperature} | max_tokens={max_tokens}")
    logger.debug(f"[LLM] system_prompt=\n{system_prompt}")
    logger.debug(f"[LLM] prompt={prompt!r}")
    
    client = _get_client()
    
    if provider == "gemini":
        from google.genai import types
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=temperature,
                max_output_tokens=max_tokens,
            ),
        )
        result = (response.text or "").strip()
    else:  # groq
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        result = (response.choices[0].message.content or "").strip()
    
    logger.debug(f"[LLM] ({provider}) raw response={result!r}")
    return result