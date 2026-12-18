import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { TelegramService } from "../../../../infra/telegram/telegram.service";
import {
    KavappPriceItem,
    KavappPriceResponse,
} from "../../../../integrations/kavapp/types/inventory/kavapp-price-item";
import { kavappInventoryItemTypes } from "../../../../integrations/kavapp/constants/kavapp-inventory";
import { buildPriceChangeTelegramMessage } from "../../../../common/utils/telegram/price-change-telegram";
import { CoffeeShop } from "../../coffee-shop-schema";
import { kavappPriceChangeTelegramLabels } from "../constants/kavapp-price-change-telegram";

interface ChangedPrice {
    previous: KavappPriceItem;
    current: KavappPriceItem;
}

@Injectable()
export class KavappPriceChangeService {
    constructor(
        private readonly telegramService: TelegramService,
        @InjectModel(CoffeeShop.name) private readonly coffeeShopModel: Model<CoffeeShop>,
    ) {}

    async notifyIfChanged(
        coffeeShopId: string,
        previousPrices: KavappPriceResponse | null | undefined,
        currentPrices: KavappPriceResponse,
    ): Promise<number> {
        if (!previousPrices) return 0;

        const changedPrices = this.findChangedPrices(previousPrices, currentPrices);

        if (!changedPrices.length) return 0;

        const message = this.formatChangeMessage(changedPrices);

        if (!message) return 0;

        const shop = await this.coffeeShopModel.findById(coffeeShopId).exec();

        if (shop?.telegramChatId) {
            await this.telegramService.sendMessage(shop.telegramChatId, message, null);
        }

        return changedPrices.length;
    }

    private findChangedPrices(previous: KavappPriceResponse, current: KavappPriceResponse): ChangedPrice[] {
        const changedPrices: ChangedPrice[] = [];

        for (const category of kavappInventoryItemTypes) {
            const previousItems = new Map((previous?.[category] ?? []).map((item) => [item.itemid, item]));

            for (const currentItem of current[category] ?? []) {
                const previousItem = previousItems.get(currentItem.itemid);

                if (previousItem && previousItem.packPrice !== currentItem.packPrice) {
                    changedPrices.push({ previous: previousItem, current: currentItem });
                }
            }
        }

        return changedPrices;
    }

    private formatChangeMessage(changes: ChangedPrice[]) {
        const items = changes.map(({ previous, current }) => ({
            name: this.formatItemName(current),
            previousPrice: previous.packPrice,
            currentPrice: current.packPrice,
        }));

        return buildPriceChangeTelegramMessage({
            title: kavappPriceChangeTelegramLabels.title,
            items,
        });
    }

    private formatItemName(item: KavappPriceItem) {
        return item.pack ? `${item.name} (${item.pack} ${item.unitsName || "од."})` : item.name;
    }
}
