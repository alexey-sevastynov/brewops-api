import { Body, Controller, Post, Res } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { type Response } from "express";
import { MailVerificationService } from "./mail-verification.service";
import { setCookie } from "../../common/utils/cookie/cookies";
import { cookieKeys } from "../../common/utils/cookie/cookie-key";
import { errorMessages } from "../../common/constants/error-messages";
import { PublicRoute } from "../../common/auth/decorators/public-route.decorator";
import { ConfirmTokenDto } from "./dto/confirm-token.dto";

@Controller("mail-verification")
export class MailVerificationController {
    constructor(private readonly mailService: MailVerificationService) {}

    @PublicRoute()
    @Post("confirm")
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    async confirm(@Body() dto: ConfirmTokenDto, @Res() response: Response) {
        const isValid = await this.mailService.confirmToken(dto.token);

        if (!isValid) {
            return response.status(400).json(errorMessages.invalidToken);
        }

        setCookie(response, cookieKeys.isVerified, "true");

        return response.json({ success: true });
    }
}
