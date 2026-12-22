import { Controller, Post, Body } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { PublicRoute } from "../../common/auth/decorators/public-route.decorator";
import { PasswordResetService } from "./password-reset.service";
import { RequestResetDto, ResetPasswordDto } from "./dto/password-reset-dto";

@PublicRoute()
@Controller("password-reset")
export class PasswordResetController {
    constructor(private readonly passwordResetService: PasswordResetService) {}

    @Post("request")
    @Throttle({ default: { limit: 5, ttl: 60_000 } })
    async requestReset(@Body() dto: RequestResetDto) {
        return this.passwordResetService.requestResetPassword(dto.email);
    }

    @Post("confirm")
    @Throttle({ default: { limit: 10, ttl: 60_000 } })
    async confirmReset(@Body() dto: ResetPasswordDto) {
        return this.passwordResetService.confirmResetPassword(dto.token, dto.newPassword);
    }
}
