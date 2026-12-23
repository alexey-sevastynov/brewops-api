import { HttpException } from "@nestjs/common";
import { privat24Defaults } from "../constants/privat24-defaults";
import type { Privat24LogService } from "../services/privat24-log.service";
import type { Privat24HttpClient } from "./privat24-http.client";
import { Privat24StatementsClient } from "./privat24-statements.client";

describe("Privat24StatementsClient", () => {
    const credentials = { id: "id-1", token: "token-1" };

    it("fetches paginated transactions with followId cursor", async () => {
        const httpGet = jest
            .fn()
            .mockResolvedValueOnce({
                exist_next_page: true,
                next_page_id: "cursor-2",
                transactions: [{ ID: "1", TRANTYPE: "C", SUM: "100.00" }],
            })
            .mockResolvedValueOnce({
                exist_next_page: false,
                transactions: [{ ID: "2", TRANTYPE: "D", SUM: "40.00" }],
            });
        const client = new Privat24StatementsClient(
            { get: httpGet } as unknown as Privat24HttpClient,
            createLogMock(),
        );

        const result = await client.getTransactions(credentials, {
            startDate: "2026-12-01",
            endDate: "2026-12-23",
        });

        expect(result.truncated).toBe(false);
        expect(result.items).toHaveLength(2);
        expect(httpGet).toHaveBeenNthCalledWith(1, "/statements/transactions", credentials, {
            startDate: "01-12-2026",
            endDate: "23-12-2026",
            acc: undefined,
            limit: privat24Defaults.pageLimit,
            followId: undefined,
        });
        expect(httpGet).toHaveBeenNthCalledWith(2, "/statements/transactions", credentials, {
            startDate: "01-12-2026",
            endDate: "23-12-2026",
            acc: undefined,
            limit: privat24Defaults.pageLimit,
            followId: "cursor-2",
        });
    });

    it("stops after maxPages and sets truncated=true", async () => {
        let counter = 0;
        const httpGet = jest.fn().mockImplementation(() => {
            counter += 1;

            return Promise.resolve({
                exist_next_page: true,
                next_page_id: `cursor-${counter}`,
                transactions: [{ ID: String(counter), TRANTYPE: "C", SUM: "1.00" }],
            });
        });
        const client = new Privat24StatementsClient(
            { get: httpGet } as unknown as Privat24HttpClient,
            createLogMock(),
        );

        const result = await client.getTransactions(credentials, {
            startDate: "2026-12-01",
            endDate: "2026-12-23",
        });

        expect(httpGet).toHaveBeenCalledTimes(privat24Defaults.maxPages);
        expect(result.truncated).toBe(true);
    });

    it("rejects unexpected response contract", async () => {
        const httpGet = jest.fn().mockResolvedValue({ transactions: "not-an-array" });
        const logContractChanged = jest.fn();
        const logService = {
            logContractChanged,
            logRequestFailed: jest.fn(),
        } as unknown as Privat24LogService;
        const client = new Privat24StatementsClient(
            { get: httpGet } as unknown as Privat24HttpClient,
            logService,
        );

        await expect(
            client.getTransactions(credentials, { startDate: "2026-12-01", endDate: "2026-12-23" }),
        ).rejects.toBeInstanceOf(HttpException);
        expect(logContractChanged).toHaveBeenCalled();
    });
});

function createLogMock(): jest.Mocked<Privat24LogService> {
    return {
        logContractChanged: jest.fn(),
        logRequestFailed: jest.fn(),
    } as unknown as jest.Mocked<Privat24LogService>;
}
