import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { format, subDays } from "date-fns";
import { Model } from "mongoose";
import { KavappClient } from "../../../../integrations/kavapp/clients/kavapp.client";
import { KavappPriceClient } from "../../../../integrations/kavapp/clients/kavapp-price.client";
import { KavappInventoryMapper } from "../../../../integrations/kavapp/mappers/kavapp-inventory.mapper";
import { KavappCatalogItem } from "../../../../integrations/kavapp/types/inventory/kavapp-inventory-item";
import { KavappInventoryResponse } from "../../../../integrations/kavapp/types/inventory/kavapp-inventory-response";
import type { KavappPriceResponse } from "../../../../integrations/kavapp/types/inventory/kavapp-price-item";
import {
    KavappUsageSummaryItem,
    KavappUsedIngredientItem,
} from "../../../../integrations/kavapp/types/inventory/kavapp-used-ingredient";
import { CoffeeShop } from "../../coffee-shop-schema";
import { decrypt, isEncrypted } from "../../../../common/utils/crypto";
import { roundToPrecision } from "../../../../common/utils/number";

const decryptPassword = (raw?: string | null): string | undefined => {
    if (!raw) return undefined;
    return isEncrypted(raw) ? decrypt(raw) : raw;
};

const normalizeItemName = (name: string): string =>
    name.normalize("NFKC").replace(/\s+/g, " ").trim().toLocaleLowerCase("uk-UA");

const formatIsoDate = (date: Date): string => format(date, "yyyy-MM-dd");

@Injectable()
export class KavappInventoryService {
    constructor(
        private readonly kavappClient: KavappClient,
        private readonly kavappPriceClient: KavappPriceClient,
        @InjectModel(CoffeeShop.name) private readonly coffeeShopModel: Model<CoffeeShop>,
    ) {}

    async getCurrentInventory(coffeeShopId: string, pointId?: string): Promise<KavappInventoryResponse> {
        const { email, pass, activePointId } = await this.getShopCredentials(coffeeShopId, pointId);

        const response = await this.kavappClient.getInventory(coffeeShopId, email, pass, activePointId);

        return KavappInventoryMapper.map(response);
    }

    async getPrices(coffeeShopId: string, pointId?: string): Promise<KavappPriceResponse> {
        const { email, pass, activePointId } = await this.getShopCredentials(coffeeShopId, pointId);

        return this.kavappPriceClient.getPrices(coffeeShopId, email, pass, activePointId);
    }

    async getCatalog(coffeeShopId: string): Promise<KavappCatalogItem[]> {
        const { email, pass } = await this.getShopCredentials(coffeeShopId);

        return this.kavappClient.getCatalog(coffeeShopId, email, pass);
    }

    async getUsedIngredients(
        coffeeShopId: string,
        sdtime?: string,
        edtime?: string,
        pointId?: string,
    ): Promise<KavappUsedIngredientItem[]> {
        const { email, pass, activePointId } = await this.getShopCredentials(coffeeShopId, pointId);
        const today = new Date();
        const endDate = edtime || formatIsoDate(today);
        const startDate = sdtime || formatIsoDate(subDays(today, 30));

        return this.kavappClient.getUsedIngredients(
            coffeeShopId,
            startDate,
            endDate,
            email,
            pass,
            activePointId,
        );
    }

    async getUsageSummary(coffeeShopId: string, pointId?: string): Promise<KavappUsageSummaryItem[]> {
        const { email, pass, activePointId } = await this.getShopCredentials(coffeeShopId, pointId);
        const today = new Date();
        const edtime = formatIsoDate(today);

        const [usage30d, usage14d, usage7d] = await Promise.all([
            this.kavappClient.getUsedIngredients(
                coffeeShopId,
                formatIsoDate(subDays(today, 30)),
                edtime,
                email,
                pass,
                activePointId,
            ),
            this.kavappClient.getUsedIngredients(
                coffeeShopId,
                formatIsoDate(subDays(today, 14)),
                edtime,
                email,
                pass,
                activePointId,
            ),
            this.kavappClient.getUsedIngredients(
                coffeeShopId,
                formatIsoDate(subDays(today, 7)),
                edtime,
                email,
                pass,
                activePointId,
            ),
        ]);

        const usage14dMap = this.buildUsageValueMap(usage14d);
        const usage7dMap = this.buildUsageValueMap(usage7d);

        return usage30d.flatMap((item): KavappUsageSummaryItem[] => {
            const total30d = Math.round(item.value);
            if (total30d <= 0) return [];

            const key = this.getItemKey(item);
            const perDay = total30d / 30;

            return [
                {
                    itemType: item.itemType,
                    name: item.name,
                    units: item.units,
                    unitsName: item.unitsName,
                    total30d,
                    perDay: roundToPrecision(perDay, 2),
                    perWeek: roundToPrecision(perDay * 7, 2),
                    presets: {
                        days7: Math.round(usage7dMap.get(key) ?? 0),
                        days14: Math.round(usage14dMap.get(key) ?? 0),
                        days30: total30d,
                    },
                },
            ];
        });
    }

    private async getShopCredentials(coffeeShopId: string, pointId?: string) {
        const shop = await this.coffeeShopModel.findById(coffeeShopId).exec();

        return {
            email: shop?.kavappEmail,
            pass: decryptPassword(shop?.kavappPassword),
            activePointId: pointId || shop?.kavappPointId,
        };
    }

    private buildUsageValueMap(items: KavappUsedIngredientItem[]): Map<string, number> {
        const map = new Map<string, number>();

        for (const item of items) {
            const key = this.getItemKey(item);
            map.set(key, (map.get(key) ?? 0) + item.value);
        }

        return map;
    }

    private getItemKey(item: Pick<KavappUsedIngredientItem, "itemType" | "name">): string {
        return `${item.itemType}:${normalizeItemName(item.name)}`;
    }
}
