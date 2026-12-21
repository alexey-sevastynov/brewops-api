import { formatUah } from "../currency";
import { buildPriceChangeTelegramMessage, type PriceChangeTelegramItem } from "./price-change-telegram";

const messageTitle = "📊 Зміни собівартості позицій";

describe("buildPriceChangeTelegramMessage", () => {
    it("returns null when there are no items", () => {
        const message = buildPriceChangeTelegramMessage({ title: messageTitle, items: [] });

        expect(message).toBeNull();
    });

    it("returns null when prices did not change", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            items: [{ name: "Чай", previousPrice: 5.57, currentPrice: 5.57 }],
        });

        expect(message).toBeNull();
    });

    it("builds increased section with formatted price line", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            items: [{ name: "Чай", previousPrice: 5.57, currentPrice: 5.59 }],
        });

        expect(message).toBe(`${messageTitle}\n\n⬆️ Подорожчали (1)\n• Чай — 5,57 → ${formatUah(5.59)}`);
    });

    it("builds decreased section and skips empty increased section", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            items: [{ name: "Лате орео", previousPrice: 26.89, currentPrice: 26.83 }],
        });

        expect(message).toBe(
            `${messageTitle}\n\n⬇️ Подешевшали (1)\n• Лате орео — 26,89 → ${formatUah(26.83)}`,
        );
        expect(message).not.toContain("Подорожчали");
    });

    it("sorts items by absolute price change", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            items: [
                { name: "Мала зміна", previousPrice: 10, currentPrice: 10.01 },
                { name: "Велика зміна", previousPrice: 10, currentPrice: 15 },
            ],
        });

        expect(message).toBe(
            [
                messageTitle,
                "",
                "⬆️ Подорожчали (2)",
                `• Велика зміна — 10,00 → ${formatUah(15)}`,
                `• Мала зміна — 10,00 → ${formatUah(10.01)}`,
            ].join("\n"),
        );
    });

    it("adds details lines under title", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            details: ["🕒 Синхронізація: 18.12.2026 19:30", "↔️ Попередня: 17.12.2026 20:06"],
            items: [{ name: "Чай", previousPrice: 5.57, currentPrice: 5.59 }],
        });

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

    it("adds unchanged count when total count is bigger than changed count", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            items: [{ name: "Чай", previousPrice: 5.57, currentPrice: 5.59 }],
            totalCount: 5,
        });

        expect(message).toContain("➖ Без змін: 4");
    });

    it("does not add unchanged line when all items changed", () => {
        const message = buildPriceChangeTelegramMessage({
            title: messageTitle,
            items: [{ name: "Чай", previousPrice: 5.57, currentPrice: 5.59 }],
            totalCount: 1,
        });

        expect(message).not.toContain("Без змін");
    });

    it("limits section to 15 items and shows hidden count", () => {
        const items: PriceChangeTelegramItem[] = Array.from({ length: 20 }, (_, index) => ({
            name: `Позиція ${index + 1}`,
            previousPrice: 10,
            currentPrice: 11 + index,
        }));

        const message = buildPriceChangeTelegramMessage({ title: messageTitle, items });
        const itemLines = message?.split("\n").filter((line) => line.startsWith("• ")) ?? [];

        expect(message).toContain("⬆️ Подорожчали (20)");
        expect(message).toContain("…та ще 5 позицій");
        expect(itemLines).toHaveLength(15);
    });

    it("keeps message within max length", () => {
        const longItems: PriceChangeTelegramItem[] = Array.from({ length: 15 }, (_, index) => ({
            name: `Позиція ${index + 1} ${"А".repeat(250)}`,
            previousPrice: 10,
            currentPrice: 11,
        }));

        const message = buildPriceChangeTelegramMessage({ title: messageTitle, items: longItems });

        expect(message?.length).toBeLessThanOrEqual(3500);
        expect(message).toContain("…та ще");
    });
});
