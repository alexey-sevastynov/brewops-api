import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Privat24Module } from "../../../integrations/privat24/privat24.module";
import { CoffeeShop, CoffeeShopEntitySchema } from "../coffee-shop-schema";
import { CoffeeShopModule } from "../coffee-shop.module";
import { Privat24Controller } from "./controllers/privat24.controller";
import { Privat24IntegrationService } from "./services/privat24-integration.service";

@Module({
    imports: [
        MongooseModule.forFeature([{ name: CoffeeShop.name, schema: CoffeeShopEntitySchema }]),
        Privat24Module,
        CoffeeShopModule,
    ],
    controllers: [Privat24Controller],
    providers: [Privat24IntegrationService],
    exports: [Privat24IntegrationService],
})
export class Privat24ResourceModule {}
