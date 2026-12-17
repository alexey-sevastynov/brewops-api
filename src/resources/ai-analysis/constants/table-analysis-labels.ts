export const tableAnalysisMessages = {
    promptRequired: "Введіть запит для аналізу таблиці.",
    unknownPreset: "Невідомий сценарій аналізу для цієї таблиці.",
    noData: "Немає даних для аналізу.",
    payloadTooLarge: "Забагато даних для аналізу. Звузьте фільтри або приховайте зайві колонки.",
    dailyLimitExceeded:
        "Ліміт AI-запитів на сьогодні вичерпано ({0}). Оновіть тариф до PRO, щоб продовжити без обмежень.",
    aiFailed: "Не вдалося отримати відповідь від AI. Спробуйте ще раз трохи пізніше.",
    aiUnavailable:
        "AI-сервіс зараз перевантажений або тимчасово недоступний. Спробуйте ще раз за кілька хвилин.",
    telegramNotConfigured: "Telegram чат не налаштований для цієї кав'ярні.",
    workspaceRequired: "Не вдалося визначити робочий простір.",
    usageWriteFailed: "Не вдалося оновити лічильник AI-запитів.",
} as const;

export const kavappInventoryPresetLabels = {
    orderFirst: "Що замовити в першу чергу (запас < 7 днів)",
    frozenMoney: "Де заморожено найбільше грошей (топ по собівартості)",
    noMovement: "Позиції без руху (витрата = 0)",
    purchasePlan14d: "План закупівлі на 14 днів",
} as const;

export const tableAnalysisLimits = {
    maxRows: 500,
    maxPayloadChars: 200000,
    telegramMessageMaxLength: 4000,
    structuredMaxTokens: 1400,
    textMaxTokens: 900,
    temperature: 0.3,
    timeoutMs: 45000,
} as const;
