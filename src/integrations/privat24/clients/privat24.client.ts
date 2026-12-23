import { Injectable } from "@nestjs/common";
import type { Privat24Credentials } from "../types/privat24-credentials";
import type {
    Privat24BalancesResult,
    Privat24Settings,
    Privat24StatementQuery,
    Privat24TransactionsResult,
} from "../types/privat24.types";
import { buildPrivat24Summary } from "../mappers/privat24.mapper";
import { Privat24StatementsClient } from "./privat24-statements.client";

/**
 * Independent facade for the Privat24 for Business (AutoClient) API.
 * Knows nothing about MongoDB, coffee shops, or Express/HTTP controllers.
 */
@Injectable()
export class Privat24Client {
    constructor(private readonly statementsClient: Privat24StatementsClient) {}

    getSettings(credentials: Privat24Credentials): Promise<Privat24Settings> {
        return this.statementsClient.getSettings(credentials);
    }

    async getTransactions(
        credentials: Privat24Credentials,
        query: Privat24StatementQuery,
    ): Promise<Privat24TransactionsResult> {
        const result = await this.statementsClient.getTransactions(credentials, query);

        return {
            items: result.items,
            summary: buildPrivat24Summary(result.items),
            period: { startDate: query.startDate, endDate: query.endDate },
            truncated: result.truncated,
        };
    }

    getInterimTransactions(credentials: Privat24Credentials, iban?: string) {
        return this.statementsClient.getInterimTransactions(credentials, iban);
    }

    getFinalTransactions(credentials: Privat24Credentials, iban?: string) {
        return this.statementsClient.getFinalTransactions(credentials, iban);
    }

    async getBalances(
        credentials: Privat24Credentials,
        query: Privat24StatementQuery,
    ): Promise<Privat24BalancesResult> {
        const result = await this.statementsClient.getBalances(credentials, query);

        return {
            items: result.items,
            period: { startDate: query.startDate, endDate: query.endDate },
            truncated: result.truncated,
        };
    }

    async getOverview(credentials: Privat24Credentials, query: Privat24StatementQuery) {
        const [transactions, balances] = await Promise.all([
            this.statementsClient.getTransactions(credentials, query),
            this.statementsClient.getBalances(credentials, query),
        ]);

        return {
            transactions: transactions.items,
            balances: balances.items,
            summary: buildPrivat24Summary(transactions.items, balances.items),
            period: { startDate: query.startDate, endDate: query.endDate },
            truncated: transactions.truncated || balances.truncated,
        };
    }
}
