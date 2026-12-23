import { round } from "../../../common/lib/math";
import type {
    Privat24RawBalance,
    Privat24RawSettings,
    Privat24RawTransaction,
} from "../types/privat24-raw.types";
import type {
    Privat24Balance,
    Privat24Settings,
    Privat24Summary,
    Privat24Transaction,
    Privat24TransactionDirection,
    Privat24TransactionStatus,
} from "../types/privat24.types";
import { parsePrivat24DateTime } from "../utils/privat24-date.utils";

const transactionStatusMap: Record<string, Privat24TransactionStatus> = {
    r: "completed",
    p: "pending",
    t: "reversed",
    n: "rejected",
};

export function mapPrivat24Settings(raw?: Privat24RawSettings): Privat24Settings {
    return {
        phase: raw?.phase ?? "",
        today: raw?.today ?? "",
        lastDay: raw?.lastday ?? "",
        serverDateTime: raw?.server_date_time,
        workBalance: raw?.work_balance,
    };
}

export function mapPrivat24Transaction(raw: Privat24RawTransaction): Privat24Transaction {
    const amount = parseAmount(raw.SUM);
    const amountUah = raw.SUM_E !== undefined ? parseAmount(raw.SUM_E) : amount;
    const direction = resolveDirection(raw.TRANTYPE);
    const status = resolveStatus(raw.PR_PR);
    const id =
        raw.TECHNICAL_TRANSACTION_ID || raw.ID || raw.REF || `${raw.NUM_DOC ?? ""}-${raw.DAT_OD ?? ""}`;

    return {
        id,
        ref: raw.REF ?? "",
        docNumber: raw.NUM_DOC ?? "",
        docType: raw.DOC_TYP ?? "",
        direction,
        status,
        isReal: (raw.FL_REAL ?? "r").toLowerCase() === "r",
        amount,
        amountUah,
        currency: raw.CCY ?? "UAH",
        date: parsePrivat24DateTime(raw.DATE_TIME_DAT_OD_TIM_P, raw.DAT_OD, raw.TIM_P),
        postingDate: raw.DAT_OD ?? "",
        time: raw.TIM_P ?? "",
        purpose: raw.OSND ?? "",
        myAccount: raw.AUT_MY_ACC ?? "",
        myName: raw.AUT_MY_NAM ?? "",
        myEdrpou: raw.AUT_MY_CRF ?? "",
        counterpartyName: raw.AUT_CNTR_NAM ?? "",
        counterpartyAccount: raw.AUT_CNTR_ACC ?? "",
        counterpartyEdrpou: raw.AUT_CNTR_CRF ?? "",
        counterpartyBankMfo: raw.AUT_CNTR_MFO ?? "",
        counterpartyBankName: raw.AUT_CNTR_MFO_NAME ?? "",
    };
}

export function mapPrivat24Balance(raw: Privat24RawBalance): Privat24Balance {
    return {
        account: raw.acc ?? "",
        name: raw.nameACC ?? "",
        currency: raw.currency ?? "UAH",
        state: raw.state ?? "",
        accountType: raw.atp ?? "",
        balanceIn: parseAmount(raw.balanceIn),
        balanceInEq: parseAmount(raw.balanceInEq),
        balanceOut: parseAmount(raw.balanceOut),
        balanceOutEq: parseAmount(raw.balanceOutEq),
        turnoverDebit: parseAmount(raw.turnoverDebt),
        turnoverDebitEq: parseAmount(raw.turnoverDebtEq),
        turnoverCredit: parseAmount(raw.turnoverCred),
        turnoverCreditEq: parseAmount(raw.turnoverCredEq),
        isFinalBalance: Boolean(raw.is_final_bal),
        lastMovementDate: raw.dpd,
        openedAt: raw.date_open_acc_reg,
        closedAt: raw.date_close_acc,
    };
}

export function buildPrivat24Summary(
    transactions: Privat24Transaction[],
    balances: Privat24Balance[] = [],
): Privat24Summary {
    let totalIncoming = 0;
    let totalOutgoing = 0;
    let incomingCount = 0;
    let outgoingCount = 0;

    for (const tx of transactions) {
        if (!tx.isReal || tx.status === "reversed" || tx.status === "rejected") {
            continue;
        }

        if (tx.direction === "incoming") {
            totalIncoming += tx.amountUah;
            incomingCount += 1;
        } else {
            totalOutgoing += tx.amountUah;
            outgoingCount += 1;
        }
    }

    const totalBalanceOut = balances.reduce((acc, balance) => acc + balance.balanceOutEq, 0);
    const roundedIncoming = round(totalIncoming);
    const roundedOutgoing = round(totalOutgoing);

    return {
        totalIncoming: roundedIncoming,
        totalOutgoing: roundedOutgoing,
        netFlow: round(roundedIncoming - roundedOutgoing),
        incomingCount,
        outgoingCount,
        totalCount: transactions.length,
        currency: "UAH",
        totalBalanceOut: round(totalBalanceOut),
    };
}

function resolveDirection(tranType?: string): Privat24TransactionDirection {
    return (tranType ?? "").toUpperCase() === "C" ? "incoming" : "outgoing";
}

function resolveStatus(prPr?: string): Privat24TransactionStatus {
    const key = (prPr ?? "").toLowerCase();

    return transactionStatusMap[key] ?? "unknown";
}

function parseAmount(raw?: string | number): number {
    if (typeof raw === "number") {
        return Number.isFinite(raw) ? Math.abs(raw) : 0;
    }

    if (!raw) {
        return 0;
    }

    const normalized = raw.replace(/\s+/g, "").replace(",", ".");
    const parsed = Number.parseFloat(normalized);

    return Number.isFinite(parsed) ? Math.abs(parsed) : 0;
}
