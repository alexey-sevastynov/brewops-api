export const primeCostTelegramLabels = {
    title: "📊 Зміни собівартості позицій",
    syncDate: (date: string) => `🕒 Синхронізація: ${date}`,
    previousSyncDate: (date: string) => `↔️ Попередня: ${date}`,
} as const;
