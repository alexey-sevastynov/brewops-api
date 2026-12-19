import type { HttpService } from "@nestjs/axios";
import { AxiosError, type AxiosResponse } from "axios";
import { of, throwError } from "rxjs";
import { kavappErrorMessages } from "../constants/kavapp-error-messages";
import { kavappValidationMessages } from "../constants/kavapp-validation-messages";
import type { KavappLogService } from "../services/kavapp-log.service";
import { KavappAuthClient } from "./kavapp-auth.client";

const apiUrl = "https://api.kavapp.test";
const loginEndpoint = "/admin/login";

describe("KavappAuthClient", () => {
    const originalApiUrl = process.env.KAVAPP_API_URL;

    beforeEach(() => {
        process.env.KAVAPP_API_URL = apiUrl;
    });

    afterAll(() => {
        process.env.KAVAPP_API_URL = originalApiUrl;
    });

    it("returns token and caches it for the same coffee shop", async () => {
        const post = jest.fn().mockReturnValue(of({ data: createLoginResponse("token-1") }));
        const { client } = createAuthClient(post);
        const request = jest.fn().mockResolvedValue("result");

        const firstResult = await client.executeWithAuth("coffee-shop-1", "email", "password", request);
        const secondResult = await client.executeWithAuth("coffee-shop-1", "email", "password", request);

        expect(firstResult).toBe("result");
        expect(secondResult).toBe("result");
        expect(post).toHaveBeenCalledTimes(1);
        expect(post).toHaveBeenCalledWith(`${apiUrl}${loginEndpoint}`, {
            email: "email",
            pass: "password",
        });
        expect(request).toHaveBeenCalledWith("token-1");
    });

    it("throws when credentials are missing", async () => {
        const post = jest.fn();
        const { client } = createAuthClient(post);

        await expect(client.login("coffee-shop-1")).rejects.toThrow(
            kavappValidationMessages.credentialsRequired,
        );
        expect(post).not.toHaveBeenCalled();
    });

    it("throws authentication failed when kavapp returns business error", async () => {
        const post = jest
            .fn()
            .mockReturnValue(of({ data: { error: "Invalid credentials", message: null, data: null } }));
        const { client, logContractChanged, logRequestFailed } = createAuthClient(post);

        await expect(client.login("coffee-shop-1", "email", "password")).rejects.toThrow(
            kavappErrorMessages.authenticationFailed,
        );

        expect(logContractChanged).not.toHaveBeenCalled();
        expect(logRequestFailed).not.toHaveBeenCalled();
    });

    it("logs error and throws when login response format changed", async () => {
        const post = jest.fn().mockReturnValue(of({ data: { error: null, message: null, data: {} } }));
        const { client, logContractChanged } = createAuthClient(post);

        await expect(client.login("coffee-shop-1", "email", "password")).rejects.toThrow(
            kavappErrorMessages.unexpectedResponse,
        );

        expect(logContractChanged).toHaveBeenCalledWith(loginEndpoint, [
            "data.token: expected non-empty string",
        ]);
    });

    it("logs error and throws when login request failed", async () => {
        const requestError = new Error("Request timeout");
        const post = jest.fn().mockReturnValue(throwError(() => requestError));
        const { client, logRequestFailed } = createAuthClient(post);

        await expect(client.login("coffee-shop-1", "email", "password")).rejects.toThrow(
            kavappErrorMessages.authenticationRequestFailed,
        );

        expect(logRequestFailed).toHaveBeenCalledWith(loginEndpoint, requestError);
    });

    it("logs in again and retries request once after unauthorized error", async () => {
        const post = jest
            .fn()
            .mockReturnValueOnce(of({ data: createLoginResponse("token-1") }))
            .mockReturnValueOnce(of({ data: createLoginResponse("token-2") }));
        const { client } = createAuthClient(post);
        const unauthorizedError = new AxiosError("Unauthorized", undefined, undefined, undefined, {
            status: 401,
        } as AxiosResponse);
        const request = jest.fn().mockRejectedValueOnce(unauthorizedError).mockResolvedValueOnce("result");

        const result = await client.executeWithAuth("coffee-shop-1", "email", "password", request);

        expect(result).toBe("result");
        expect(post).toHaveBeenCalledTimes(2);
        expect(request).toHaveBeenCalledWith("token-1");
        expect(request).toHaveBeenLastCalledWith("token-2");
    });
});

function createLoginResponse(token: string) {
    return {
        error: null,
        message: null,
        data: {
            token,
            name: "Coffee Shop",
            version: "1.0",
            tariff: "pro",
        },
    };
}

function createAuthClient(post: jest.Mock) {
    const httpService = { post } as unknown as HttpService;
    const logContractChanged = jest.fn();
    const logRequestFailed = jest.fn();
    const logService = { logContractChanged, logRequestFailed } as unknown as KavappLogService;

    return {
        client: new KavappAuthClient(httpService, logService),
        logContractChanged,
        logRequestFailed,
    };
}
