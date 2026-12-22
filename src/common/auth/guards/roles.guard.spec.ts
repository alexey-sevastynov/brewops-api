import "reflect-metadata";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { RolesGuard } from "./roles.guard";
import { authMetadataKeys } from "../constants/auth-metadata-key";
import { userRoleKeys } from "../../../resources/user/enums/user-role-key";
import type { AuthenticatedUser } from "../types/authenticated-user";

function createContext(handler: () => void, user?: Partial<AuthenticatedUser>): ExecutionContext {
    return {
        getHandler: () => handler,
        getClass: () => class {},
        switchToHttp: () => ({
            getRequest: () => ({ user }),
        }),
    } as unknown as ExecutionContext;
}

describe("RolesGuard", () => {
    const guard = new RolesGuard(new Reflector());

    it("allows routes without roles metadata", () => {
        const context = createContext(() => undefined);

        expect(guard.canActivate(context)).toBe(true);
    });

    it("allows a user with a required role", () => {
        const handler = () => undefined;
        Reflect.defineMetadata(authMetadataKeys.roles, [userRoleKeys.admin], handler);
        const context = createContext(handler, { userRole: userRoleKeys.admin });

        expect(guard.canActivate(context)).toBe(true);
    });

    it("rejects a user without a required role", () => {
        const handler = () => undefined;
        Reflect.defineMetadata(authMetadataKeys.roles, [userRoleKeys.admin], handler);
        const context = createContext(handler, { userRole: userRoleKeys.user });

        expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it("rejects a request without an authenticated user", () => {
        const handler = () => undefined;
        Reflect.defineMetadata(authMetadataKeys.roles, [userRoleKeys.admin], handler);
        const context = createContext(handler);

        expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
});
