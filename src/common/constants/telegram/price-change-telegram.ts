export const priceChangeTelegramLabels = {
    increased: (count: number) => `⬆️ Подорожчали (${count})`,
    decreased: (count: number) => `⬇️ Подешевшали (${count})`,
    unchanged: (count: number) => `➖ Без змін: ${count}`,
    moreItems: (count: number) => `…та ще ${count} позицій`,
} as const;

export const priceChangeTelegramLimits = {
    maxItemsPerSection: 15,
    maxMessageLength: 3500,
} as const;
