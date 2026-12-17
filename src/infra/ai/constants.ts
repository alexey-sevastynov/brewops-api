export const aiApiUrl = "https://openrouter.ai/api/v1/chat/completions";
export const groqApiUrl = "https://api.groq.com/openai/v1/chat/completions";

export const aiDefaults = {
    model: "google/gemini-3.1-flash-lite",
    maxTokens: 500,
    timeoutMs: 45000,
} as const;

export const aiFallbackDefaults = {
    model: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    maxTokens: 8000,
    timeoutMs: 55000,
} as const;

export const groqDefaults = {
    model: "openai/gpt-oss-120b",
    maxTokens: 1400,
    timeoutMs: 25000,
    reasoningEffort: "low",
    maxDataChars: 12000,
    maxRetryWaitSeconds: 45,
} as const;

export const aiLogMessages = {
    chatSuccess: "AI chat completion successful",
    chatRequest: "Sending AI chat request",
    fallbackUsed: "Primary AI model unavailable, using fallback model: {0} -> {1}",
    groqFallbackUsed: "Groq request failed ({0}), falling back to OpenRouter",
    groqRateLimitRetry: "Groq rate limit reached, retrying after {0}s",
} as const;

export const aiErrorMessages = {
    chatFailed: "AI chat completion failed",
    emptyResponse: "AI returned an empty response",
    apiError: "OpenRouter API error",
    groqApiError: "Groq API error",
    groqNotConfigured: "Groq API key is not configured",
    requestTimeout: "AI chat request timed out",
} as const;
