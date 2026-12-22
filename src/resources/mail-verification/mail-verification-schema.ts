import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";
import { timing } from "../../common/constants/timing";
import { type MailVerificationType, mailVerificationTypes } from "./enums/mail-verification-type";

@Schema({ timestamps: true })
export class MailVerification extends Document {
    @Prop({ required: true })
    userId: string;

    @Prop({ required: true })
    token: string;

    @Prop({
        required: true,
        default: mailVerificationTypes.verification,
        type: String,
        enum: Object.values(mailVerificationTypes),
    })
    type: MailVerificationType;

    @Prop({ default: Date.now, expires: timing.oneHourInSeconds })
    createdAt: Date;
}

export const MailVerificationSchema = SchemaFactory.createForClass(MailVerification);
