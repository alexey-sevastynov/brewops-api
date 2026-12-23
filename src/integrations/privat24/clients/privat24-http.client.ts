import { HttpService } from "@nestjs/axios";
import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { isAxiosError } from "axios";
import { firstValueFrom } from "rxjs";
import { contentTypes } from "../../../common/constants/network/content-types";
import { envKeys } from "../../../common/enums/infra/env-key";
import { getEnv } from "../../../common/utils/infra/env-functions";
import { privat24Defaults } from "../constants/privat24-defaults";
import { privat24Endpoints } from "../constants/privat24-endpoints";
import { privat24ErrorMessages } from "../constants/privat24-error-messages";
import { isPrivat24ApiErrorPayload } from "../guards/privat24-response.guards";
import { Privat24LogService } from "../services/privat24-log.service";
import type { Privat24Credentials } from "../types/privat24-credentials";

@Injectable()
export class Privat24HttpClient {
    constructor(
        private readonly httpService: HttpService,
        private readonly logService: Privat24LogService,
    ) {}

    async get<TResponse>(
        endpoint: string,
        credentials: Privat24Credentials,
        params?: Record<string, string | number | undefined>,
    ): Promise<TResponse> {
        const baseUrl = this.resolveBaseUrl();
        const sanitizedParams = this.stripUndefinedParams(params);

        try {
            const response = await firstValueFrom(
                this.httpService.get<TResponse>(`${baseUrl}${endpoint}`, {
                    timeout: privat24Defaults.timeoutMs,
                    params: sanitizedParams,
                    headers: {
                        Accept: contentTypes.json,
                        "Content-Type": `${contentTypes.json};charset=utf8`,
                        [privat24Defaults.headerId]: credentials.id,
                        [privat24Defaults.headerToken]: credentials.token,
                    },
                }),
            );

            if (isPrivat24ApiErrorPayload(response.data)) {
                this.logService.logRequestFailed(endpoint, response.status, "api_error_status");
                throw new HttpException(privat24ErrorMessages.requestFailed, HttpStatus.BAD_GATEWAY);
            }

            return response.data;
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            throw this.translateError(endpoint, error);
        }
    }

    private resolveBaseUrl(): string {
        const configured = getEnv(envKeys.privat24ApiUrl)?.trim();
        const baseUrl = configured || privat24Endpoints.defaultBaseUrl;

        return baseUrl.replace(/\/+$/, "");
    }

    private stripUndefinedParams(
        params?: Record<string, string | number | undefined>,
    ): Record<string, string | number> | undefined {
        if (!params) {
            return undefined;
        }

        const result: Record<string, string | number> = {};

        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== "") {
                result[key] = value;
            }
        }

        return Object.keys(result).length > 0 ? result : undefined;
    }

    private translateError(endpoint: string, error: unknown): HttpException {
        if (isAxiosError(error)) {
            const status = error.response?.status;

            this.logService.logRequestFailed(endpoint, status, error.code || error.message);

            if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
                return new HttpException(privat24ErrorMessages.timeout, HttpStatus.GATEWAY_TIMEOUT);
            }

            if (status === HttpStatus.UNAUTHORIZED) {
                return new HttpException(privat24ErrorMessages.unauthorized, HttpStatus.UNAUTHORIZED);
            }

            if (status === HttpStatus.FORBIDDEN) {
                return new HttpException(privat24ErrorMessages.forbidden, HttpStatus.FORBIDDEN);
            }

            if (status === HttpStatus.TOO_MANY_REQUESTS) {
                return new HttpException(privat24ErrorMessages.rateLimited, HttpStatus.TOO_MANY_REQUESTS);
            }

            return new HttpException(privat24ErrorMessages.requestFailed, HttpStatus.BAD_GATEWAY);
        }

        const reason = error instanceof Error ? error.message : "unknown_error";
        this.logService.logRequestFailed(endpoint, undefined, reason);

        return new HttpException(privat24ErrorMessages.requestFailed, HttpStatus.BAD_GATEWAY);
    }
}
