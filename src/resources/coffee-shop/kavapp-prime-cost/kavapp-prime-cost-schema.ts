import mongoose, { Document } from "mongoose";
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import type { KavappPrimeCostDeltaItem } from "./types/kavapp-prime-cost-item";

export type KavappPrimeCostSnapshotDocument = KavappPrimeCostSnapshot & Document;

@Schema({ timestamps: true })
export class KavappPrimeCostSnapshot {
    @Prop({ required: true, type: mongoose.Schema.Types.ObjectId, ref: "CoffeeShop" })
    coffeeShopId!: mongoose.Types.ObjectId;

    @Prop({ required: true, default: () => new Date() })
    syncDate!: Date;

    @Prop({ type: Date, default: null })
    previousSyncDate!: Date | null;

    @Prop({ required: true, type: [Object], default: [] })
    drinks!: KavappPrimeCostDeltaItem[];

    @Prop({ required: true, type: [Object], default: [] })
    produces!: KavappPrimeCostDeltaItem[];

    @Prop({ required: true, type: [Object], default: [] })
    product!: KavappPrimeCostDeltaItem[];

    @Prop({ required: true, type: [Object], default: [] })
    kitchen!: KavappPrimeCostDeltaItem[];
}

export const KavappPrimeCostSnapshotSchema = SchemaFactory.createForClass(KavappPrimeCostSnapshot);

KavappPrimeCostSnapshotSchema.index({ coffeeShopId: 1, syncDate: -1 });
