import { formatUah } from "../../../common/utils/currency";
import {
    createPrimeCostDeltaItem,
    createPrimeCostSnapshot,
} from "../../../../test/factories/kavapp-prime-cost.factory";
import { buildKavappPrimeCostTelegramMessage } from "./kavapp-prime-cost-telegram";

const messageTitle = "📊 Зміни собівартості позицій";

describe("buildKavappPrimeCostTelegramMessage", () => {
    it("returns null when snapshot has no previous sync date", () => {
        const snapshot = createPrimeCostSnapshot({
            previousSyncDate: null,
            drinks: [createPrimeCostDeltaItem({ cost: 5.59, costDelta: 0.02 })],
        });

        expect(buildKavappPrimeCostTelegramMessage(snapshot)).toBeNull();
    });

    it("returns null when snapshot has no cost changes", () => {
        const snapshot = createPrimeCostSnapshot({
            drinks: [
                createPrimeCostDeltaItem({ cost: 5.57, costDelta: 0 }),
                createPrimeCostDeltaItem({ id: "item-2", name: "Лате", cost: 26.83, costDelta: null }),
            ],
        });

        expect(buildKavappPrimeCostTelegramMessage(snapshot)).toBeNull();
    });

    it("builds message with sync dates and changed items", () => {
        const snapshot = createPrimeCostSnapshot({
            drinks: [createPrimeCostDeltaItem({ name: "Чай", cost: 5.59, costDelta: 0.02 })],
        });

        const message = buildKavappPrimeCostTelegramMessage(snapshot);

        expect(message).toBe(
            [
                messageTitle,
                "",
                "🕒 Синхронізація: 18.12.2026 19:30",
                "↔️ Попередня: 17.12.2026 20:06",
                "",
                "⬆️ Подорожчали (1)",
                `• Чай — 5,57 → ${formatUah(5.59)}`,
            ].join("\n"),
        );
    });

    it("counts unchanged items across all categories", () => {
        const snapshot = createPrimeCostSnapshot({
            drinks: [createPrimeCostDeltaItem({ cost: 5.59, costDelta: 0.02 })],
            kitchen: [
                createPrimeCostDeltaItem({ id: "item-2", name: "Соус", cost: 10, costDelta: 0 }),
                createPrimeCostDeltaItem({ id: "item-3", name: "Борщ", cost: 30, costDelta: null }),
            ],
        });

        const message = buildKavappPrimeCostTelegramMessage(snapshot);

        expect(message).toContain("➖ Без змін: 2");
    });
});
