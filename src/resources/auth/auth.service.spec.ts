import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { Types, type Model } from "mongoose";
import type { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";
import type { User } from "../user/user-schema";
import type { MailVerificationService } from "../mail-verification/mail-verification.service";
import type { WorkspaceService } from "../workspace/workspace.service";
import type { WorkspaceMemberService } from "../workspace-member/workspace-member.service";
import { workspaceRoleKeys } from "../workspace-member/enums/workspace-role-key";
import { workspaceInvitationStatuses } from "../workspace-member/enums/workspace-invitation-status";
import type { SignUpDto } from "./dto/sign-up-dto";

jest.mock("../mail-verification/mail-service", () => ({
    sendMail: jest.fn(),
}));

interface InvitationRecord {
    _id: Types.ObjectId;
    workspaceId: Types.ObjectId;
    role: string;
    permissions: string[];
    coffeeShopAccess: Array<{ coffeeShopId: Types.ObjectId; role?: string; permissions: string[] }>;
    email: string;
    status: string;
}

function createSignUpDto(overrides: Partial<SignUpDto> = {}): SignUpDto {
    return {
        userName: "New User",
        email: "New.User@Example.com",
        password: "StrongPass1!",
        firstName: "New",
        lastName: "User",
        ...overrides,
    } as SignUpDto;
}

function createService(invitations: InvitationRecord[]) {
    const invitationsCollection = {
        findOne: jest.fn().mockResolvedValue(null),
        find: jest.fn().mockReturnValue({
            toArray: jest.fn().mockResolvedValue(invitations),
        }),
        updateOne: jest.fn().mockResolvedValue({ acknowledged: true }),
    };
    const db = {
        collection: jest.fn(() => invitationsCollection),
    };
    const user = {
        _id: new Types.ObjectId("64b7f0c2a1b2c3d4e5f60718"),
        userId: "generated-user-id",
        userName: "New User",
        email: "new.user@example.com",
        isVerified: false,
        firstName: "New",
        lastName: "User",
        phoneNumber: undefined,
    };
    const userModel = {
        db,
        create: jest.fn().mockResolvedValue(user),
        findByIdAndDelete: jest.fn().mockResolvedValue(user),
    };
    const jwtService = {
        sign: jest.fn().mockReturnValue("signed-token"),
    };
    const mailVerificationService = {
        sendVerificationEmail: jest.fn().mockResolvedValue("verification-token"),
    };
    const workspaceService = {
        createWorkspace: jest.fn(),
    };
    const workspaceMemberService = {
        findByUserId: jest.fn(),
        findByUserAndWorkspace: jest.fn(),
        createMember: jest.fn(),
    };
    const service = new AuthService(
        userModel as unknown as Model<User>,
        jwtService as unknown as JwtService,
        mailVerificationService as unknown as MailVerificationService,
        workspaceService as unknown as WorkspaceService,
        workspaceMemberService as unknown as WorkspaceMemberService,
    );

    return {
        service,
        userModel,
        invitationsCollection,
        jwtService,
        mailVerificationService,
        workspaceService,
        workspaceMemberService,
        user,
    };
}

describe("AuthService.signUp", () => {
    it("rejects an invitation token that belongs to another email", async () => {
        const { service, userModel, invitationsCollection } = createService([]);
        invitationsCollection.findOne.mockResolvedValue({
            _id: new Types.ObjectId(),
            workspaceId: new Types.ObjectId(),
            email: "other@example.com",
            status: workspaceInvitationStatuses.pending,
        });

        await expect(
            service.signUp(createSignUpDto({ invitationToken: "token-for-other-email" })),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(userModel.create).not.toHaveBeenCalled();
    });

    it("rejects an unknown or expired invitation token", async () => {
        const { service, userModel } = createService([]);

        await expect(
            service.signUp(createSignUpDto({ invitationToken: "missing-token" })),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(userModel.create).not.toHaveBeenCalled();
    });

    it("defers a matching invitation until the email is confirmed and returns no auth token", async () => {
        const workspaceId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60721");
        const coffeeShopId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60723");
        const invitation: InvitationRecord = {
            _id: new Types.ObjectId("64b7f0c2a1b2c3d4e5f60722"),
            workspaceId,
            role: workspaceRoleKeys.custom,
            permissions: ["coffeeShops:read"],
            coffeeShopAccess: [{ coffeeShopId, permissions: ["coffeeShops:read"] }],
            email: "new.user@example.com",
            status: workspaceInvitationStatuses.pending,
        };
        const {
            service,
            invitationsCollection,
            jwtService,
            mailVerificationService,
            workspaceMemberService,
            user,
        } = createService([invitation]);
        invitationsCollection.findOne.mockResolvedValue(invitation);

        const response = await service.signUp(createSignUpDto({ invitationToken: "valid-token" }));

        expect(response).toEqual({
            userId: user.userId,
            userName: user.userName,
            isVerified: false,
        });
        expect(response).not.toHaveProperty("token");
        expect(jwtService.sign).not.toHaveBeenCalled();
        expect(workspaceMemberService.createMember).not.toHaveBeenCalled();
        expect(invitationsCollection.updateOne).not.toHaveBeenCalled();
        expect(mailVerificationService.sendVerificationEmail).toHaveBeenCalledWith(user.email, user._id, [
            {
                workspaceId: workspaceId.toString(),
                role: workspaceRoleKeys.custom,
                permissions: ["coffeeShops:read"],
                coffeeShopAccess: [
                    {
                        coffeeShopId: coffeeShopId.toString(),
                        role: undefined,
                        permissions: ["coffeeShops:read"],
                    },
                ],
            },
        ]);
    });

    it("does not create a workspace before the email is confirmed", async () => {
        const {
            service,
            jwtService,
            workspaceService,
            workspaceMemberService,
            user,
            mailVerificationService,
        } = createService([]);

        const response = await service.signUp(createSignUpDto());

        expect(response).toEqual({
            userId: user.userId,
            userName: user.userName,
            isVerified: false,
        });
        expect(response).not.toHaveProperty("token");
        expect(jwtService.sign).not.toHaveBeenCalled();
        expect(workspaceService.createWorkspace).not.toHaveBeenCalled();
        expect(workspaceMemberService.createMember).not.toHaveBeenCalled();
        expect(mailVerificationService.sendVerificationEmail).toHaveBeenCalledWith(user.email, user._id, []);
    });
});
