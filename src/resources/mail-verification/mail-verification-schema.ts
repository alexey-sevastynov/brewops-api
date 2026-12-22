import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";
import { timing } from "../../common/constants/timing";
import { type MailVerificationType, mailVerificationTypes } from "./enums/mail-verification-type";
import type { WorkspaceRoleKey } from "../workspace-member/enums/workspace-role-key";

export interface PendingInvitationData {
    workspaceId: string;
    role: WorkspaceRoleKey;
    permissions: string[];
    coffeeShopAccess: Array<{
        coffeeShopId: string;
        role?: string;
        permissions: string[];
    }>;
}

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

    /**
     * Invitation snapshot captured at sign-up. It is applied only after the
     * user confirms the email address, so an unverified sign-up cannot claim
     * a pending invitation.
     */
    @Prop({ type: Object })
    pendingInvitations?: PendingInvitationData[];

    @Prop({ default: Date.now, expires: timing.oneHourInSeconds })
    createdAt: Date;
}

export const MailVerificationSchema = SchemaFactory.createForClass(MailVerification);
