import type { Model } from "mongoose";
import { formatUah } from "../../../../common/utils/currency";
import type { TelegramService } from "../../../../infra/telegram/telegram.service";
import type { CoffeeShop } from "../../coffee-shop-schema";
import { createPriceItem, createPriceResponse } from "../../../../../test/factories/kavapp-inventory.factory";
import { KavappPriceChangeService } from "./kavapp-price-change.service";

const messageTitle = "📊 Зміни собівартості на торговій точці";

describe("KavappPriceChangeService", () => {
    it("returns 0 when there is no previous prices", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn();
        const priceChangeService = createPriceChangeService({ sendMessage, findById });

        const result = await priceChangeService.notifyIfChanged(
            "coffee-shop-1",
            null,
            createPriceResponse({ ingredient: [createPriceItem()] }),
        );

        expect(result).toBe(0);
        expect(sendMessage).not.toHaveBeenCalled();
    });

    it("returns 0 when prices did not change", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn();
        const priceChangeService = createPriceChangeService({ sendMessage, findById });
        const prices = createPriceResponse({ ingredient: [createPriceItem()] });

        const result = await priceChangeService.notifyIfChanged("coffee-shop-1", prices, prices);

        expect(result).toBe(0);
        expect(findById).not.toHaveBeenCalled();
        expect(sendMessage).not.toHaveBeenCalled();
    });

    it("ignores items without previous price", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn();
        const priceChangeService = createPriceChangeService({ sendMessage, findById });
        const previousPrices = createPriceResponse({ ingredient: [createPriceItem({ itemid: "item-1" })] });
        const currentPrices = createPriceResponse({
            ingredient: [
                createPriceItem({ itemid: "item-1" }),
                createPriceItem({ itemid: "item-2", name: "Новий" }),
            ],
        });

        const result = await priceChangeService.notifyIfChanged(
            "coffee-shop-1",
            previousPrices,
            currentPrices,
        );

        expect(result).toBe(0);
        expect(sendMessage).not.toHaveBeenCalled();
    });

    it("sends formatted message for increased and decreased prices and returns changed count", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ telegramChatId: "chat-1" }),
        });
        const priceChangeService = createPriceChangeService({ sendMessage, findById });
        const previousPrices = createPriceResponse({
            ingredient: [
                createPriceItem({ itemid: "item-1", name: "Чай", pack: 100, packPrice: 62.37 }),
                createPriceItem({ itemid: "item-2", name: "Печиво oreo", pack: 176, packPrice: 55.84 }),
            ],
        });
        const currentPrices = createPriceResponse({
            ingredient: [
                createPriceItem({ itemid: "item-1", name: "Чай", pack: 100, packPrice: 63.47 }),
                createPriceItem({ itemid: "item-2", name: "Печиво oreo", pack: 176, packPrice: 55.37 }),
            ],
        });

        const result = await priceChangeService.notifyIfChanged(
            "coffee-shop-1",
            previousPrices,
            currentPrices,
        );

        expect(result).toBe(2);
        expect(sendMessage).toHaveBeenCalledWith(
            "chat-1",
            [
                messageTitle,
                "",
                "⬆️ Подорожчали (1)",
                `• Чай (100 g) — 62,37 → ${formatUah(63.47)}`,
                "",
                "⬇️ Подешевшали (1)",
                `• Печиво oreo (176 g) — 55,84 → ${formatUah(55.37)}`,
            ].join("\n"),
            null,
        );
    });

    it("returns changed count without sending when coffee shop has no telegram chat", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ telegramChatId: null }),
        });
        const priceChangeService = createPriceChangeService({ sendMessage, findById });
        const previousPrices = createPriceResponse({ ingredient: [createPriceItem({ packPrice: 62.37 })] });
        const currentPrices = createPriceResponse({ ingredient: [createPriceItem({ packPrice: 63.47 })] });

        const result = await priceChangeService.notifyIfChanged(
            "coffee-shop-1",
            previousPrices,
            currentPrices,
        );

        expect(result).toBe(1);
        expect(sendMessage).not.toHaveBeenCalled();
    });
});

interface PriceChangeServiceDependencies {
    sendMessage: jest.Mock;
    findById: jest.Mock;
}

function createPriceChangeService({ sendMessage, findById }: PriceChangeServiceDependencies) {
    const telegramService = { sendMessage } as unknown as TelegramService;
    const coffeeShopModel = { findById } as unknown as Model<CoffeeShop>;

    return new KavappPriceChangeService(telegramService, coffeeShopModel);
}
