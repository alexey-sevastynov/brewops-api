import mongoose, { Document } from "mongoose";
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import type { KavappInventoryItemType } from "../../../integrations/kavapp/types/inventory/kavapp-inventory-item";
import { kavappInventoryItemTypes } from "../../../integrations/kavapp/constants/kavapp-inventory";

export type InventoryAlertRuleDocument = InventoryAlertRule & Document;

@Schema({ timestamps: true })
export class InventoryAlertRule {
    @Prop({ required: true, type: mongoose.Schema.Types.ObjectId, ref: "CoffeeShop" })
    coffeeShopId!: mongoose.Types.ObjectId;

    createdAt?: Date;
    updatedAt?: Date;

    @Prop({ required: true, type: String, enum: kavappInventoryItemTypes })
    itemType!: KavappInventoryItemType;

    @Prop({ required: true })
    kavappItemId!: string;

    @Prop({ required: true })
    name!: string;

    @Prop({ required: false, default: "" })
    unit!: string;

    @Prop({ required: false, min: 0, default: 0 })
    threshold!: number;

    @Prop({ required: false, default: false })
    isIgnored!: boolean;

    @Prop()
    description?: string;
}

export const InventoryAlertRuleSchema = SchemaFactory.createForClass(InventoryAlertRule);

InventoryAlertRuleSchema.index({ coffeeShopId: 1, itemType: 1, kavappItemId: 1 }, { unique: true });
InventoryAlertRuleSchema.index({ coffeeShopId: 1, itemType: 1, name: 1 });
