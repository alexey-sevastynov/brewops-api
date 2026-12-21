import type { HttpService } from "@nestjs/axios";
import { of, throwError } from "rxjs";
import { kavappErrorMessages } from "../constants/kavapp-error-messages";
import type { KavappLogService } from "../services/kavapp-log.service";
import type { KavappAuthClient } from "./kavapp-auth.client";
import { KavappPriceClient } from "./kavapp-price.client";

const oldApiUrl = "https://old.kavapp.test";
const pricesEndpoint = "/nowprice?id=1";

const validRawResponse = {
    cup: [],
    ingredient: [
        {
            itemid: "1",
            name: "Чай",
            pack: 100,
            packPrice: 62.37,
            type: "2",
            units: "2",
            unitsName: "g",
        },
    ],
    product: [],
    kitchen: [],
};

describe("KavappPriceClient", () => {
    const originalOldApiUrl = process.env.KAVAPP_OLD_API_URL;

    beforeEach(() => {
        process.env.KAVAPP_OLD_API_URL = oldApiUrl;
    });

    afterAll(() => {
        process.env.KAVAPP_OLD_API_URL = originalOldApiUrl;
    });

    it("maps valid prices response", async () => {
        const get = jest.fn().mockReturnValue(of({ data: validRawResponse }));
        const { client, logContractChanged } = createPriceClient(get);

        const result = await client.getPrices("coffee-shop-1", "email", "password", "1");

        expect(get).toHaveBeenCalledWith(`${oldApiUrl}${pricesEndpoint}`, {
            params: { token: "token-1" },
        });
        expect(result.ingredient[0]).toMatchObject({
            itemid: "1",
            name: "Чай",
            pack: 100,
            packPrice: 62.37,
        });
        expect(logContractChanged).not.toHaveBeenCalled();
    });

    it("logs error and throws when response format changed", async () => {
        const rawResponseWithRenamedPrice = {
            ...validRawResponse,
            ingredient: [{ ...validRawResponse.ingredient[0], packPrice: undefined, price: 62.37 }],
        };
        const get = jest.fn().mockReturnValue(of({ data: rawResponseWithRenamedPrice }));
        const { client, logContractChanged } = createPriceClient(get);

        await expect(client.getPrices("coffee-shop-1", "email", "password", "1")).rejects.toThrow(
            kavappErrorMessages.unexpectedResponse,
        );

        expect(logContractChanged).toHaveBeenCalledWith(pricesEndpoint, [
            "ingredient[0].packPrice: expected number",
        ]);
    });

    it("skips empty category placeholder item", async () => {
        const rawResponseWithPlaceholder = {
            ...validRawResponse,
            kitchen: [{ message: "Дані відсутні" }],
        };
        const get = jest.fn().mockReturnValue(of({ data: rawResponseWithPlaceholder }));
        const { client, logContractChanged } = createPriceClient(get);

        const result = await client.getPrices("coffee-shop-1", "email", "password", "1");

        expect(result.kitchen).toEqual([]);
        expect(result.ingredient).toHaveLength(1);
        expect(logContractChanged).not.toHaveBeenCalled();
    });

    it("logs error and throws when request failed", async () => {
        const requestError = new Error("Request timeout");
        const get = jest.fn().mockReturnValue(throwError(() => requestError));
        const { client, logRequestFailed } = createPriceClient(get);

        await expect(client.getPrices("coffee-shop-1", "email", "password", "1")).rejects.toThrow(
            kavappErrorMessages.inventoryFetchFailed,
        );

        expect(logRequestFailed).toHaveBeenCalledWith(pricesEndpoint, requestError);
    });
});

function createPriceClient(get: jest.Mock) {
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
        client: new KavappPriceClient(httpService, authClient, logService),
        logContractChanged,
        logRequestFailed,
    };
}
