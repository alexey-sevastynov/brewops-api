import { HttpService } from "@nestjs/axios";
import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { firstValueFrom } from "rxjs";
import { getRequiredEnv } from "../../../common/utils/infra/env-functions";
import { envKeys } from "../../../common/enums/infra/env-key";
import { KavappPrimeCostMapper } from "../mappers/kavapp-prime-cost.mapper";
import { kavappErrorMessages } from "../constants/kavapp-error-messages";
import { kavappEndpoints } from "../constants/kavapp-endpoints";
import { kavappDefaultValues } from "../constants/kavapp-default-values";
import { getPrimeCostProblems } from "../guards/kavapp-response.guards";
import { KavappLogService } from "../services/kavapp-log.service";
import { KavappAuthClient } from "./kavapp-auth.client";
import type {
    KavappPrimeCostRawResponse,
    KavappPrimeCostResponse,
} from "../types/prime-cost/kavapp-prime-cost-item";

@Injectable()
export class KavappPrimeCostClient {
    constructor(
        private readonly httpService: HttpService,
        private readonly authClient: KavappAuthClient,
        private readonly logService: KavappLogService,
    ) {}

    async getPrimeCostOnSalePoint(
        coffeeShopId: string,
        email?: string,
        password?: string,
        pointId?: string,
    ): Promise<KavappPrimeCostResponse> {
        const activePointId = pointId || getRequiredEnv(envKeys.kavappPointId) || kavappDefaultValues.pointId;
        const endpoint = kavappEndpoints.primeCostOnSalePoint(activePointId);

        try {
            return await this.authClient.executeWithAuth(coffeeShopId, email, password, async (token) => {
                const kavappOldApiUrl = getRequiredEnv(envKeys.kavappOldApiUrl);

                const response = await firstValueFrom(
                    this.httpService.get<KavappPrimeCostRawResponse>(`${kavappOldApiUrl}${endpoint}`, {
                        params: { token },
                    }),
                );
                const contractProblems = getPrimeCostProblems(response.data);

                if (contractProblems.length) {
                    this.logService.logContractChanged(endpoint, contractProblems);
                    throw new HttpException(kavappErrorMessages.unexpectedResponse, HttpStatus.BAD_GATEWAY);
                }

                return KavappPrimeCostMapper.map(response.data);
            });
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            this.logService.logRequestFailed(endpoint, error);

            throw new HttpException(kavappErrorMessages.primeCostFetchFailed, HttpStatus.BAD_GATEWAY, {
                cause: error,
            });
        }
    }
}
