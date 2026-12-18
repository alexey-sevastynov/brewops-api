import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { KavappPrimeCostSnapshot, type KavappPrimeCostSnapshotDocument } from "../kavapp-prime-cost-schema";
import type { KavappPrimeCostDeltaItem } from "../types/kavapp-prime-cost-item";
import type { KavappPrimeCostView } from "../types/kavapp-prime-cost-view";

@Injectable()
export class KavappPrimeCostViewService {
    constructor(
        @InjectModel(KavappPrimeCostSnapshot.name)
        private readonly snapshotModel: Model<KavappPrimeCostSnapshotDocument>,
    ) {}

    async getLatestPrimeCost(coffeeShopId: string): Promise<KavappPrimeCostView> {
        const snapshot = await this.snapshotModel.findOne({ coffeeShopId }).sort({ syncDate: -1 }).exec();

        return this.buildView(snapshot);
    }

    buildView(snapshot: KavappPrimeCostSnapshot | null): KavappPrimeCostView {
        return {
            drinks: normalizePrimeCostItems(snapshot?.drinks),
            produces: normalizePrimeCostItems(snapshot?.produces),
            product: normalizePrimeCostItems(snapshot?.product),
            kitchen: normalizePrimeCostItems(snapshot?.kitchen),
            syncedAt: toIsoDate(snapshot?.syncDate),
            previousSyncedAt: toIsoDate(snapshot?.previousSyncDate),
        };
    }
}

function normalizePrimeCostItems(items: KavappPrimeCostDeltaItem[] = []): KavappPrimeCostDeltaItem[] {
    return items.map((item) => ({
        ...item,
        costDelta: item.costDelta ?? null,
        costDeltaPercent: item.costDeltaPercent ?? null,
        marginDelta: item.marginDelta ?? null,
    }));
}

function toIsoDate(value?: Date | null): string | null {
    return value ? new Date(value).toISOString() : null;
}
