import { mandatoryReadResources, type ResourceName } from "../constants/resource-names";
import { permissionActions, type PermissionAction } from "../enums/permission-action";

export const mandatoryReadPermissions: string[] = mandatoryReadResources.map(
    (resource) => `${resource}:${permissionActions.read}`,
);

export function isMandatoryReadResource(resource: ResourceName): boolean {
    return mandatoryReadResources.includes(resource);
}

export function withMandatoryReadPermissions(permissions: string[] = []): string[] {
    return Array.from(new Set([...permissions, ...mandatoryReadPermissions]));
}

export function hasResourcePermission(
    permissions: string[],
    resource: ResourceName,
    action: PermissionAction,
    isOwnerOrAdmin = false,
): boolean {
    if (isOwnerOrAdmin) {
        return true;
    }

    if (action === permissionActions.read && isMandatoryReadResource(resource)) {
        return true;
    }

    return (
        permissions.includes("*:*") ||
        permissions.includes(resource) ||
        permissions.includes(`${resource}:${action}`)
    );
}
