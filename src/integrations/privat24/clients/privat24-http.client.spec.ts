import { HttpException, HttpStatus } from "@nestjs/common";
import { AxiosError, AxiosHeaders } from "axios";
import { of, throwError } from "rxjs";
import { privat24ErrorMessages } from "../constants/privat24-error-messages";
import type { Privat24LogService } from "../services/privat24-log.service";
import { Privat24HttpClient } from "./privat24-http.client";

describe("Privat24HttpClient", () => {
    const credentials = { id: "secret-client-id", token: "secret-api-token" };

    it("sends Privat24 auth headers and strips undefined params", async () => {
        const get = jest.fn().mockReturnValue(of({ status: 200, data: { status: "SUCCESS" } }));
        const logService = createLogMock();
        const client = new Privat24HttpClient({ get } as never, logService);

        await client.get("/statements/transactions", credentials, {
            startDate: "01-12-2026",
            followId: undefined,
            acc: "",
        });

        expect(get).toHaveBeenCalledWith(
            "https://acp.privatbank.ua/api/statements/transactions",
            expect.objectContaining({
                params: { startDate: "01-12-2026" },
                headers: expect.objectContaining({
                    Accept: "application/json",
                    "Content-Type": "application/json;charset=utf8",
                    "User-Agent": "BrewOps/1.0",
                    token: "secret-api-token",
                }) as Record<string, string>,
            }),
        );
    });

    it("maps 401 errors without leaking credentials into logs or response", async () => {
        const axiosError = new AxiosError(
            "Request failed with status code 401",
            "ERR_BAD_REQUEST",
            { headers: new AxiosHeaders({ id: credentials.id, token: credentials.token }) },
            undefined,
            {
                status: 401,
                statusText: "Unauthorized",
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { message: "bad token" },
            },
        );
        const get = jest.fn().mockReturnValue(throwError(() => axiosError));
        const logService = createLogMock();
        const client = new Privat24HttpClient({ get } as never, logService);

        await expect(client.get("/statements/settings", credentials)).rejects.toMatchObject({
            response: privat24ErrorMessages.unauthorized,
            status: HttpStatus.UNAUTHORIZED,
        });

        const loggedArgs = JSON.stringify(logService.logRequestFailed.mock.calls);
        expect(loggedArgs).not.toContain(credentials.id);
        expect(loggedArgs).not.toContain(credentials.token);
    });

    it("treats status=ERROR payload as BAD_GATEWAY", async () => {
        const get = jest
            .fn()
            .mockReturnValue(of({ status: 200, data: { status: "ERROR", message: "boom" } }));
        const client = new Privat24HttpClient({ get } as never, createLogMock());

        await expect(client.get("/statements/balance", credentials)).rejects.toBeInstanceOf(HttpException);
    });
});

function createLogMock(): jest.Mocked<Privat24LogService> {
    return {
        logContractChanged: jest.fn(),
        logRequestFailed: jest.fn(),
    } as unknown as jest.Mocked<Privat24LogService>;
}
