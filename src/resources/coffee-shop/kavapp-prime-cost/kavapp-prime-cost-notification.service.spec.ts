import { Logger } from "@nestjs/common";
import type { Model } from "mongoose";
import type { TelegramService } from "../../../infra/telegram/telegram.service";
import type { CoffeeShop } from "../coffee-shop-schema";
import {
    createPrimeCostDeltaItem,
    createPrimeCostSnapshot,
} from "../../../../test/factories/kavapp-prime-cost.factory";
import { KavappPrimeCostNotificationService } from "./services/kavapp-prime-cost-notification.service";

describe("KavappPrimeCostNotificationService", () => {
    let logSpy: jest.SpyInstance;

    beforeEach(() => {
        logSpy = jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    });

    afterEach(() => {
        logSpy.mockRestore();
    });

    it("returns false when snapshot has no changes", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn();
        const notificationService = createNotificationService(sendMessage, findById);
        const snapshot = createPrimeCostSnapshot({
            drinks: [createPrimeCostDeltaItem({ cost: 5.57, costDelta: 0 })],
        });

        const result = await notificationService.notifyIfChanged("coffee-shop-1", snapshot);

        expect(result).toBe(false);
        expect(findById).not.toHaveBeenCalled();
        expect(sendMessage).not.toHaveBeenCalled();
    });

    it("returns false when coffee shop has no telegram chat", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ telegramChatId: null }),
        });
        const notificationService = createNotificationService(sendMessage, findById);
        const snapshot = createPrimeCostSnapshot({
            drinks: [createPrimeCostDeltaItem({ cost: 5.59, costDelta: 0.02 })],
        });

        const result = await notificationService.notifyIfChanged("coffee-shop-1", snapshot);

        expect(result).toBe(false);
        expect(sendMessage).not.toHaveBeenCalled();
    });

    it("sends message to coffee shop chat and returns true", async () => {
        const sendMessage = jest.fn().mockResolvedValue({});
        const findById = jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ telegramChatId: "chat-1" }),
        });
        const notificationService = createNotificationService(sendMessage, findById);
        const snapshot = createPrimeCostSnapshot({
            drinks: [createPrimeCostDeltaItem({ cost: 5.59, costDelta: 0.02 })],
        });

        const result = await notificationService.notifyIfChanged("coffee-shop-1", snapshot);

        expect(result).toBe(true);
        expect(sendMessage).toHaveBeenCalledWith(
            "chat-1",
            expect.stringContaining("• Чай — 5,57 → 5,59"),
            null,
        );
        expect(logSpy).toHaveBeenCalledWith(
            "Prime cost Telegram notification sent for coffee shop coffee-shop-1",
        );
    });
});

function createNotificationService(sendMessage: jest.Mock, findById: jest.Mock) {
    const telegramService = { sendMessage } as unknown as TelegramService;
    const coffeeShopModel = { findById } as unknown as Model<CoffeeShop>;

    return new KavappPrimeCostNotificationService(telegramService, coffeeShopModel);
}
