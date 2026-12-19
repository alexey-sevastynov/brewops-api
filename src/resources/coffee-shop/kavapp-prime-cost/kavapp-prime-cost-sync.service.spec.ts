import { Logger } from "@nestjs/common";
import type { Model } from "mongoose";
import {
    createPrimeCostDeltaItem,
    createPrimeCostItem,
    createPrimeCostResponse,
    createPrimeCostSnapshot,
} from "../../../../test/factories/kavapp-prime-cost.factory";
import type { KavappPrimeCostSnapshot, KavappPrimeCostSnapshotDocument } from "./kavapp-prime-cost-schema";
import type { KavappPrimeCostNotificationService } from "./services/kavapp-prime-cost-notification.service";
import type { KavappPrimeCostService } from "./services/kavapp-prime-cost.service";
import { KavappPrimeCostSyncService } from "./services/kavapp-prime-cost-sync.service";

describe("KavappPrimeCostSyncService", () => {
    let logErrorSpy: jest.SpyInstance;

    beforeEach(() => {
        logErrorSpy = jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    });

    afterEach(() => {
        logErrorSpy.mockRestore();
    });

    it("creates snapshot with previous sync date and calculated deltas and notifies", async () => {
        const previousSnapshot = createPrimeCostSnapshot({
            drinks: [
                createPrimeCostDeltaItem({
                    id: "drink-1",
                    cost: 5.57,
                    profitPercent: 88.86,
                }),
            ],
        });
        const savedSnapshot = createPrimeCostSnapshot();
        const { snapshotModel, createdSnapshots } = createPrimeCostSnapshotModel(
            previousSnapshot,
            savedSnapshot,
        );
        const getPrimeCost = jest.fn().mockResolvedValue(
            createPrimeCostResponse({
                drinks: [createPrimeCostItem({ id: "drink-1", cost: 5.59, profitPercent: 88.82 })],
            }),
        );
        const notifyIfChanged = jest.fn().mockResolvedValue(true);
        const syncService = createSyncService(snapshotModel, getPrimeCost, notifyIfChanged);

        const result = await syncService.syncPrimeCost("coffee-shop-1");

        expect(createdSnapshots[0]).toMatchObject({
            coffeeShopId: "coffee-shop-1",
            previousSyncDate: previousSnapshot.syncDate,
            drinks: [
                expect.objectContaining({
                    costDelta: 0.02,
                    costDeltaPercent: 0.36,
                    marginDelta: -0.04,
                }),
            ],
        });
        expect(notifyIfChanged).toHaveBeenCalledWith("coffee-shop-1", savedSnapshot);
        expect(result).toBe(savedSnapshot);
    });

    it("creates snapshot with null previous sync date when there is no previous snapshot", async () => {
        const savedSnapshot = createPrimeCostSnapshot();
        const { snapshotModel, createdSnapshots } = createPrimeCostSnapshotModel(null, savedSnapshot);
        const getPrimeCost = jest
            .fn()
            .mockResolvedValue(createPrimeCostResponse({ drinks: [createPrimeCostItem({ id: "drink-1" })] }));
        const notifyIfChanged = jest.fn().mockResolvedValue(false);
        const syncService = createSyncService(snapshotModel, getPrimeCost, notifyIfChanged);

        await syncService.syncPrimeCost("coffee-shop-1");

        expect(createdSnapshots[0]).toMatchObject({
            previousSyncDate: null,
            drinks: [
                expect.objectContaining({
                    costDelta: null,
                    costDeltaPercent: null,
                    marginDelta: null,
                }),
            ],
        });
    });

    it("returns saved snapshot when notification fails", async () => {
        const savedSnapshot = createPrimeCostSnapshot();
        const { snapshotModel } = createPrimeCostSnapshotModel(null, savedSnapshot);
        const getPrimeCost = jest.fn().mockResolvedValue(createPrimeCostResponse());
        const notifyIfChanged = jest.fn().mockRejectedValue(new Error("Telegram is unavailable"));
        const syncService = createSyncService(snapshotModel, getPrimeCost, notifyIfChanged);

        const result = await syncService.syncPrimeCost("coffee-shop-1");

        expect(result).toBe(savedSnapshot);
        expect(notifyIfChanged).toHaveBeenCalledWith("coffee-shop-1", savedSnapshot);
        expect(logErrorSpy).toHaveBeenCalledWith(
            "Failed to send prime cost Telegram notification",
            expect.any(Error),
        );
    });
});

function createSyncService(
    snapshotModel: Model<KavappPrimeCostSnapshotDocument>,
    getPrimeCost: jest.Mock,
    notifyIfChanged: jest.Mock,
) {
    const primeCostService = { getPrimeCost } as unknown as KavappPrimeCostService;
    const notificationService = { notifyIfChanged } as unknown as KavappPrimeCostNotificationService;

    return new KavappPrimeCostSyncService(snapshotModel, primeCostService, notificationService);
}

function createPrimeCostSnapshotModel(
    previousSnapshot: KavappPrimeCostSnapshot | null,
    savedSnapshot: KavappPrimeCostSnapshot,
) {
    const createdSnapshots: Partial<KavappPrimeCostSnapshot>[] = [];
    const findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(previousSnapshot),
        }),
    });

    class SnapshotModelMock {
        static findOne = findOne;

        save = jest.fn().mockResolvedValue(savedSnapshot);

        constructor(snapshotData: Partial<KavappPrimeCostSnapshot>) {
            createdSnapshots.push(snapshotData);
        }
    }

    return {
        snapshotModel: SnapshotModelMock as unknown as Model<KavappPrimeCostSnapshotDocument>,
        createdSnapshots,
    };
}
