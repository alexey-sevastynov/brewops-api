import type { Model } from "mongoose";
import { decrypt, encrypt, isEncrypted } from "../../common/utils/crypto";
import type { WorkspaceService } from "../workspace/workspace.service";
import type { WorkspaceMemberService } from "../workspace-member/workspace-member.service";
import type { CoffeeShopAccessService } from "../coffee-shop-access/coffee-shop-access.service";
import { CoffeeShopService } from "./coffee-shop.service";
import type { CoffeeShop } from "./coffee-shop-schema";

const encryptionKeyHex = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";
const workspaceId = "workspace-1";
const shopId = "coffee-shop-1";

describe("CoffeeShopService", () => {
    beforeEach(() => {
        process.env.ENCRYPTION_SECRET = encryptionKeyHex;
    });

    it("does not include the encrypted Kavapp password in the list for user", async () => {
        const find = createFindChain([createShopDocument({ kavappPassword: encrypt("secret") })]);
        const service = createService({ find });

        const shops = await service.findAllForUser("user-1");

        expect(find).toHaveBeenCalledWith(expect.anything());
        expect(shops).toHaveLength(1);
        expect(shops[0]).not.toHaveProperty("kavappPassword");
        expect(shops[0].kavappEmail).toBe("kavapp@example.com");
    });

    it("requests the list projection without any encrypted integration secrets", async () => {
        const find = createFindChain([]);
        const service = createService({ find });

        await service.findAllForUser("user-1");

        const select = (find.mock.results[0].value as { select: jest.Mock }).select;
        expect(select).toHaveBeenCalledWith({
            kavappPassword: 0,
            privat24ClientId: 0,
            privat24Token: 0,
        });
    });

    it("does not return encrypted integration secrets from findById", async () => {
        const select = jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(createShopDocument()) });
        const service = createService({ findByIdSelect: select });

        const shop = await service.findById(shopId);

        expect(select).toHaveBeenCalledWith({
            kavappPassword: 0,
            privat24ClientId: 0,
            privat24Token: 0,
        });
        expect(shop).not.toHaveProperty("kavappPassword");
        expect(shop).not.toHaveProperty("privat24ClientId");
        expect(shop).not.toHaveProperty("privat24Token");
    });

    it("encrypts Privat24 clientId and token on free plan and strips them from response", async () => {
        const findOneAndUpdate = createFindOneAndUpdateMock(
            createShopDocument({
                privat24ClientId: encrypt("client-1"),
                privat24Token: encrypt("token-1"),
            }),
        );
        const find = createFindChain([createShopDocument()]);
        const service = createService({ find, findOneAndUpdate, planKey: "free" });

        const result = await service.updateCoffeeShop(shopId, workspaceId, {
            privat24ClientId: "  client-1  ",
            privat24Token: "  token-1  ",
            privat24Iban: "UA 21 305299 00000 26007233566001",
        });

        const update = getUpdateSet(findOneAndUpdate);
        expect(isEncrypted(update.$set.privat24ClientId as string)).toBe(true);
        expect(decrypt(update.$set.privat24ClientId as string)).toBe("client-1");
        expect(isEncrypted(update.$set.privat24Token as string)).toBe(true);
        expect(decrypt(update.$set.privat24Token as string)).toBe("token-1");
        expect(update.$set.privat24Iban).toBe("UA213052990000026007233566001");
        expect(result).not.toHaveProperty("privat24ClientId");
        expect(result).not.toHaveProperty("privat24Token");
        expect(result.hasPrivat24Integration).toBe(true);
    });

    it("reports hasPrivat24Integration=true without exposing secrets in list", async () => {
        const find = createFindChain([
            createShopDocument({
                privat24ClientId: encrypt("client-1"),
                privat24Token: encrypt("token-1"),
            }),
        ]);
        const service = createService({ find });

        const shops = await service.findAllForUser("user-1");

        expect(shops[0].hasPrivat24Integration).toBe(true);
        expect(shops[0]).not.toHaveProperty("privat24ClientId");
        expect(shops[0]).not.toHaveProperty("privat24Token");
    });

    it("keeps stored Privat24 secrets when update payload omits them", async () => {
        const findOneAndUpdate = createFindOneAndUpdateMock(createShopDocument());
        const find = createFindChain([]);
        const service = createService({ find, findOneAndUpdate });

        await service.updateCoffeeShop(shopId, workspaceId, { name: "Оновлена" });

        const update = getUpdateSet(findOneAndUpdate);
        expect(update.$set).not.toHaveProperty("privat24ClientId");
        expect(update.$set).not.toHaveProperty("privat24Token");
        expect(update.$set).not.toHaveProperty("kavappPassword");
    });

    it("keeps the stored password when update payload has no password", async () => {
        const findOneAndUpdate = createFindOneAndUpdateMock(
            createShopDocument({ kavappPassword: encrypt("old-secret") }),
        );
        const service = createService({ find: createFindChain([]), findOneAndUpdate });

        const result = await service.updateCoffeeShop(shopId, workspaceId, { name: "Нова назва" });

        const update = getUpdateSet(findOneAndUpdate);
        expect(update.$set.kavappPassword).toBeUndefined();
        expect(update.$set.name).toBe("Нова назва");
        expect(result).not.toHaveProperty("kavappPassword");
    });

    it("ignores an already encrypted value echoed back by a client", async () => {
        const storedCipher = encrypt("old-secret");
        const findOneAndUpdate = createFindOneAndUpdateMock(
            createShopDocument({ kavappPassword: storedCipher }),
        );
        const service = createService({ find: createFindChain([]), findOneAndUpdate });

        await service.updateCoffeeShop(shopId, workspaceId, { kavappPassword: storedCipher });

        const update = getUpdateSet(findOneAndUpdate);
        expect(update.$set.kavappPassword).toBeUndefined();
    });

    it("encrypts a new plain-text password once", async () => {
        const findOneAndUpdate = createFindOneAndUpdateMock(createShopDocument());
        const service = createService({ find: createFindChain([]), findOneAndUpdate });

        await service.updateCoffeeShop(shopId, workspaceId, { kavappPassword: "  new-secret  " });

        const update = getUpdateSet(findOneAndUpdate);
        const saved = update.$set.kavappPassword as string;

        expect(isEncrypted(saved)).toBe(true);
        expect(decrypt(saved)).toBe("new-secret");
    });

    it("does not encrypt empty password on update", async () => {
        const findOneAndUpdate = createFindOneAndUpdateMock(createShopDocument());
        const service = createService({ find: createFindChain([]), findOneAndUpdate });

        await service.updateCoffeeShop(shopId, workspaceId, { kavappPassword: "   " });

        const update = getUpdateSet(findOneAndUpdate);
        expect(update.$set.kavappPassword).toBeUndefined();
    });
});

function getUpdateSet(findOneAndUpdate: jest.Mock) {
    const call = findOneAndUpdate.mock.calls[0] as [unknown, { $set: Record<string, unknown> }];

    return call[1];
}

function createFindOneAndUpdateMock(result: unknown) {
    return jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(result),
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
    });
}

function createShopDocument(overrides: Partial<CoffeeShop> = {}) {
    const shop: Record<string, unknown> = {
        _id: shopId,
        workspaceId,
        name: "Кава",
        isActive: true,
        kavappEmail: "kavapp@example.com",
        kavappPointId: "123",
        ...overrides,
    };

    return Object.assign(shop, {
        toObject: () => ({ ...shop }),
    });
}

function createFindChain(shops: Array<Record<string, unknown>>) {
    const select = jest.fn().mockImplementation((projection?: Record<string, number> | string) => {
        const excluded =
            typeof projection === "object" && projection
                ? Object.keys(projection).filter((key) => projection[key] === 0)
                : [];

        return {
            lean: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue(
                    shops.map((shop) => {
                        const result = { ...shop };
                        for (const key of excluded) delete result[key];
                        return result;
                    }),
                ),
            }),
        };
    });
    const find = jest.fn().mockReturnValue({ select });

    return find;
}

function createService(options: {
    find?: jest.Mock;
    findByIdSelect?: jest.Mock;
    findOneAndUpdate?: jest.Mock;
    planKey?: string;
}) {
    const coffeeShopModel = {
        find: options.find ?? jest.fn(),
        findById: jest.fn().mockReturnValue({ select: options.findByIdSelect ?? jest.fn() }),
        findOneAndUpdate: options.findOneAndUpdate ?? jest.fn(),
    } as unknown as Model<CoffeeShop>;
    const workspaceService = {
        findById: jest.fn().mockResolvedValue({ _id: workspaceId, planKey: options.planKey ?? "pro" }),
        findByIds: jest.fn().mockResolvedValue([{ _id: workspaceId, name: "WS" }]),
    } as unknown as WorkspaceService;
    const workspaceMemberService = {
        findAllByUserId: jest
            .fn()
            .mockResolvedValue([{ _id: "member-1", workspaceId, role: "owner", userId: "user-1" }]),
        findOwnersByWorkspaceIds: jest.fn().mockResolvedValue([]),
    } as unknown as WorkspaceMemberService;
    const coffeeShopAccessService = {
        findAllByMemberIds: jest.fn().mockResolvedValue([]),
    } as unknown as CoffeeShopAccessService;

    const emptyAggregate = () => ({ exec: jest.fn().mockResolvedValue([]) });
    const emptyFind = () => ({
        select: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        }),
    });

    return new CoffeeShopService(
        coffeeShopModel,
        { aggregate: emptyAggregate } as never,
        { aggregate: emptyAggregate } as never,
        { find: emptyFind } as never,
        { find: emptyFind } as never,
        workspaceService,
        workspaceMemberService,
        coffeeShopAccessService,
    );
}
