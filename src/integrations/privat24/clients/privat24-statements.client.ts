import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { privat24Defaults } from "../constants/privat24-defaults";
import { privat24Endpoints } from "../constants/privat24-endpoints";
import { privat24ErrorMessages } from "../constants/privat24-error-messages";
import {
    getPrivat24BalancesProblems,
    getPrivat24SettingsProblems,
    getPrivat24TransactionsProblems,
} from "../guards/privat24-response.guards";
import { mapPrivat24Balance, mapPrivat24Settings, mapPrivat24Transaction } from "../mappers/privat24.mapper";
import { Privat24LogService } from "../services/privat24-log.service";
import type { Privat24Credentials } from "../types/privat24-credentials";
import type {
    Privat24RawBalance,
    Privat24RawBalancesResponse,
    Privat24RawSettingsResponse,
    Privat24RawTransaction,
    Privat24RawTransactionsResponse,
} from "../types/privat24-raw.types";
import type {
    Privat24Balance,
    Privat24Settings,
    Privat24StatementQuery,
    Privat24Transaction,
} from "../types/privat24.types";
import { normalizeOptionalIban, toPrivat24DateParam } from "../utils/privat24-date.utils";
import { Privat24HttpClient } from "./privat24-http.client";

export interface PaginatedResult<T> {
    items: T[];
    truncated: boolean;
}

@Injectable()
export class Privat24StatementsClient {
    constructor(
        private readonly httpClient: Privat24HttpClient,
        private readonly logService: Privat24LogService,
    ) {}

    async getSettings(credentials: Privat24Credentials): Promise<Privat24Settings> {
        const endpoint = privat24Endpoints.settings;
        const response = await this.httpClient.get<Privat24RawSettingsResponse>(endpoint, credentials);
        const problems = getPrivat24SettingsProblems(response);

        if (problems.length > 0) {
            this.logService.logContractChanged(endpoint, problems);
            throw new HttpException(privat24ErrorMessages.unexpectedResponse, HttpStatus.BAD_GATEWAY);
        }

        return mapPrivat24Settings(response.settings);
    }

    async getTransactions(
        credentials: Privat24Credentials,
        query: Privat24StatementQuery,
    ): Promise<PaginatedResult<Privat24Transaction>> {
        const endpoint = privat24Endpoints.transactions;
        const iban = normalizeOptionalIban(query.iban);
        const rawTransactions = await this.fetchAllPages<
            Privat24RawTransaction,
            Privat24RawTransactionsResponse
        >(
            endpoint,
            credentials,
            {
                startDate: toPrivat24DateParam(query.startDate),
                endDate: toPrivat24DateParam(query.endDate),
                acc: iban,
                limit: privat24Defaults.pageLimit,
            },
            getPrivat24TransactionsProblems,
            (response) => response.transactions ?? [],
        );

        return {
            items: rawTransactions.items.map(mapPrivat24Transaction),
            truncated: rawTransactions.truncated,
        };
    }

    async getInterimTransactions(
        credentials: Privat24Credentials,
        iban?: string,
    ): Promise<PaginatedResult<Privat24Transaction>> {
        const endpoint = privat24Endpoints.transactionsInterim;
        const normalizedIban = normalizeOptionalIban(iban);
        const rawTransactions = await this.fetchAllPages<
            Privat24RawTransaction,
            Privat24RawTransactionsResponse
        >(
            endpoint,
            credentials,
            {
                acc: normalizedIban,
                limit: privat24Defaults.pageLimit,
            },
            getPrivat24TransactionsProblems,
            (response) => response.transactions ?? [],
        );

        return {
            items: rawTransactions.items.map(mapPrivat24Transaction),
            truncated: rawTransactions.truncated,
        };
    }

    async getFinalTransactions(
        credentials: Privat24Credentials,
        iban?: string,
    ): Promise<PaginatedResult<Privat24Transaction>> {
        const endpoint = privat24Endpoints.transactionsFinal;
        const normalizedIban = normalizeOptionalIban(iban);
        const rawTransactions = await this.fetchAllPages<
            Privat24RawTransaction,
            Privat24RawTransactionsResponse
        >(
            endpoint,
            credentials,
            {
                acc: normalizedIban,
                limit: privat24Defaults.pageLimit,
            },
            getPrivat24TransactionsProblems,
            (response) => response.transactions ?? [],
        );

        return {
            items: rawTransactions.items.map(mapPrivat24Transaction),
            truncated: rawTransactions.truncated,
        };
    }

    async getBalances(
        credentials: Privat24Credentials,
        query: Privat24StatementQuery,
    ): Promise<PaginatedResult<Privat24Balance>> {
        const endpoint = privat24Endpoints.balance;
        const iban = normalizeOptionalIban(query.iban);
        const rawBalances = await this.fetchAllPages<Privat24RawBalance, Privat24RawBalancesResponse>(
            endpoint,
            credentials,
            {
                startDate: toPrivat24DateParam(query.startDate),
                endDate: toPrivat24DateParam(query.endDate),
                acc: iban,
                limit: privat24Defaults.pageLimit,
            },
            getPrivat24BalancesProblems,
            (response) => response.balances ?? [],
        );

        return {
            items: rawBalances.items.map(mapPrivat24Balance),
            truncated: rawBalances.truncated,
        };
    }

    private async fetchAllPages<
        TItem,
        TResponse extends { exist_next_page?: boolean; next_page_id?: string },
    >(
        endpoint: string,
        credentials: Privat24Credentials,
        baseParams: Record<string, string | number | undefined>,
        validate: (data: unknown) => string[],
        extractItems: (response: TResponse) => TItem[],
    ): Promise<PaginatedResult<TItem>> {
        const collected: TItem[] = [];
        let followId: string | undefined;
        let truncated = false;

        for (let page = 0; page < privat24Defaults.maxPages; page += 1) {
            const response = await this.httpClient.get<TResponse>(endpoint, credentials, {
                ...baseParams,
                followId,
            });
            const problems = validate(response);

            if (problems.length > 0) {
                this.logService.logContractChanged(endpoint, problems);
                throw new HttpException(privat24ErrorMessages.unexpectedResponse, HttpStatus.BAD_GATEWAY);
            }

            collected.push(...extractItems(response));

            if (!response.exist_next_page || !response.next_page_id) {
                return { items: collected, truncated: false };
            }

            if (response.next_page_id === followId) {
                return { items: collected, truncated: false };
            }

            followId = response.next_page_id;

            if (page === privat24Defaults.maxPages - 1) {
                truncated = true;
            }
        }

        return { items: collected, truncated };
    }
}
