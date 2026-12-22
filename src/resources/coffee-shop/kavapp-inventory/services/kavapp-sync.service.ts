import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { KavappInventory, KavappInventorySnapshotDocument } from "../kavapp-inventory-schema";
import { KavappInventoryService } from "./kavapp-inventory.service";
import { InventoryAlertService } from "./inventory-alert.service";
import { KavappPriceChangeService } from "./kavapp-price-change.service";

@Injectable()
export class KavappSyncService {
    private readonly logger = new Logger(KavappSyncService.name);

    constructor(
        @InjectModel(KavappInventory.name)
        private readonly snapshotModel: Model<KavappInventorySnapshotDocument>,
        private readonly kavappInventoryService: KavappInventoryService,
        private readonly inventoryAlertService: InventoryAlertService,
        private readonly priceChangeService: KavappPriceChangeService,
    ) {}

    async syncInventory(
        coffeeShopId: string,
        pointId?: string,
        testAlert = false,
    ): Promise<KavappInventorySnapshotDocument> {
        const previousSnapshot = await this.getLatestSnapshot(coffeeShopId);
        const [inventory, usage] = await Promise.all([
            this.kavappInventoryService.getCurrentInventory(coffeeShopId, pointId),
            this.kavappInventoryService.getUsageSummary(coffeeShopId, pointId).catch((usageError) => {
                this.logger.warn("Failed to fetch usage summary, keeping previous usage", usageError);

                return null;
            }),
        ]);
        const now = new Date();

        const snapshot = new this.snapshotModel({
            coffeeShopId,
            syncDate: now,
            inventorySyncedAt: now,
            pricesSyncedAt: previousSnapshot?.pricesSyncedAt ?? null,
            cup: inventory.cup,
            ingredient: inventory.ingredient,
            product: inventory.product,
            kitchen: inventory.kitchen,
            usage: usage ?? previousSnapshot?.usage ?? [],
            prices: previousSnapshot?.prices ?? null,
        });

        const saved = await snapshot.save();

        try {
            await this.inventoryAlertService.checkAndNotify(coffeeShopId, inventory, testAlert);
        } catch (alertError) {
            this.logger.error("Failed to run alert checks", alertError);
        }

        return saved;
    }

    async syncPrices(coffeeShopId: string, pointId?: string) {
        const previousSnapshot = await this.getLatestSnapshot(coffeeShopId);
        const prices = await this.kavappInventoryService.getPrices(coffeeShopId, pointId);
        const now = new Date();

        const snapshot = new this.snapshotModel({
            coffeeShopId,
            syncDate: now,
            inventorySyncedAt: previousSnapshot?.inventorySyncedAt ?? null,
            pricesSyncedAt: now,
            cup: previousSnapshot?.cup ?? [],
            ingredient: previousSnapshot?.ingredient ?? [],
            product: previousSnapshot?.product ?? [],
            kitchen: previousSnapshot?.kitchen ?? [],
            usage: previousSnapshot?.usage ?? [],
            prices,
        });

        const saved = await snapshot.save();
        let changedCount = 0;

        try {
            changedCount = await this.priceChangeService.notifyIfChanged(
                coffeeShopId,
                previousSnapshot?.prices,
                prices,
            );
        } catch (priceChangeError) {
            this.logger.error("Failed to send price change Telegram notification", priceChangeError);
        }

        return { snapshot: saved, changedCount };
    }

    async getLatestSnapshot(coffeeShopId: string): Promise<KavappInventory | null> {
        return this.snapshotModel
            .findOne({ coffeeShopId })
            .sort({ syncDate: -1 })
            .lean<KavappInventory>()
            .exec();
    }

    async getHistory(coffeeShopId: string, limit = 30): Promise<KavappInventory[]> {
        return this.snapshotModel
            .find({ coffeeShopId })
            .sort({ syncDate: -1 })
            .limit(limit)
            .lean<KavappInventory[]>()
            .exec();
    }
}
