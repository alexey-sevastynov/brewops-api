import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { MailVerificationService } from "./mail-verification.service";
import { MailVerificationController } from "./mail-verification.controller";
import { MailVerification, MailVerificationSchema } from "./mail-verification-schema";
import { UserModule } from "../../resources/user/user.module";
import { WorkspaceMemberModule } from "../workspace-member/workspace-member.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { CoffeeShopAccessModule } from "../coffee-shop-access/coffee-shop-access.module";

@Module({
    imports: [
        MongooseModule.forFeature([{ name: MailVerification.name, schema: MailVerificationSchema }]),
        UserModule,
        WorkspaceMemberModule,
        WorkspaceModule,
        CoffeeShopAccessModule,
    ],
    providers: [MailVerificationService],
    controllers: [MailVerificationController],
    exports: [MailVerificationService],
})
export class MailVerificationModule {}
