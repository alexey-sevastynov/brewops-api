import type { HttpService } from "@nestjs/axios";
import { of, throwError } from "rxjs";
import { kavappErrorMessages } from "../constants/kavapp-error-messages";
import type { KavappLogService } from "../services/kavapp-log.service";
import type { KavappAuthClient } from "./kavapp-auth.client";
import { KavappPrimeCostClient } from "./kavapp-prime-cost.client";

const oldApiUrl = "https://old.kavapp.test";
const primeCostEndpoint = "/primecostonsalepoint/1";

const validRawResponse = {
    drinks: [
        {
            id: "1",
            name: "Чай",
            price: "10",
            cost: "5.57",
            profitPercent: "44.3",
            profit: "4.43",
        },
    ],
    produces: [],
    product: [],
    kitchen: [],
};

describe("KavappPrimeCostClient", () => {
    const originalOldApiUrl = process.env.KAVAPP_OLD_API_URL;

    beforeEach(() => {
        process.env.KAVAPP_OLD_API_URL = oldApiUrl;
    });

    afterAll(() => {
        process.env.KAVAPP_OLD_API_URL = originalOldApiUrl;
    });

    it("maps valid response and sends request with token", async () => {
        const get = jest.fn().mockReturnValue(of({ data: validRawResponse }));
        const { client, logContractChanged } = createPrimeCostClient(get);

        const result = await client.getPrimeCostOnSalePoint("coffee-shop-1", "email", "password", "1");

        expect(get).toHaveBeenCalledWith(`${oldApiUrl}${primeCostEndpoint}`, {
            params: { token: "token-1" },
        });
        expect(result.drinks[0]).toMatchObject({
            id: "1",
            name: "Чай",
            cost: 5.57,
            profitPercent: 44.3,
        });
        expect(logContractChanged).not.toHaveBeenCalled();
    });

    it("logs error and throws when response format changed", async () => {
        const rawResponseWithRenamedCost = {
            ...validRawResponse,
            drinks: [
                {
                    id: "1",
                    name: "Чай",
                    price: "10",
                    costPrice: "5.57",
                    profitPercent: "44.3",
                    profit: "4.43",
                },
            ],
        };
        const get = jest.fn().mockReturnValue(of({ data: rawResponseWithRenamedCost }));
        const { client, logContractChanged, logRequestFailed } = createPrimeCostClient(get);

        await expect(
            client.getPrimeCostOnSalePoint("coffee-shop-1", "email", "password", "1"),
        ).rejects.toThrow(kavappErrorMessages.unexpectedResponse);

        expect(logContractChanged).toHaveBeenCalledWith(primeCostEndpoint, [
            "drinks[0].cost: expected number",
        ]);
        expect(logRequestFailed).not.toHaveBeenCalled();
    });

    it("logs error and throws when request failed", async () => {
        const requestError = new Error("Request timeout");
        const get = jest.fn().mockReturnValue(throwError(() => requestError));
        const { client, logContractChanged, logRequestFailed } = createPrimeCostClient(get);

        await expect(
            client.getPrimeCostOnSalePoint("coffee-shop-1", "email", "password", "1"),
        ).rejects.toThrow(kavappErrorMessages.primeCostFetchFailed);

        expect(logContractChanged).not.toHaveBeenCalled();
        expect(logRequestFailed).toHaveBeenCalledWith(primeCostEndpoint, requestError);
    });
});

function createPrimeCostClient(get: jest.Mock) {
    const httpService = { get } as unknown as HttpService;
    const executeWithAuth = jest.fn(
        (
            _coffeeShopId: string,
            _email: string | undefined,
            _password: string | undefined,
            request: (token: string) => Promise<unknown>,
        ) => request("token-1"),
    );
    const authClient = { executeWithAuth } as unknown as KavappAuthClient;
    const logContractChanged = jest.fn();
    const logRequestFailed = jest.fn();
    const logService = { logContractChanged, logRequestFailed } as unknown as KavappLogService;

    return {
        client: new KavappPrimeCostClient(httpService, authClient, logService),
        logContractChanged,
        logRequestFailed,
    };
}
