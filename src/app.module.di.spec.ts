import { Test } from "@nestjs/testing";
import { getConnectionToken } from "@nestjs/mongoose";
import { AppModule } from "./app.module";

describe("AppModule dependency graph", () => {
    it("resolves every provider in every module", async () => {
        const model = {
            find: jest.fn(),
            findOne: jest.fn(),
            create: jest.fn(),
            updateOne: jest.fn(),
            deleteOne: jest.fn(),
            aggregate: jest.fn(),
        };

        const connection = {
            model: jest.fn(() => model),
            models: new Proxy({}, { get: () => model }),
            close: jest.fn(),
            on: jest.fn(),
            once: jest.fn(),
        };

        const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
            .overrideProvider(getConnectionToken())
            .useValue(connection)
            .compile();

        await moduleRef.close();
    });
});
