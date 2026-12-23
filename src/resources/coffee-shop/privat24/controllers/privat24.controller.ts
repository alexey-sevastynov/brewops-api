import { Controller, Delete, ForbiddenException, Get, Param, Query, Req } from "@nestjs/common";
import { errorMessages } from "../../../../common/constants/error-messages";
import { resourceNames } from "../../../../common/constants/resource-names";
import { permissionActions } from "../../../../common/enums/permission-action";
import { CheckPermission } from "../../../auth/decorators/check-permission.decorator";
import type { CoffeeShopDocument } from "../../coffee-shop-schema";
import type { WorkspaceMemberDocument } from "../../../workspace-member/workspace-member-schema";
import { workspaceManagementRoles } from "../../../workspace-member/enums/workspace-role-key";
import { GetPrivat24StatementDto } from "../dto/get-privat24-statement.dto";
import { Privat24IntegrationService } from "../services/privat24-integration.service";

interface GuardedRequest {
    coffeeShop?: CoffeeShopDocument;
    workspaceMember?: WorkspaceMemberDocument;
}

@Controller("coffee-shops/:coffeeShopId/privat24")
export class Privat24Controller {
    constructor(private readonly privat24IntegrationService: Privat24IntegrationService) {}

    @Get("status")
    @CheckPermission(resourceNames.privat24, permissionActions.read)
    getStatus(@Param("coffeeShopId") coffeeShopId: string) {
        return this.privat24IntegrationService.getStatus(coffeeShopId);
    }

    @Get("overview")
    @CheckPermission(resourceNames.privat24, permissionActions.read)
    getOverview(@Param("coffeeShopId") coffeeShopId: string, @Query() query: GetPrivat24StatementDto) {
        return this.privat24IntegrationService.getOverview(coffeeShopId, query);
    }

    @Get("transactions")
    @CheckPermission(resourceNames.privat24, permissionActions.read)
    getTransactions(@Param("coffeeShopId") coffeeShopId: string, @Query() query: GetPrivat24StatementDto) {
        return this.privat24IntegrationService.getTransactions(coffeeShopId, query);
    }

    @Get("balances")
    @CheckPermission(resourceNames.privat24, permissionActions.read)
    getBalances(@Param("coffeeShopId") coffeeShopId: string, @Query() query: GetPrivat24StatementDto) {
        return this.privat24IntegrationService.getBalances(coffeeShopId, query);
    }

    @Delete("credentials")
    @CheckPermission(resourceNames.privat24, permissionActions.delete)
    clearCredentials(@Param("coffeeShopId") coffeeShopId: string, @Req() req: GuardedRequest) {
        if (
            !req.workspaceMember ||
            !workspaceManagementRoles.includes(req.workspaceMember.role) ||
            !req.coffeeShop
        ) {
            throw new ForbiddenException(errorMessages.insufficientPermissions);
        }

        return this.privat24IntegrationService.clearCredentials(
            coffeeShopId,
            String(req.coffeeShop.workspaceId),
        );
    }
}
