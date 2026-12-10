import { Controller, Get, Param, Query, Req } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { StatisticsService, type StatisticsAccessContext } from "./statistics.service";
import { GetStatisticsDto } from "./dto/get-statistics.dto";
import { CheckPermission } from "../../../resources/auth/decorators/check-permission.decorator";
import { resourceNames } from "../../../common/constants/resource-names";
import { permissionActions } from "../../../common/enums/permission-action";
import { workspaceRoleKeys } from "../../workspace-member/enums/workspace-role-key";

interface StatisticsRequest {
    workspaceMember?: { role?: string };
    coffeeShopAccess?: { permissions?: string[] };
}

@ApiTags("Statistics")
@Controller("coffee-shops/:coffeeShopId/statistics")
export class StatisticsController {
    constructor(private readonly statisticsService: StatisticsService) {}

    @Get()
    @CheckPermission(resourceNames.statistics, permissionActions.read)
    @ApiOperation({ summary: "Get aggregated statistics for a specific period" })
    @ApiResponse({ status: 200, description: "Returns aggregated statistics." })
    getStatistics(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query() query: GetStatisticsDto,
        @Req() request: StatisticsRequest,
    ) {
        const role = request.workspaceMember?.role;
        const access: StatisticsAccessContext = {
            isOwnerOrAdmin: role === workspaceRoleKeys.owner || role === workspaceRoleKeys.admin,
            permissions: request.coffeeShopAccess?.permissions ?? [],
        };

        return this.statisticsService.getStatistics(coffeeShopId, query, access);
    }
}
