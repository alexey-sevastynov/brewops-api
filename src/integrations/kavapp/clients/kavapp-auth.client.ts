import { HttpService } from "@nestjs/axios";
import { Injectable, HttpException, HttpStatus } from "@nestjs/common";
import { firstValueFrom } from "rxjs";
import { AxiosError } from "axios";
import { getRequiredEnv } from "../../../common/utils/infra/env-functions";
import { envKeys } from "../../../common/enums/infra/env-key";
import { KavappLoginResponse } from "../types/auth/kavapp-login-response";
import { KavappLoginRequest } from "../types/auth/kavapp-login-request";
import { kavappErrorMessages } from "../constants/kavapp-error-messages";
import { kavappValidationMessages } from "../constants/kavapp-validation-messages";
import { kavappEndpoints } from "../constants/kavapp-endpoints";
import { getLoginProblems } from "../guards/kavapp-response.guards";
import { KavappLogService } from "../services/kavapp-log.service";

@Injectable()
export class KavappAuthClient {
    private readonly cachedTokens = new Map<string, string>();
    private readonly pendingLogins = new Map<string, Promise<string>>();

    constructor(
        private readonly httpService: HttpService,
        private readonly logService: KavappLogService,
    ) {}

    async login(coffeeShopId: string, email?: string, password?: string): Promise<string> {
        if (!email || !password) {
            throw new HttpException(kavappValidationMessages.credentialsRequired, HttpStatus.BAD_REQUEST);
        }

        const kavappLoginRequest: KavappLoginRequest = {
            email,
            pass: password,
        };

        try {
            const kavappLoginResponse = await firstValueFrom(
                this.httpService.post<KavappLoginResponse>(
                    `${getRequiredEnv(envKeys.kavappApiUrl)}${kavappEndpoints.login}`,
                    kavappLoginRequest,
                ),
            );
            const contractProblems = getLoginProblems(kavappLoginResponse.data);

            if (contractProblems.length) {
                this.logService.logContractChanged(kavappEndpoints.login, contractProblems);
                throw new HttpException(kavappErrorMessages.unexpectedResponse, HttpStatus.BAD_GATEWAY);
            }

            if (kavappLoginResponse.data.error) {
                throw new HttpException(kavappErrorMessages.authenticationFailed, HttpStatus.UNAUTHORIZED);
            }

            const token = kavappLoginResponse.data.data.token;

            this.cachedTokens.set(coffeeShopId, token);

            return token;
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            this.logService.logRequestFailed(kavappEndpoints.login, error);

            throw new HttpException(kavappErrorMessages.authenticationRequestFailed, HttpStatus.BAD_GATEWAY, {
                cause: error,
            });
        }
    }

    async executeWithAuth<T>(
        coffeeShopId: string,
        email: string | undefined,
        password: string | undefined,
        fn: (token: string) => Promise<T>,
    ): Promise<T> {
        let token = await this.getToken(coffeeShopId, email, password);

        try {
            return await fn(token);
        } catch (error) {
            if (!this.isUnauthorized(error)) {
                throw error;
            }

            this.cachedTokens.delete(coffeeShopId);

            token = await this.getToken(coffeeShopId, email, password);

            return fn(token);
        }
    }

    private async getToken(coffeeShopId: string, email?: string, password?: string): Promise<string> {
        const cachedToken = this.cachedTokens.get(coffeeShopId);

        if (cachedToken) return cachedToken;

        const pendingLogin = this.pendingLogins.get(coffeeShopId);

        if (pendingLogin) return pendingLogin;

        const loginPromise = this.login(coffeeShopId, email, password).finally(() => {
            this.pendingLogins.delete(coffeeShopId);
        });

        this.pendingLogins.set(coffeeShopId, loginPromise);

        return loginPromise;
    }

    private isUnauthorized(error: unknown): boolean {
        if (!(error instanceof AxiosError)) {
            return false;
        }

        return error.response?.status === 401 || error.response?.status === 403;
    }
}
