import { Injectable, InternalServerErrorException, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { decrypt, isEncrypted } from "../../../../common/utils/crypto";
import { errorMessages } from "../../../../common/constants/error-messages";
import { Privat24Client } from "../../../../integrations/privat24/clients/privat24.client";
import { privat24ErrorMessages } from "../../../../integrations/privat24/constants/privat24-error-messages";
import type { Privat24Credentials } from "../../../../integrations/privat24/types/privat24-credentials";
import type {
    Privat24BalancesResult,
    Privat24Settings,
    Privat24TransactionsResult,
} from "../../../../integrations/privat24/types/privat24.types";
import {
    normalizeOptionalIban,
    resolveStatementPeriod,
} from "../../../../integrations/privat24/utils/privat24-date.utils";
import { CoffeeShop } from "../../coffee-shop-schema";
import { CoffeeShopService } from "../../coffee-shop.service";
import type { GetPrivat24StatementDto } from "../dto/get-privat24-statement.dto";

export interface Privat24StatusResponse {
    configured: boolean;
    iban?: string;
    accountSettings?: Privat24Settings;
}

@Injectable()
export class Privat24IntegrationService {
    constructor(
        private readonly privat24Client: Privat24Client,
        private readonly coffeeShopService: CoffeeShopService,
        @InjectModel(CoffeeShop.name) private readonly coffeeShopModel: Model<CoffeeShop>,
    ) {}

    async getStatus(coffeeShopId: string): Promise<Privat24StatusResponse> {
        const stored = await this.loadShopPrivat24Fields(coffeeShopId);

        if (!stored.privat24ClientId || !stored.privat24Token) {
            return { configured: false, iban: stored.privat24Iban };
        }

        const credentials = this.decryptCredentials(stored.privat24ClientId, stored.privat24Token);
        const accountSettings = await this.privat24Client.getSettings(credentials);

        return {
            configured: true,
            iban: stored.privat24Iban,
            accountSettings,
        };
    }

    async getTransactions(
        coffeeShopId: string,
        query: GetPrivat24StatementDto,
    ): Promise<Privat24TransactionsResult & { iban?: string }> {
        const { credentials, iban } = await this.getRequiredCredentials(coffeeShopId, query.iban);
        const period = resolveStatementPeriod(query.startDate, query.endDate);
        const result = await this.privat24Client.getTransactions(credentials, {
            ...period,
            iban,
        });

        const direction = query.direction ?? "all";
        const items =
            direction === "all" ? result.items : result.items.filter((tx) => tx.direction === direction);

        return {
            ...result,
            items,
            iban,
        };
    }

    async getBalances(
        coffeeShopId: string,
        query: GetPrivat24StatementDto,
    ): Promise<Privat24BalancesResult & { iban?: string }> {
        const { credentials, iban } = await this.getRequiredCredentials(coffeeShopId, query.iban);
        const period = resolveStatementPeriod(query.startDate, query.endDate);
        const result = await this.privat24Client.getBalances(credentials, {
            ...period,
            iban,
        });

        return {
            ...result,
            iban,
        };
    }

    async getOverview(coffeeShopId: string, query: GetPrivat24StatementDto) {
        const { credentials, iban } = await this.getRequiredCredentials(coffeeShopId, query.iban);
        const period = resolveStatementPeriod(query.startDate, query.endDate);
        const overview = await this.privat24Client.getOverview(credentials, {
            ...period,
            iban,
        });

        return {
            ...overview,
            iban,
        };
    }

    clearCredentials(coffeeShopId: string, workspaceId: string) {
        return this.coffeeShopService.clearPrivat24Credentials(coffeeShopId, workspaceId);
    }

    private async getRequiredCredentials(
        coffeeShopId: string,
        ibanOverride?: string,
    ): Promise<{ credentials: Privat24Credentials; iban?: string }> {
        const stored = await this.loadShopPrivat24Fields(coffeeShopId);

        if (!stored.privat24ClientId || !stored.privat24Token) {
            throw new NotFoundException(privat24ErrorMessages.credentialsMissing);
        }

        const credentials = this.decryptCredentials(stored.privat24ClientId, stored.privat24Token);
        const iban = normalizeOptionalIban(ibanOverride ?? stored.privat24Iban);

        return { credentials, iban };
    }

    private async loadShopPrivat24Fields(coffeeShopId: string) {
        const shop = await this.coffeeShopModel
            .findById(coffeeShopId)
            .select("+privat24ClientId +privat24Token privat24Iban")
            .lean<Pick<CoffeeShop, "privat24ClientId" | "privat24Token" | "privat24Iban">>()
            .exec();

        if (!shop) {
            throw new NotFoundException(errorMessages.notFound.replace("{0}", CoffeeShop.name));
        }

        return shop;
    }

    /**
     * Strictly requires AES-256-GCM encrypted values — never falls back to plaintext.
     */
    private decryptCredentials(encryptedClientId: string, encryptedToken: string): Privat24Credentials {
        if (!isEncrypted(encryptedClientId) || !isEncrypted(encryptedToken)) {
            throw new InternalServerErrorException(privat24ErrorMessages.credentialsInvalidFormat);
        }

        try {
            return {
                id: decrypt(encryptedClientId),
                token: decrypt(encryptedToken),
            };
        } catch {
            throw new InternalServerErrorException(privat24ErrorMessages.credentialsInvalidFormat);
        }
    }
}
