import { Controller, Get, Post, Query, Param, ParseIntPipe, DefaultValuePipe } from "@nestjs/common";
import { KavappInventoryResponse } from "../../../../integrations/kavapp/types/inventory/kavapp-inventory-response";
import { KavappInventoryService } from "../services/kavapp-inventory.service";
import { KavappSyncService } from "../services/kavapp-sync.service";
import { KavappCatalogItem } from "../../../../integrations/kavapp/types/inventory/kavapp-inventory-item";
import {
    KavappUsageSummaryItem,
    KavappUsedIngredientItem,
} from "../../../../integrations/kavapp/types/inventory/kavapp-used-ingredient";
import { CheckPermission } from "../../../../resources/auth/decorators/check-permission.decorator";
import { resourceNames } from "../../../../common/constants/resource-names";
import { permissionActions } from "../../../../common/enums/permission-action";

@Controller("coffee-shops/:coffeeShopId/kavapp")
export class KavappInventoryController {
    constructor(
        private readonly kavappInventoryService: KavappInventoryService,
        private readonly kavappSyncService: KavappSyncService,
    ) {}

    @Get("inventory")
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getInventory(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query("pointId") pointId?: string,
    ): Promise<KavappInventoryResponse> {
        return this.kavappInventoryService.getCurrentInventory(coffeeShopId, pointId);
    }

    @Get("catalog")
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getCatalog(@Param("coffeeShopId") coffeeShopId: string): Promise<KavappCatalogItem[]> {
        return this.kavappInventoryService.getCatalog(coffeeShopId);
    }

    @Get("used-ingredients")
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getUsedIngredients(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query("sdtime") sdtime?: string,
        @Query("edtime") edtime?: string,
        @Query("pointId") pointId?: string,
    ): Promise<KavappUsedIngredientItem[]> {
        return this.kavappInventoryService.getUsedIngredients(coffeeShopId, sdtime, edtime, pointId);
    }

    @Get("usage-summary")
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getUsageSummary(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query("pointId") pointId?: string,
    ): Promise<KavappUsageSummaryItem[]> {
        return this.kavappInventoryService.getUsageSummary(coffeeShopId, pointId);
    }

    @Post("sync")
    @CheckPermission(resourceNames.kavapp, permissionActions.write)
    async sync(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query("pointId") pointId?: string,
        @Query("testAlert") testAlert?: string,
    ) {
        const isTest = testAlert === "true";
        return this.kavappSyncService.sync(coffeeShopId, pointId, isTest);
    }

    @Get("snapshots/latest")
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getLatestSnapshot(@Param("coffeeShopId") coffeeShopId: string) {
        return this.kavappSyncService.getLatestSnapshot(coffeeShopId);
    }

    @Get("snapshots")
    @CheckPermission(resourceNames.kavapp, permissionActions.read)
    async getSnapshots(
        @Param("coffeeShopId") coffeeShopId: string,
        @Query("limit", new DefaultValuePipe(30), ParseIntPipe) limit: number,
    ) {
        return this.kavappSyncService.getHistory(coffeeShopId, limit);
    }
}
