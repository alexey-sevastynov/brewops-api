export const privat24Endpoints = {
    defaultBaseUrl: "https://acp.privatbank.ua/api",
    settings: "/statements/settings",
    transactions: "/statements/transactions",
    transactionsInterim: "/statements/transactions/interim",
    transactionsFinal: "/statements/transactions/final",
    balance: "/statements/balance",
} as const;
