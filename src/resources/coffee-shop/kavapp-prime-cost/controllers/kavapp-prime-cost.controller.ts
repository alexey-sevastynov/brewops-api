import { Controller, Get, Param, Post, Query } from "@nestjs/common";
import { KavappPrimeCostSyncService } from "../services/kavapp-prime-cost-sync.service";
import { KavappPrimeCostViewService } from "../services/kavapp-prime-cost-view.service";
import type { KavappPrimeCostView } from "../types/kavapp-prime-cost-view";
import { CheckPermission } from "../../../auth/decorators/check-permission.decorator";
import { resourceNames } from "../../../../common/constants/resource-names";
import { permissionActions } from "../../../../common/enums/permission-action";

@Controller("coffee-shops/:coffeeShopId/kavapp/prime-cost")
export class KavappPrimeCostController {
    constructor(
        private readonly kavappPrimeCostSyncService: KavappPrimeCostSyncService,
        private readonly kavappPrimeCostViewService: KavappPrimeCostViewService,
    ) {}

    @Get()
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getPrimeCost(@Param("coffeeShopId") coffeeShopId: string): Promise<KavappPrimeCostView> {
        return this.kavappPrimeCostViewService.getLatestPrimeCost(coffeeShopId);
    }

    @Post("sync")
    @CheckPermission(resourceNames.kavapp, permissionActions.write)
    async syncPrimeCost(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query("pointId") pointId?: string,
    ): Promise<KavappPrimeCostView> {
        const snapshot = await this.kavappPrimeCostSyncService.syncPrimeCost(coffeeShopId, pointId);

        return this.kavappPrimeCostViewService.buildView(snapshot);
    }
}
