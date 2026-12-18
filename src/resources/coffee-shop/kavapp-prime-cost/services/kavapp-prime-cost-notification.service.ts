import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { TelegramService } from "../../../../infra/telegram/telegram.service";
import { CoffeeShop } from "../../coffee-shop-schema";
import { buildKavappPrimeCostTelegramMessage } from "../kavapp-prime-cost-telegram";
import type { KavappPrimeCostSnapshot } from "../kavapp-prime-cost-schema";

@Injectable()
export class KavappPrimeCostNotificationService {
    private readonly logger = new Logger(KavappPrimeCostNotificationService.name);

    constructor(
        private readonly telegramService: TelegramService,
        @InjectModel(CoffeeShop.name) private readonly coffeeShopModel: Model<CoffeeShop>,
    ) {}

    async notifyIfChanged(coffeeShopId: string, snapshot: KavappPrimeCostSnapshot): Promise<boolean> {
        const message = buildKavappPrimeCostTelegramMessage(snapshot);

        if (!message) return false;

        const shop = await this.coffeeShopModel.findById(coffeeShopId).exec();

        if (!shop?.telegramChatId) return false;

        await this.telegramService.sendMessage(shop.telegramChatId, message, null);

        this.logger.log(`Prime cost Telegram notification sent for coffee shop ${coffeeShopId}`);

        return true;
    }
}
