import mongoose, { Document } from "mongoose";
import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";

export type AiUsageDocument = AiUsage & Document;

@Schema({ timestamps: true })
export class AiUsage {
    @Prop({ required: true, type: mongoose.Schema.Types.ObjectId })
    workspaceId!: mongoose.Types.ObjectId;

    @Prop({ required: true })
    dateKey!: string;

    @Prop({ required: true, default: 0 })
    count!: number;

    @Prop({ required: true, type: Date })
    expiresAt!: Date;
}

export const AiUsageSchema = SchemaFactory.createForClass(AiUsage);

AiUsageSchema.index({ workspaceId: 1, dateKey: 1 }, { unique: true });
AiUsageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
