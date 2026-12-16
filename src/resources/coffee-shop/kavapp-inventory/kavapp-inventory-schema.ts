import mongoose, { Document } from "mongoose";
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { KavappInventoryItem } from "../../../integrations/kavapp/types/inventory/kavapp-inventory-item";
import type { KavappPriceResponse } from "../../../integrations/kavapp/types/inventory/kavapp-price-item";
import type { KavappUsageSummaryItem } from "../../../integrations/kavapp/types/inventory/kavapp-used-ingredient";

export type KavappInventorySnapshotDocument = KavappInventory & Document;

@Schema({ timestamps: true })
export class KavappInventory {
    @Prop({ required: true, type: mongoose.Schema.Types.ObjectId, ref: "CoffeeShop" })
    coffeeShopId!: mongoose.Types.ObjectId;

    @Prop({ required: true, default: () => new Date() })
    syncDate!: Date;

    @Prop({ type: Date, default: null })
    inventorySyncedAt?: Date | null;

    @Prop({ type: Date, default: null })
    pricesSyncedAt?: Date | null;

    @Prop({ required: true, type: [Object], default: [] })
    cup!: KavappInventoryItem[];

    @Prop({ required: true, type: [Object], default: [] })
    ingredient!: KavappInventoryItem[];

    @Prop({ required: true, type: [Object], default: [] })
    product!: KavappInventoryItem[];

    @Prop({ required: true, type: [Object], default: [] })
    kitchen!: KavappInventoryItem[];

    @Prop({ type: [Object], default: [] })
    usage!: KavappUsageSummaryItem[];

    @Prop({ type: Object, default: null })
    prices!: KavappPriceResponse | null;
}

export const KavappInventorySchema = SchemaFactory.createForClass(KavappInventory);

KavappInventorySchema.index({ coffeeShopId: 1, syncDate: -1 });
