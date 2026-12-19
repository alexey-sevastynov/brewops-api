import type { HttpService } from "@nestjs/axios";
import { of, throwError } from "rxjs";
import { kavappErrorMessages } from "../constants/kavapp-error-messages";
import type { KavappLogService } from "../services/kavapp-log.service";
import type { KavappAuthClient } from "./kavapp-auth.client";
import { KavappInventoryClient } from "./kavapp-inventory.client";

const oldApiUrl = "https://old.kavapp.test";
const inventoryEndpoint = "/nowreport/1";

const validRawResponse = {
    cup: [],
    ingredient: [
        {
            article: "A-1",
            manufacturer: "Manufacturer",
            name: "Молоко",
            type: "2",
            itemcount: 5,
            units: "2",
            itemPrice: 30.5,
            itemsCost: 152.5,
        },
    ],
    product: [],
    kitchen: [],
};

describe("KavappInventoryClient", () => {
    const originalOldApiUrl = process.env.KAVAPP_OLD_API_URL;

    beforeEach(() => {
        process.env.KAVAPP_OLD_API_URL = oldApiUrl;
    });

    afterAll(() => {
        process.env.KAVAPP_OLD_API_URL = originalOldApiUrl;
    });

    it("returns inventory response with valid format", async () => {
        const get = jest.fn().mockReturnValue(of({ data: validRawResponse }));
        const { client, logContractChanged } = createInventoryClient(get);

        const result = await client.getInventory("coffee-shop-1", "email", "password", "1");

        expect(get).toHaveBeenCalledWith(`${oldApiUrl}${inventoryEndpoint}`, {
            params: { token: "token-1" },
        });
        expect(result.ingredient[0]).toMatchObject({ name: "Молоко", itemcount: 5 });
        expect(logContractChanged).not.toHaveBeenCalled();
    });

    it("logs error and throws when response format changed", async () => {
        const rawResponseWithRenamedCount = {
            ...validRawResponse,
            ingredient: [{ ...validRawResponse.ingredient[0], itemcount: undefined, itemCount: 5 }],
        };
        const get = jest.fn().mockReturnValue(of({ data: rawResponseWithRenamedCount }));
        const { client, logContractChanged } = createInventoryClient(get);

        await expect(client.getInventory("coffee-shop-1", "email", "password", "1")).rejects.toThrow(
            kavappErrorMessages.unexpectedResponse,
        );

        expect(logContractChanged).toHaveBeenCalledWith(inventoryEndpoint, [
            "ingredient[0].itemcount: expected number",
        ]);
    });

    it("logs error and throws when request failed", async () => {
        const requestError = new Error("Request timeout");
        const get = jest.fn().mockReturnValue(throwError(() => requestError));
        const { client, logRequestFailed } = createInventoryClient(get);

        await expect(client.getInventory("coffee-shop-1", "email", "password", "1")).rejects.toThrow(
            kavappErrorMessages.inventoryFetchFailed,
        );

        expect(logRequestFailed).toHaveBeenCalledWith(inventoryEndpoint, requestError);
    });
});

function createInventoryClient(get: jest.Mock) {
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
        client: new KavappInventoryClient(httpService, authClient, logService),
        logContractChanged,
        logRequestFailed,
    };
}
