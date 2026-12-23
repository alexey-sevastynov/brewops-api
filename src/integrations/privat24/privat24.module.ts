import { HttpModule } from "@nestjs/axios";
import { Module } from "@nestjs/common";
import { privat24Defaults } from "./constants/privat24-defaults";
import { Privat24HttpClient } from "./clients/privat24-http.client";
import { Privat24StatementsClient } from "./clients/privat24-statements.client";
import { Privat24Client } from "./clients/privat24.client";
import { Privat24LogService } from "./services/privat24-log.service";

@Module({
    imports: [HttpModule.register({ timeout: privat24Defaults.timeoutMs })],
    providers: [Privat24LogService, Privat24HttpClient, Privat24StatementsClient, Privat24Client],
    exports: [Privat24Client],
})
export class Privat24Module {}
