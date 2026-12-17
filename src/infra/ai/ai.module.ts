import { Global, Module } from "@nestjs/common";
import { AiService } from "./ai.service";
import { GroqClient } from "./groq.client";

@Global()
@Module({
    providers: [AiService, GroqClient],
    exports: [AiService, GroqClient],
})
export class AiModule {}
