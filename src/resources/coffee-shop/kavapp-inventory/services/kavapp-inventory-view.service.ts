import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { KavappInventory, KavappInventorySnapshotDocument } from "../kavapp-inventory-schema";
import { KavappInventoryView } from "../types/kavapp-inventory-view";
import { enrichKavappSnapshot } from "../utils/kavapp-inventory-enrich";

@Injectable()
export class KavappInventoryViewService {
    constructor(
        @InjectModel(KavappInventory.name)
        private readonly snapshotModel: Model<KavappInventorySnapshotDocument>,
    ) {}

    async getLatestInventory(coffeeShopId: string): Promise<KavappInventoryView> {
        const snapshot = await this.snapshotModel
            .findOne({ coffeeShopId })
            .sort({ syncDate: -1 })
            .lean()
            .exec();

        return enrichKavappSnapshot(snapshot);
    }
}
