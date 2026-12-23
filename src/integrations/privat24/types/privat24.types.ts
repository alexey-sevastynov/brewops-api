export type Privat24TransactionDirection = "incoming" | "outgoing";

export type Privat24TransactionStatus = "completed" | "pending" | "reversed" | "rejected" | "unknown";

export interface Privat24Settings {
    phase: string;
    today: string;
    lastDay: string;
    serverDateTime?: string;
    workBalance?: string;
}

export interface Privat24Transaction {
    id: string;
    ref: string;
    docNumber: string;
    docType: string;
    direction: Privat24TransactionDirection;
    status: Privat24TransactionStatus;
    isReal: boolean;
    amount: number;
    amountUah: number;
    currency: string;
    date: string;
    postingDate: string;
    time: string;
    purpose: string;
    myAccount: string;
    myName: string;
    myEdrpou: string;
    counterpartyName: string;
    counterpartyAccount: string;
    counterpartyEdrpou: string;
    counterpartyBankMfo: string;
    counterpartyBankName: string;
}

export interface Privat24Balance {
    account: string;
    name: string;
    currency: string;
    state: string;
    accountType: string;
    balanceIn: number;
    balanceInEq: number;
    balanceOut: number;
    balanceOutEq: number;
    turnoverDebit: number;
    turnoverDebitEq: number;
    turnoverCredit: number;
    turnoverCreditEq: number;
    isFinalBalance: boolean;
    lastMovementDate?: string;
    openedAt?: string;
    closedAt?: string;
}

export interface Privat24Summary {
    totalIncoming: number;
    totalOutgoing: number;
    netFlow: number;
    incomingCount: number;
    outgoingCount: number;
    totalCount: number;
    currency: string;
    totalBalanceOut: number;
}

export interface Privat24StatementPeriod {
    startDate: string;
    endDate: string;
}

export interface Privat24StatementQuery {
    startDate: string;
    endDate: string;
    iban?: string;
}

export interface Privat24TransactionsResult {
    items: Privat24Transaction[];
    summary: Privat24Summary;
    period: Privat24StatementPeriod;
    truncated: boolean;
}

export interface Privat24BalancesResult {
    items: Privat24Balance[];
    period: Privat24StatementPeriod;
    truncated: boolean;
}
