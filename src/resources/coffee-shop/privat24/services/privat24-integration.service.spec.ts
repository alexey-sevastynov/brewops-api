import { InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { encrypt } from "../../../../common/utils/crypto";
import type { Privat24Client } from "../../../../integrations/privat24/clients/privat24.client";
import type { CoffeeShopService } from "../../coffee-shop.service";
import { Privat24IntegrationService } from "./privat24-integration.service";

const encryptionKeyHex = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";

describe("Privat24IntegrationService", () => {
    beforeEach(() => {
        process.env.ENCRYPTION_SECRET = encryptionKeyHex;
    });

    it("returns configured=false when credentials are not stored", async () => {
        const service = createService({ privat24Iban: undefined });

        await expect(service.getStatus("shop-1")).resolves.toEqual({ configured: false, iban: undefined });
    });

    it("refuses plaintext stored credentials (fails closed)", async () => {
        const service = createService({
            privat24ClientId: "plain-id",
            privat24Token: "plain-token",
        });

        await expect(service.getTransactions("shop-1", {})).rejects.toBeInstanceOf(
            InternalServerErrorException,
        );
    });

    it("decrypts credentials strictly and calls Privat24Client", async () => {
        const getTransactions = jest.fn().mockResolvedValue({
            items: [
                { id: "1", direction: "incoming" },
                { id: "2", direction: "outgoing" },
            ],
            summary: { totalIncoming: 100, totalOutgoing: 50 },
            period: { startDate: "2026-12-01", endDate: "2026-12-23" },
            truncated: false,
        });
        const privat24Client = { getTransactions } as unknown as Privat24Client;

        const service = createService(
            {
                privat24ClientId: encrypt("my-client-id"),
                privat24Token: encrypt("my-secret-token"),
                privat24Iban: "UA213052990000026007233566001",
            },
            privat24Client,
        );

        const result = await service.getTransactions("shop-1", {
            startDate: "2026-12-01",
            endDate: "2026-12-23",
            direction: "incoming",
        });

        expect(getTransactions).toHaveBeenCalledWith(
            { id: "my-client-id", token: "my-secret-token" },
            {
                startDate: "2026-12-01",
                endDate: "2026-12-23",
                iban: "UA213052990000026007233566001",
            },
        );
        expect(result.items).toHaveLength(1);
    });

    it("throws NotFoundException when trying to fetch statements without configured credentials", async () => {
        const service = createService({});

        await expect(service.getOverview("shop-1", {})).rejects.toBeInstanceOf(NotFoundException);
    });
});

function createService(
    shopData: Record<string, unknown> | null,
    privat24Client: Privat24Client = {} as Privat24Client,
) {
    const coffeeShopModel = {
        findById: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
                lean: jest.fn().mockReturnValue({
                    exec: jest.fn().mockResolvedValue(shopData),
                }),
            }),
        }),
    };

    const coffeeShopService = {
        clearPrivat24Credentials: jest.fn(),
    } as unknown as CoffeeShopService;

    return new Privat24IntegrationService(privat24Client, coffeeShopService, coffeeShopModel as never);
}
