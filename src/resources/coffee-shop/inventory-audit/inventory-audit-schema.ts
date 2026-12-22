import mongoose, { Document } from "mongoose";
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";

export type InventoryAuditDocument = InventoryAudit & Document;

@Schema({
    timestamps: true,
})
export class InventoryAudit {
    @Prop({ required: true, type: mongoose.Schema.Types.ObjectId, ref: "CoffeeShop" })
    coffeeShopId!: mongoose.Types.ObjectId;

    @Prop({ required: true })
    title!: string;

    @Prop({ required: true, min: 0 })
    shortageAmount!: number;

    @Prop({ required: true, min: 0 })
    surplusAmount!: number;

    @Prop({ required: true })
    validFrom!: Date;

    @Prop({ required: true })
    validTo!: Date;

    @Prop()
    description?: string;

    @Prop()
    receiptUrl?: string;
}

export const InventoryAuditSchema = SchemaFactory.createForClass(InventoryAudit);

InventoryAuditSchema.index({ coffeeShopId: 1, createdAt: -1 });
InventoryAuditSchema.index({ coffeeShopId: 1, validFrom: 1, validTo: 1 });
