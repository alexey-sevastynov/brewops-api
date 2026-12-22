import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { MongooseModule } from "@nestjs/mongoose";
import { ConfigService } from "@nestjs/config";
import { PasswordResetService } from "./password-reset.service";
import { PasswordResetController } from "./password-reset.controller";
import { User, UserSchema } from "../../resources/user/user-schema";
import {
    MailVerification,
    MailVerificationSchema,
} from "../../resources/mail-verification/mail-verification-schema";
import { MailVerificationModule } from "../../resources/mail-verification/mail-verification.module";
import { getRequiredEnv } from "../../common/utils/infra/env-functions";
import { envKeys } from "../../common/enums/infra/env-key";

@Module({
    imports: [
        MongooseModule.forFeature([
            { name: User.name, schema: UserSchema },
            { name: MailVerification.name, schema: MailVerificationSchema },
        ]),
        JwtModule.registerAsync({
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                secret: getRequiredEnv(envKeys.jwtSecret, configService),
                signOptions: { expiresIn: "15m" },
            }),
        }),
        MailVerificationModule,
    ],
    controllers: [PasswordResetController],
    providers: [PasswordResetService],
    exports: [PasswordResetService],
})
export class PasswordResetModule {}
