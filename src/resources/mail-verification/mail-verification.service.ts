import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { createId } from "../../common/utils/id-generator";
import { MailVerification, type PendingInvitationData } from "./mail-verification-schema";
import { User } from "../../resources/user/user-schema";
import { WithObjectId } from "../../common/types/with-object-id";
import { resetPasswordEmailHtml, verificationEmailHtml } from "./constants/verification-email-html";
import { sendMail } from "./mail-service";
import { getEnv } from "../../common/utils/infra/env-functions";
import { envKeys } from "../../common/enums/infra/env-key";
import { mailVerificationTypes } from "./enums/mail-verification-type";
import { WorkspaceMemberService } from "../workspace-member/workspace-member.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { CoffeeShopAccessService } from "../coffee-shop-access/coffee-shop-access.service";
import { workspaceRoleKeys } from "../workspace-member/enums/workspace-role-key";
import { workspaceInvitationStatuses } from "../workspace-member/enums/workspace-invitation-status";
import { withMandatoryReadPermissions } from "../../common/utils/permissions";

@Injectable()
export class MailVerificationService {
    constructor(
        @InjectModel(MailVerification.name) private readonly verificationModel: Model<MailVerification>,
        @InjectModel(User.name) private readonly userModel: Model<User>,
        private readonly workspaceMemberService: WorkspaceMemberService,
        private readonly workspaceService: WorkspaceService,
        private readonly coffeeShopAccessService: CoffeeShopAccessService,
    ) {}

    async sendVerificationEmail(
        userEmail: string,
        userId: WithObjectId,
        pendingInvitations?: PendingInvitationData[],
    ) {
        const token = createId();
        const userIdString = userId._id.toHexString();

        await this.verificationModel.create({
            userId: userIdString,
            token,
            type: mailVerificationTypes.verification,
            ...(pendingInvitations?.length ? { pendingInvitations } : {}),
        });

        const verificationLink = `${getEnv(envKeys.frontendBaseUrl)}/auth/verify?token=${token}`;

        await sendMail({
            to: userEmail,
            subject: "Confirm Your Account",
            html: verificationEmailHtml(verificationLink),
        });

        return token;
    }

    async sendPasswordResetEmail(userEmail: string, token: string, userId: WithObjectId) {
        await this.verificationModel.create({
            userId: userId._id.toHexString(),
            token,
            type: mailVerificationTypes.passwordReset,
        });

        const resetLink = `${getEnv(envKeys.frontendBaseUrl)}/auth/reset-password?token=${token}`;

        await sendMail({
            to: userEmail,
            subject: "Reset Your Password",
            html: resetPasswordEmailHtml(resetLink),
        });
    }

    async confirmToken(token: string) {
        const record = await this.verificationModel.findOneAndDelete({
            token,
            type: mailVerificationTypes.verification,
        });

        if (!record) return false;

        await this.userModel.findByIdAndUpdate(record.userId, { isVerified: true });

        await this.applyPendingInvitations(record.userId, record.pendingInvitations ?? []);

        return true;
    }

    /**
     * Turns invitations captured at sign-up into real workspace memberships.
     * Runs only after the email is confirmed, so an unverified registration
     * cannot consume an invitation.
     */
    private async applyPendingInvitations(userId: string, invitations: PendingInvitationData[]) {
        if (!invitations.length) {
            await this.createOwnWorkspaceIfMissing(userId);
            return;
        }

        const db = this.userModel.db;

        for (const invitation of invitations) {
            const workspaceId = String(invitation.workspaceId);
            const existingMember = await this.workspaceMemberService.findByUserAndWorkspace(
                userId,
                workspaceId,
            );

            if (!existingMember) {
                const member = await this.workspaceMemberService.createMember(
                    userId,
                    workspaceId,
                    invitation.role,
                    invitation.permissions,
                );

                if (invitation.coffeeShopAccess?.length) {
                    await this.coffeeShopAccessService.setMemberShopAccess(
                        member._id.toString(),
                        invitation.coffeeShopAccess.map((item) => ({
                            coffeeShopId: String(item.coffeeShopId),
                            role: item.role || workspaceRoleKeys.custom,
                            permissions: withMandatoryReadPermissions(item.permissions || []),
                        })),
                    );
                }
            }

            await db
                .collection("workspaceinvitations")
                .updateOne(
                    { workspaceId: invitation.workspaceId, status: workspaceInvitationStatuses.pending },
                    { $set: { status: workspaceInvitationStatuses.accepted } },
                );
        }

        await this.createOwnWorkspaceIfMissing(userId);
    }

    private async createOwnWorkspaceIfMissing(userId: string) {
        const member = await this.workspaceMemberService.findByUserId(userId);

        if (member) return;

        const workspace = await this.workspaceService.createWorkspace({ name: "My workspace" });

        await this.workspaceMemberService.createMember(
            userId,
            String(workspace._id),
            workspaceRoleKeys.owner,
        );
    }
}
