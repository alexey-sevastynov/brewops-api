import "reflect-metadata";
import { UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Types, type Model } from "mongoose";
import { JwtStrategy } from "./jwt.strategy";
import type { User } from "../../user/user-schema";
import { userRoleKeys } from "../../user/enums/user-role-key";
import { userStatusKeys } from "../../user/enums/user-status-key";
import type { WorkspaceMember } from "../../workspace-member/workspace-member-schema";

interface UserFixture {
    _id: Types.ObjectId;
    userId: string;
    userName: string;
    isVerified: boolean;
    userStatus: string;
    role?: string;
}

interface MemberFixture {
    workspaceId: Types.ObjectId;
    role: string;
}

const createUser = (overrides: Partial<UserFixture> = {}): UserFixture => ({
    _id: new Types.ObjectId("64b7f0c2a1b2c3d4e5f60718"),
    userId: "user-id",
    userName: "Test User",
    isVerified: true,
    userStatus: userStatusKeys.active,
    role: userRoleKeys.user,
    ...overrides,
});

function createStrategy(user: UserFixture | null, member: MemberFixture | null = null) {
    const userModel = {
        findById: jest.fn().mockResolvedValue(user),
    } as unknown as Model<User>;
    const workspaceMemberModel = {
        findOne: jest.fn().mockReturnValue({
            exec: () => Promise.resolve(member),
        }),
    } as unknown as Model<WorkspaceMember>;
    const configService = {
        get: jest.fn().mockReturnValue("test-secret"),
    } as unknown as ConfigService;

    return new JwtStrategy(configService, userModel, workspaceMemberModel);
}

describe("JwtStrategy", () => {
    it("rejects a token without a user id", async () => {
        const strategy = createStrategy(createUser());

        await expect(strategy.validate({ id: 0 })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("rejects a token for a missing user", async () => {
        const strategy = createStrategy(null);

        await expect(strategy.validate({ id: 1 })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("rejects a blocked user", async () => {
        const strategy = createStrategy(createUser({ userStatus: userStatusKeys.blocked }));

        await expect(strategy.validate({ id: 1 })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("rejects an unverified user", async () => {
        const strategy = createStrategy(createUser({ isVerified: false }));

        await expect(strategy.validate({ id: 1 })).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("defaults the role to user when the field is absent", async () => {
        const workspaceId = new Types.ObjectId("64b7f0c2a1b2c3d4e5f60719");
        const strategy = createStrategy(createUser({ role: undefined }), {
            workspaceId,
            role: "custom",
        });

        const result = await strategy.validate({ id: 1 });

        expect(result.userRole).toBe(userRoleKeys.user);
        expect(result.workspaceId).toBe(workspaceId.toString());
        expect(result.workspaceRole).toBe("custom");
    });

    it("returns the stored user role", async () => {
        const strategy = createStrategy(createUser({ role: userRoleKeys.admin }));

        const result = await strategy.validate({ id: 1 });

        expect(result.userRole).toBe(userRoleKeys.admin);
    });
});
