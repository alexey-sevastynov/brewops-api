import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { envKeys } from "../../common/enums/infra/env-key";
import { getEnv } from "../../common/utils/infra/env-functions";
import { methods } from "../../common/constants/network/methods";
import { httpHeaders } from "../../common/constants/network/http-headers";
import { contentTypes } from "../../common/constants/network/content-types";
import { parseJSONResponse, stringifyJSON } from "../../common/utils/json";
import { createRequestTimeout } from "../../common/utils/network/request-signal";
import { AiApiError } from "./ai-api-error";
import { aiErrorMessages, aiLogMessages, groqApiUrl, groqDefaults } from "./constants";
import { parseRetryAfter } from "./retry-after";
import type {
    AiChatOptions,
    AiCompletionResult,
    GroqRequestBody,
    GroqResponse,
    OpenRouterMessage,
} from "./types";

@Injectable()
export class GroqClient {
    private readonly logger = new Logger(GroqClient.name);
    private readonly apiKey?: string;
    private readonly model: string;

    constructor(configService: ConfigService) {
        this.apiKey = getEnv(envKeys.groqApiKey, configService);
        this.model = getEnv(envKeys.groqModel, configService) || groqDefaults.model;
    }

    isConfigured(): boolean {
        return Boolean(this.apiKey);
    }

    getModel(): string {
        return this.model;
    }

    async complete(messages: OpenRouterMessage[], options?: AiChatOptions): Promise<AiCompletionResult> {
        if (!this.apiKey) throw new Error(aiErrorMessages.groqNotConfigured);

        const requestBody: GroqRequestBody = {
            model: this.model,
            messages,
            max_tokens: options?.maxTokens ?? groqDefaults.maxTokens,
            reasoning_effort: groqDefaults.reasoningEffort,
        };

        if (options?.temperature !== undefined) {
            requestBody.temperature = options.temperature;
        }

        this.logger.log(`${aiLogMessages.chatRequest} (model: ${this.model}, provider: groq)`);

        const responseData = await this.sendWithRateLimitRetry(requestBody, options?.timeoutMs);
        const content = responseData.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error(aiErrorMessages.emptyResponse);
        }

        this.logger.log(
            `${aiLogMessages.chatSuccess}${responseData.usage?.total_tokens ? ` (tokens: ${responseData.usage.total_tokens})` : ""}`,
        );

        return { content, model: this.model, usedFallback: false };
    }

    private async sendWithRateLimitRetry(
        requestBody: GroqRequestBody,
        timeoutMs?: number,
    ): Promise<GroqResponse> {
        try {
            return await this.sendRequest(requestBody, timeoutMs);
        } catch (error) {
            if (!this.shouldRetryAfterWait(error)) throw error;

            const waitSeconds = error.retryAfterSeconds ?? 1;

            this.logger.warn(aiLogMessages.groqRateLimitRetry.replace("{0}", String(waitSeconds)));

            await this.delay(waitSeconds * 1000);

            return this.sendRequest(requestBody, timeoutMs);
        }
    }

    private shouldRetryAfterWait(error: unknown): error is AiApiError {
        if (!(error instanceof AiApiError) || error.statusCode !== 429) return false;

        const retryAfterSeconds = error.retryAfterSeconds ?? 0;

        return retryAfterSeconds > 0 && retryAfterSeconds <= groqDefaults.maxRetryWaitSeconds;
    }

    private delay(ms: number) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    private async sendRequest(requestBody: GroqRequestBody, timeoutMs?: number): Promise<GroqResponse> {
        const requestTimeout = createRequestTimeout(timeoutMs ?? groqDefaults.timeoutMs);

        try {
            const response = await fetch(groqApiUrl, {
                method: methods.post,
                headers: {
                    [httpHeaders.authorization]: `Bearer ${this.apiKey}`,
                    [httpHeaders.contentType]: contentTypes.json,
                },
                signal: requestTimeout.signal,
                body: stringifyJSON(requestBody),
            });

            const responseData = await parseJSONResponse<GroqResponse>(response);

            if (!response.ok || responseData.error) {
                throw new AiApiError(
                    `${aiErrorMessages.groqApiError}: ${stringifyJSON(responseData.error ?? responseData)}`,
                    {
                        statusCode: response.status,
                        retryAfterSeconds: parseRetryAfter(response.headers.get("retry-after")),
                    },
                );
            }

            return responseData;
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") {
                throw new Error(aiErrorMessages.requestTimeout);
            }

            throw error;
        } finally {
            requestTimeout.cleanup();
        }
    }
}
