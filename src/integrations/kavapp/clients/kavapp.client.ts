import { Injectable } from "@nestjs/common";

import { KavappAuthClient } from "./kavapp-auth.client";
import { KavappInventoryClient } from "./kavapp-inventory.client";
import { KavappSalesClient } from "./kavapp-sales.client";
import { KavappPrimeCostClient } from "./kavapp-prime-cost.client";

import { KavappInventoryResponse } from "../types/inventory/kavapp-inventory-response";
import type { KavappPrimeCostResponse } from "../types/prime-cost/kavapp-prime-cost-item";

@Injectable()
export class KavappClient {
    constructor(
        private readonly authClient: KavappAuthClient,
        private readonly inventoryClient: KavappInventoryClient,
        private readonly salesClient: KavappSalesClient,
        private readonly primeCostClient: KavappPrimeCostClient,
    ) {}

    login(coffeeShopId: string, email?: string, password?: string) {
        return this.authClient.login(coffeeShopId, email, password);
    }

    getPrimeCostOnSalePoint(
        coffeeShopId: string,
        email?: string,
        password?: string,
        pointId?: string,
    ): Promise<KavappPrimeCostResponse> {
        return this.primeCostClient.getPrimeCostOnSalePoint(coffeeShopId, email, password, pointId);
    }

    getInventory(
        coffeeShopId: string,
        email?: string,
        password?: string,
        pointId?: string,
    ): Promise<KavappInventoryResponse> {
        return this.inventoryClient.getInventory(coffeeShopId, email, password, pointId);
    }

    getCatalog(coffeeShopId: string, email?: string, password?: string) {
        return this.inventoryClient.getCatalog(coffeeShopId, email, password);
    }

    getUsedIngredients(
        coffeeShopId: string,
        sdtime: string,
        edtime: string,
        email?: string,
        password?: string,
        pointId?: string,
    ) {
        return this.inventoryClient.getUsedIngredients(
            coffeeShopId,
            sdtime,
            edtime,
            email,
            password,
            pointId,
        );
    }

    getDailySalesRaw(
        coffeeShopId: string,
        sdtime: string,
        edtime: string,
        email?: string,
        password?: string,
        pointId?: string,
    ) {
        return this.salesClient.getDailySalesRaw(coffeeShopId, sdtime, edtime, email, password, pointId);
    }
}
