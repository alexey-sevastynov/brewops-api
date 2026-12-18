export const primeCostTelegramLabels = {
    title: "📊 Зміни собівартості позицій",
    syncDate: (date: string) => `🕒 Синхронізація: ${date}`,
    previousSyncDate: (date: string) => `↔️ Попередня: ${date}`,
    increased: (count: number) => `⬆️ Подорожчали (${count})`,
    decreased: (count: number) => `⬇️ Подешевелі (${count})`,
    marginOnly: (count: number) => `🔁 Змінилась маржа (${count})`,
    unchanged: (count: number) => `➖ Без змін: ${count}`,
    moreItems: (count: number) => `…та ще ${count} позицій`,
} as const;

export const primeCostTelegramLimits = {
    maxItemsPerSection: 15,
    maxMessageLength: 3500,
} as const;
