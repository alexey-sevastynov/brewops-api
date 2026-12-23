import { isObject, isString } from "../../../common/utils/guards";
import type {
    Privat24RawBalancesResponse,
    Privat24RawSettingsResponse,
    Privat24RawTransactionsResponse,
} from "../types/privat24-raw.types";

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return isObject(value) && !Array.isArray(value);
}

export function isPrivat24ApiErrorPayload(data: unknown): boolean {
    if (!isPlainRecord(data)) {
        return false;
    }

    const status = isString(data.status) ? data.status.toUpperCase() : undefined;

    return status === "ERROR" || data.type === "error";
}

export function getPrivat24SettingsProblems(data: unknown): string[] {
    if (!isPlainRecord(data)) {
        return ["response is not an object"];
    }

    const typed = data as Privat24RawSettingsResponse;

    if (typed.settings !== undefined && !isPlainRecord(typed.settings)) {
        return ["settings field is not an object"];
    }

    return [];
}

export function getPrivat24TransactionsProblems(data: unknown): string[] {
    if (!isPlainRecord(data)) {
        return ["response is not an object"];
    }

    const typed = data as Privat24RawTransactionsResponse;

    if (typed.transactions !== undefined && !Array.isArray(typed.transactions)) {
        return ["transactions field is not an array"];
    }

    return [];
}

export function getPrivat24BalancesProblems(data: unknown): string[] {
    if (!isPlainRecord(data)) {
        return ["response is not an object"];
    }

    const typed = data as Privat24RawBalancesResponse;

    if (typed.balances !== undefined && !Array.isArray(typed.balances)) {
        return ["balances field is not an array"];
    }

    return [];
}
