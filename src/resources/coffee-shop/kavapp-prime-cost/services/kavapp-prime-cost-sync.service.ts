import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { KavappPrimeCostSnapshot, type KavappPrimeCostSnapshotDocument } from "../kavapp-prime-cost-schema";
import { buildKavappPrimeCostDeltas } from "../utils/kavapp-prime-cost-deltas";
import { KavappPrimeCostNotificationService } from "./kavapp-prime-cost-notification.service";
import { KavappPrimeCostService } from "./kavapp-prime-cost.service";

@Injectable()
export class KavappPrimeCostSyncService {
    private readonly logger = new Logger(KavappPrimeCostSyncService.name);

    constructor(
        @InjectModel(KavappPrimeCostSnapshot.name)
        private readonly snapshotModel: Model<KavappPrimeCostSnapshotDocument>,
        private readonly kavappPrimeCostService: KavappPrimeCostService,
        private readonly notificationService: KavappPrimeCostNotificationService,
    ) {}

    async syncPrimeCost(coffeeShopId: string, pointId?: string): Promise<KavappPrimeCostSnapshotDocument> {
        const primeCost = await this.kavappPrimeCostService.getPrimeCost(coffeeShopId, pointId);
        const previousSnapshot = await this.snapshotModel
            .findOne({ coffeeShopId })
            .sort({ syncDate: -1 })
            .exec();
        const primeCostWithDeltas = buildKavappPrimeCostDeltas(primeCost, previousSnapshot);

        const snapshot = new this.snapshotModel({
            coffeeShopId,
            syncDate: new Date(),
            previousSyncDate: previousSnapshot?.syncDate ?? null,
            drinks: primeCostWithDeltas.drinks,
            produces: primeCostWithDeltas.produces,
            product: primeCostWithDeltas.product,
            kitchen: primeCostWithDeltas.kitchen,
        });

        const savedSnapshot = await snapshot.save();

        try {
            await this.notificationService.notifyIfChanged(coffeeShopId, savedSnapshot);
        } catch (error) {
            this.logger.error("Failed to send prime cost Telegram notification", error);
        }

        return savedSnapshot;
    }
}
