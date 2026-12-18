import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { KavappModule } from "../../../integrations/kavapp/kavapp.module";
import { TelegramModule } from "../../../infra/telegram/telegram.module";
import { CoffeeShop, CoffeeShopEntitySchema } from "../coffee-shop-schema";
import { KavappPrimeCostSnapshot, KavappPrimeCostSnapshotSchema } from "./kavapp-prime-cost-schema";
import { KavappPrimeCostController } from "./controllers/kavapp-prime-cost.controller";
import { KavappPrimeCostNotificationService } from "./services/kavapp-prime-cost-notification.service";
import { KavappPrimeCostService } from "./services/kavapp-prime-cost.service";
import { KavappPrimeCostSyncService } from "./services/kavapp-prime-cost-sync.service";
import { KavappPrimeCostViewService } from "./services/kavapp-prime-cost-view.service";

@Module({
    imports: [
        MongooseModule.forFeature([
            { name: KavappPrimeCostSnapshot.name, schema: KavappPrimeCostSnapshotSchema },
            { name: CoffeeShop.name, schema: CoffeeShopEntitySchema },
        ]),
        KavappModule,
        TelegramModule,
    ],
    controllers: [KavappPrimeCostController],
    providers: [
        KavappPrimeCostService,
        KavappPrimeCostSyncService,
        KavappPrimeCostViewService,
        KavappPrimeCostNotificationService,
    ],
    exports: [KavappPrimeCostSyncService, KavappPrimeCostViewService],
})
export class KavappPrimeCostModule {}
