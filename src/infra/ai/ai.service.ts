import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { envKeys } from "../../common/enums/infra/env-key";
import { getEnv, getRequiredEnv } from "../../common/utils/infra/env-functions";
import { methods } from "../../common/constants/network/methods";
import { httpHeaders } from "../../common/constants/network/http-headers";
import { contentTypes } from "../../common/constants/network/content-types";
import { parseJSONResponse, stringifyJSON } from "../../common/utils/json";
import { createRequestTimeout } from "../../common/utils/network/request-signal";
import { AiApiError } from "./ai-api-error";
import {
    aiApiUrl,
    aiDefaults,
    aiErrorMessages,
    aiFallbackDefaults,
    aiLogMessages,
    groqDefaults,
} from "./constants";
import { GroqClient } from "./groq.client";
import { parseRetryAfter } from "./retry-after";
import {
    type AiChatOptions,
    type AiCompletionResult,
    type OpenRouterMessage,
    type OpenRouterRequestBody,
    type OpenRouterResponse,
} from "./types";

const aiPrimaryProviders = {
    groq: "groq",
    openrouter: "openrouter",
} as const;

@Injectable()
export class AiService {
    private readonly logger = new Logger(AiService.name);
    private readonly apiKey: string;
    private readonly defaultModel: string;
    private readonly fallbackModel: string;
    private readonly useGroqPrimary: boolean;

    constructor(
        private readonly configService: ConfigService,
        private readonly groqClient: GroqClient,
    ) {
        this.apiKey = getRequiredEnv(envKeys.openRouterApiKey, configService);
        this.defaultModel = getEnv(envKeys.openRouterModel, configService) || aiDefaults.model;
        this.fallbackModel =
            getEnv(envKeys.openRouterFallbackModel, configService) || aiFallbackDefaults.model;

        const configuredProvider = getEnv(envKeys.aiPrimaryProvider, configService)?.toLowerCase();

        this.useGroqPrimary =
            configuredProvider === aiPrimaryProviders.openrouter ? false : this.groqClient.isConfigured();
    }

    getModels() {
        return {
            primary: this.useGroqPrimary ? this.groqClient.getModel() : this.defaultModel,
            fallback: this.fallbackModel,
        };
    }

    getPromptLimits() {
        return { maxDataChars: this.useGroqPrimary ? groqDefaults.maxDataChars : null };
    }

    async chat(prompt: string, options?: AiChatOptions): Promise<string> {
        return this.chatWithMessages([{ role: "user", content: prompt }], options);
    }

    async chatWithMessages(messages: OpenRouterMessage[], options?: AiChatOptions): Promise<string> {
        const result = await this.complete(messages, options);

        return result.content;
    }

    async complete(messages: OpenRouterMessage[], options?: AiChatOptions): Promise<AiCompletionResult> {
        if (this.useGroqPrimary) {
            try {
                return await this.groqClient.complete(messages, options);
            } catch (error) {
                if (error instanceof AiApiError && error.statusCode === 429) throw error;

                this.logger.warn(
                    aiLogMessages.groqFallbackUsed.replace(
                        "{0}",
                        error instanceof Error ? error.message : String(error),
                    ),
                );

                return this.completeWithOpenRouter(messages, options);
            }
        }

        return this.completeWithOpenRouter(messages, options);
    }

    private async completeWithOpenRouter(
        messages: OpenRouterMessage[],
        options?: AiChatOptions,
    ): Promise<AiCompletionResult> {
        const primaryOptions: AiChatOptions = {
            ...options,
            model: options?.model ?? this.defaultModel,
        };
        const primaryModel = primaryOptions.model ?? this.defaultModel;

        try {
            const content = await this.requestCompletion(messages, primaryOptions);

            return { content, model: primaryModel, usedFallback: false };
        } catch (error) {
            if (!this.shouldUseFallback(error)) throw error;

            this.logger.warn(
                aiLogMessages.fallbackUsed.replace("{0}", primaryModel).replace("{1}", this.fallbackModel),
            );

            const content = await this.requestCompletion(messages, {
                ...primaryOptions,
                model: this.fallbackModel,
                maxTokens: Math.max(primaryOptions.maxTokens ?? 0, aiFallbackDefaults.maxTokens),
                timeoutMs: Math.max(primaryOptions.timeoutMs ?? 0, aiFallbackDefaults.timeoutMs),
            });

            return { content, model: this.fallbackModel, usedFallback: true };
        }
    }

    private async requestCompletion(messages: OpenRouterMessage[], options: AiChatOptions): Promise<string> {
        const model = options.model ?? this.defaultModel;
        const isFreeModel = model.endsWith(":free");
        const maxTokens = isFreeModel
            ? Math.max(options.maxTokens ?? 0, aiFallbackDefaults.maxTokens)
            : (options.maxTokens ?? aiDefaults.maxTokens);
        const timeoutMs = isFreeModel
            ? Math.max(options.timeoutMs ?? 0, aiFallbackDefaults.timeoutMs)
            : options.timeoutMs;

        this.logger.log(`${aiLogMessages.chatRequest} (model: ${model})`);

        const openRouterRequestBody: OpenRouterRequestBody = {
            model,
            max_tokens: maxTokens,
            messages,
        };

        if (options.temperature !== undefined) {
            openRouterRequestBody.temperature = options.temperature;
        }

        const responseData = await this.sendChatRequest(openRouterRequestBody, timeoutMs);
        const content = responseData.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error(aiErrorMessages.emptyResponse);
        }

        this.logger.log(
            `${aiLogMessages.chatSuccess}${responseData.usage?.total_tokens ? ` (tokens: ${responseData.usage.total_tokens})` : ""}`,
        );

        return content;
    }

    private async sendChatRequest(requestBody: OpenRouterRequestBody, timeoutMs?: number) {
        const requestTimeout = createRequestTimeout(timeoutMs ?? aiDefaults.timeoutMs);

        try {
            const response = await fetch(aiApiUrl, {
                method: methods.post,
                headers: {
                    [httpHeaders.authorization]: `Bearer ${this.apiKey}`,
                    [httpHeaders.contentType]: contentTypes.json,
                },
                signal: requestTimeout.signal,
                body: stringifyJSON(requestBody),
            });

            const openRouterResponse = await parseJSONResponse<OpenRouterResponse>(response);

            if (!response.ok || openRouterResponse.error) {
                throw new AiApiError(
                    `${aiErrorMessages.apiError}: ${stringifyJSON(openRouterResponse.error ?? openRouterResponse)}`,
                    {
                        statusCode: openRouterResponse.error?.code ?? response.status,
                        retryAfterSeconds: parseRetryAfter(response.headers.get("retry-after")),
                    },
                );
            }

            return openRouterResponse;
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") {
                throw new Error(aiErrorMessages.requestTimeout);
            }

            throw error;
        } finally {
            requestTimeout.cleanup();
        }
    }

    private shouldUseFallback(error: unknown): boolean {
        if (!(error instanceof AiApiError)) return false;

        return error.statusCode === 402 || error.statusCode === 429;
    }
}
