import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { TelegramService } from "../../../../infra/telegram/telegram.service";
import {
    KavappPriceItem,
    KavappPriceResponse,
} from "../../../../integrations/kavapp/types/inventory/kavapp-price-item";
import {
    kavappInventoryItemTypes,
    kavappInventoryLabels,
} from "../../../../integrations/kavapp/constants/kavapp-inventory";
import { CoffeeShop } from "../../coffee-shop-schema";

type PriceCategory = (typeof kavappInventoryItemTypes)[number];

interface ChangedPrice {
    category: PriceCategory;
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

        const shop = await this.coffeeShopModel.findById(coffeeShopId).exec();

        if (shop?.telegramChatId) {
            await this.telegramService.sendMessage(
                shop.telegramChatId,
                this.formatChangeMessage(changedPrices),
            );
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
                    changedPrices.push({ category, previous: previousItem, current: currentItem });
                }
            }
        }

        return changedPrices;
    }

    private formatChangeMessage(changes: ChangedPrice[]) {
        const lines = changes.map(({ category, previous, current }) => {
            const difference = current.packPrice - previous.packPrice;
            const direction = difference > 0 ? "⬆️ Ціна зросла" : "⬇️ Ціна знизилася";
            const packDescription = current.pack ? ` (${current.pack} ${current.unitsName || "од."})` : "";

            return `${direction}: ${current.name}${packDescription}\n${previous.packPrice.toFixed(2)} → ${current.packPrice.toFixed(2)} грн за упаковку (${difference > 0 ? "+" : ""}${difference.toFixed(2)} грн) · ${kavappInventoryLabels[category]}`;
        });

        return `📊 Зміни собівартості на торговій точці\n\n${lines.join("\n\n")}`;
    }
}
