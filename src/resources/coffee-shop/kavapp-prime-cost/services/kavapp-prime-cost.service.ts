import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { KavappClient } from "../../../../integrations/kavapp/clients/kavapp.client";
import { CoffeeShop } from "../../coffee-shop-schema";
import { decrypt, isEncrypted } from "../../../../common/utils/crypto";
import type { KavappPrimeCostResponse } from "../../../../integrations/kavapp/types/prime-cost/kavapp-prime-cost-item";

const decryptPassword = (raw?: string | null): string | undefined => {
    if (!raw) return undefined;

    return isEncrypted(raw) ? decrypt(raw) : raw;
};

@Injectable()
export class KavappPrimeCostService {
    constructor(
        private readonly kavappClient: KavappClient,
        @InjectModel(CoffeeShop.name) private readonly coffeeShopModel: Model<CoffeeShop>,
    ) {}

    async getPrimeCost(coffeeShopId: string, pointId?: string): Promise<KavappPrimeCostResponse> {
        const { email, pass, activePointId } = await this.getShopCredentials(coffeeShopId, pointId);

        return this.kavappClient.getPrimeCostOnSalePoint(coffeeShopId, email, pass, activePointId);
    }

    private async getShopCredentials(coffeeShopId: string, pointId?: string) {
        const shop = await this.coffeeShopModel.findById(coffeeShopId).exec();

        return {
            email: shop?.kavappEmail,
            pass: decryptPassword(shop?.kavappPassword),
            activePointId: pointId || shop?.kavappPointId,
        };
    }
}
