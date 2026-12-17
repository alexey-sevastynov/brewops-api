export interface AiChatOptions {
    model?: string;
    maxTokens?: number;
    temperature?: number;
    timeoutMs?: number;
}

export interface AiCompletionResult {
    content: string;
    model: string;
    usedFallback: boolean;
}

export interface OpenRouterMessage {
    role: "system" | "user" | "assistant";
    content: string;
}

export interface OpenRouterRequestBody {
    model: string;
    messages: OpenRouterMessage[];
    max_tokens: number;
    temperature?: number;
}

export interface OpenRouterChoice {
    message: {
        role: string;
        content: string;
    };
}

export interface OpenRouterUsage {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
}

export interface GroqRequestBody {
    model: string;
    messages: OpenRouterMessage[];
    max_tokens: number;
    temperature?: number;
    reasoning_effort?: string;
}

export interface GroqResponse {
    choices?: OpenRouterChoice[];
    usage?: OpenRouterUsage;
    error?: unknown;
}

export interface OpenRouterResponse {
    choices?: OpenRouterChoice[];
    usage?: OpenRouterUsage;
    error?: {
        message: string;
        code: number;
    };
}
