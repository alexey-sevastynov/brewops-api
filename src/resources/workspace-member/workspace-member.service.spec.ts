import { ForbiddenException } from "@nestjs/common";
import { Types, type Model } from "mongoose";
import { WorkspaceMemberService } from "./workspace-member.service";
import { workspaceRoleKeys } from "./enums/workspace-role-key";
import type { WorkspaceMember } from "./workspace-member-schema";
import type { WorkspaceInvitationDocument } from "./workspace-invitation.schema";
import type { User } from "../user/user-schema";
import type { Workspace } from "../workspace/workspace-schema";
import type { CoffeeShopAccessService } from "../coffee-shop-access/coffee-shop-access.service";

jest.mock("../mail-verification/mail-service", () => ({
    sendMail: jest.fn(),
}));

interface InvitationQueryMock {
    select: jest.Mock;
    lean: jest.Mock;
    exec: jest.Mock;
}

function createService() {
    const invitationModel = {
        find: jest.fn(),
        findOne: jest.fn(),
    };
    const workspaceMemberModel = {
        findOne: jest.fn(),
    };
    const service = new WorkspaceMemberService(
        workspaceMemberModel as unknown as Model<WorkspaceMember>,
        invitationModel as unknown as Model<WorkspaceInvitationDocument>,
        {} as unknown as Model<User>,
        {} as unknown as Model<Workspace>,
        {} as unknown as CoffeeShopAccessService,
    );

    return { service, invitationModel, workspaceMemberModel };
}

describe("WorkspaceMemberService", () => {
    it("does not expose invitation tokens in getInvitations", async () => {
        const { service, invitationModel } = createService();
        const workspaceId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60718");
        const query: InvitationQueryMock = {
            select: jest.fn(),
            lean: jest.fn(),
            exec: jest.fn().mockResolvedValue([
                {
                    _id: new Types.ObjectId("64b7f0c2a1b2c3d4e5f60719"),
                    email: "invited@example.com",
                    workspaceId,
                    role: workspaceRoleKeys.custom,
                    permissions: [],
                    coffeeShopAccess: [],
                },
            ]),
        };
        query.select.mockReturnValue(query);
        query.lean.mockReturnValue(query);
        invitationModel.find.mockReturnValue(query);

        const result = await service.getInvitations(workspaceId.toString());

        expect(query.select).toHaveBeenCalledWith("-token");
        expect(result[0]).not.toHaveProperty("token");
    });

    it("rejects inviting a user as owner", async () => {
        const { service } = createService();

        await expect(
            service.inviteUser("workspace-id", "invited@example.com", workspaceRoleKeys.owner, [], "user-id"),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("rejects assigning the owner role to a member", async () => {
        const { service } = createService();

        await expect(
            service.updateMember("member-id", "workspace-id", workspaceRoleKeys.owner),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("rejects assigning the owner role to an invitation", async () => {
        const { service } = createService();

        await expect(
            service.updateInvitation("invitation-id", "workspace-id", workspaceRoleKeys.owner, []),
        ).rejects.toBeInstanceOf(ForbiddenException);
    });
});
