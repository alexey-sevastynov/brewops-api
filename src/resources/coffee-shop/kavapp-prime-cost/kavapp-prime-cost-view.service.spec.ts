import type { Model } from "mongoose";
import {
    createPrimeCostItem,
    createPrimeCostSnapshot,
} from "../../../../test/factories/kavapp-prime-cost.factory";
import type { KavappPrimeCostSnapshotDocument } from "./kavapp-prime-cost-schema";
import type { KavappPrimeCostDeltaItem } from "./types/kavapp-prime-cost-item";
import { KavappPrimeCostViewService } from "./services/kavapp-prime-cost-view.service";

describe("KavappPrimeCostViewService", () => {
    it("returns empty view when there is no snapshot", () => {
        const viewService = createViewService();

        const view = viewService.buildView(null);

        expect(view).toEqual({
            drinks: [],
            produces: [],
            product: [],
            kitchen: [],
            syncedAt: null,
            previousSyncedAt: null,
        });
    });

    it("normalizes missing deltas to null for legacy snapshots", () => {
        const legacyItem = createPrimeCostItem() as unknown as KavappPrimeCostDeltaItem;
        const snapshot = createPrimeCostSnapshot({ drinks: [legacyItem] });
        const viewService = createViewService();

        const view = viewService.buildView(snapshot);

        expect(view.drinks[0]).toMatchObject({
            costDelta: null,
            costDeltaPercent: null,
            marginDelta: null,
        });
    });

    it("returns iso dates from snapshot", () => {
        const snapshot = createPrimeCostSnapshot();
        const viewService = createViewService();

        const view = viewService.buildView(snapshot);

        expect(view.syncedAt).toBe(snapshot.syncDate.toISOString());
        expect(view.previousSyncedAt).toBe(snapshot.previousSyncDate?.toISOString());
    });
});

function createViewService() {
    const snapshotModel = {} as unknown as Model<KavappPrimeCostSnapshotDocument>;

    return new KavappPrimeCostViewService(snapshotModel);
}
