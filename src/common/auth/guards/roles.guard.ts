import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { authMetadataKeys } from "../constants/auth-metadata-key";
import { errorMessages } from "../../constants/error-messages";
import { type UserRoleKey } from "../../../resources/user/enums/user-role-key";
import { type AuthenticatedUser } from "../types/authenticated-user";

interface RolesGuardRequest {
    user?: AuthenticatedUser;
}

@Injectable()
export class RolesGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const requiredRoles = this.reflector.getAllAndOverride<UserRoleKey[]>(authMetadataKeys.roles, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (!requiredRoles?.length) {
            return true;
        }

        const request = context.switchToHttp().getRequest<RolesGuardRequest>();
        const user = request.user;

        if (!user?.userRole || !requiredRoles.includes(user.userRole)) {
            throw new ForbiddenException(errorMessages.insufficientPermissions);
        }

        return true;
    }
}
