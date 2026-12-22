import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";

/**
 * Global rate limiting. Limits are expressed per route group via
 * `@Throttle({ default: { limit, ttl } })`; the default here applies to every
 * other endpoint so a leaked token cannot be used to hammer the API.
 */
@Module({
    imports: [
        ThrottlerModule.forRoot([
            {
                name: "default",
                ttl: 60_000,
                limit: 120,
            },
        ]),
    ],
    providers: [
        {
            provide: APP_GUARD,
            useClass: ThrottlerGuard,
        },
    ],
})
export class ThrottlerConfigModule {}
