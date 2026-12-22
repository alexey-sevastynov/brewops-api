import "reflect-metadata";
import { Types, type Model } from "mongoose";
import { MailVerificationService } from "./mail-verification.service";
import type { MailVerification, PendingInvitationData } from "./mail-verification-schema";
import type { User } from "../user/user-schema";
import type { WorkspaceMemberService } from "../workspace-member/workspace-member.service";
import type { WorkspaceService } from "../workspace/workspace.service";
import type { CoffeeShopAccessService } from "../coffee-shop-access/coffee-shop-access.service";
import { mailVerificationTypes } from "./enums/mail-verification-type";
import { sendMail } from "./mail-service";
import { workspaceRoleKeys } from "../workspace-member/enums/workspace-role-key";
import { workspaceInvitationStatuses } from "../workspace-member/enums/workspace-invitation-status";
import { withMandatoryReadPermissions } from "../../common/utils/permissions";

jest.mock("./mail-service", () => ({
    sendMail: jest.fn().mockResolvedValue(undefined),
}));

const userId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60718");
const memberId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60720");
const ownWorkspaceId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60719");

function createService(record: Record<string, unknown> | null = null) {
    const verificationModel = {
        create: jest.fn().mockResolvedValue({}),
        findOneAndDelete: jest.fn().mockResolvedValue(record),
    };
    const userModel = {
        findByIdAndUpdate: jest.fn().mockResolvedValue({}),
        db: {
            collection: jest.fn().mockReturnValue({
                updateOne: jest.fn().mockResolvedValue({ acknowledged: true }),
            }),
        },
    };
    const workspaceMemberService = {
        findByUserId: jest.fn().mockResolvedValue(null),
        findByUserAndWorkspace: jest.fn().mockResolvedValue(null),
        createMember: jest.fn().mockResolvedValue({ _id: memberId }),
    };
    const workspaceService = {
        createWorkspace: jest.fn().mockResolvedValue({ _id: ownWorkspaceId }),
    };
    const coffeeShopAccessService = {
        setMemberShopAccess: jest.fn().mockResolvedValue([]),
    };
    const service = new MailVerificationService(
        verificationModel as unknown as Model<MailVerification>,
        userModel as unknown as Model<User>,
        workspaceMemberService as unknown as WorkspaceMemberService,
        workspaceService as unknown as WorkspaceService,
        coffeeShopAccessService as unknown as CoffeeShopAccessService,
    );

    return {
        service,
        verificationModel,
        userModel,
        workspaceMemberService,
        workspaceService,
        coffeeShopAccessService,
    };
}

describe("MailVerificationService", () => {
    beforeEach(() => {
        (sendMail as jest.Mock).mockClear();
    });

    it("stores verification tokens with the verification type", async () => {
        const { service, verificationModel } = createService();

        const token = await service.sendVerificationEmail("user@example.com", userId);

        expect(verificationModel.create).toHaveBeenCalledWith({
            userId: userId.toString(),
            token,
            type: mailVerificationTypes.verification,
        });
    });

    it("stores pending invitations on the verification record", async () => {
        const { service, verificationModel } = createService();
        const pendingInvitations: PendingInvitationData[] = [
            {
                workspaceId: "workspace-1",
                role: workspaceRoleKeys.custom,
                permissions: [],
                coffeeShopAccess: [],
            },
        ];

        await service.sendVerificationEmail("user@example.com", userId, pendingInvitations);

        expect(verificationModel.create).toHaveBeenCalledWith(
            expect.objectContaining({ pendingInvitations }),
        );
    });

    it("stores password-reset tokens with the password-reset type", async () => {
        const { service, verificationModel } = createService();

        await service.sendPasswordResetEmail("user@example.com", "reset-token", userId);

        expect(verificationModel.create).toHaveBeenCalledWith({
            userId: userId.toString(),
            token: "reset-token",
            type: mailVerificationTypes.passwordReset,
        });
    });

    it("confirms only verification tokens and marks the user as verified", async () => {
        const { service, verificationModel, userModel } = createService({
            userId: userId.toString(),
            token: "verify-token",
        });

        const result = await service.confirmToken("verify-token");

        expect(result).toBe(true);
        expect(verificationModel.findOneAndDelete).toHaveBeenCalledWith({
            token: "verify-token",
            type: mailVerificationTypes.verification,
        });
        expect(userModel.findByIdAndUpdate).toHaveBeenCalledWith(userId.toString(), { isVerified: true });
    });

    it("does not accept a password-reset token as an email verification token", async () => {
        const { service, userModel } = createService(null);

        const result = await service.confirmToken("reset-token");

        expect(result).toBe(false);
        expect(userModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it("applies pending invitations only after the email is confirmed", async () => {
        const coffeeShopId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60723");
        const pendingInvitations: PendingInvitationData[] = [
            {
                workspaceId: "workspace-1",
                role: workspaceRoleKeys.custom,
                permissions: ["coffeeShops:read"],
                coffeeShopAccess: [
                    { coffeeShopId: coffeeShopId.toString(), permissions: ["coffeeShops:write"] },
                ],
            },
        ];
        const { service, userModel, workspaceMemberService, coffeeShopAccessService } = createService({
            userId: userId.toString(),
            token: "verify-token",
            pendingInvitations,
        });

        await service.confirmToken("verify-token");

        expect(workspaceMemberService.createMember).toHaveBeenCalledWith(
            userId.toString(),
            "workspace-1",
            workspaceRoleKeys.custom,
            ["coffeeShops:read"],
        );
        expect(coffeeShopAccessService.setMemberShopAccess).toHaveBeenCalledWith(memberId.toString(), [
            {
                coffeeShopId: coffeeShopId.toString(),
                role: workspaceRoleKeys.custom,
                permissions: withMandatoryReadPermissions(["coffeeShops:write"]),
            },
        ]);
        expect(userModel.db.collection).toHaveBeenCalledWith("workspaceinvitations");
        const collectionMock = userModel.db.collection as jest.Mock<{ updateOne: jest.Mock }, [string]>;
        const collectionResult = collectionMock.mock.results[0]?.value as
            | { updateOne: jest.Mock }
            | undefined;
        const updateOne = collectionResult?.updateOne;
        expect(updateOne).toHaveBeenCalledWith(
            { workspaceId: "workspace-1", status: workspaceInvitationStatuses.pending },
            { $set: { status: workspaceInvitationStatuses.accepted } },
        );
    });

    it("creates an own workspace when there are no invitations", async () => {
        const { service, workspaceService, workspaceMemberService } = createService({
            userId: userId.toString(),
            token: "verify-token",
        });

        await service.confirmToken("verify-token");

        expect(workspaceService.createWorkspace).toHaveBeenCalledWith({ name: "My workspace" });
        expect(workspaceMemberService.createMember).toHaveBeenCalledWith(
            userId.toString(),
            ownWorkspaceId.toString(),
            workspaceRoleKeys.owner,
        );
    });
});
