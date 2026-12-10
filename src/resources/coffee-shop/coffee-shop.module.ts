import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { WorkspaceMemberModule } from "../workspace-member/workspace-member.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { CoffeeShopAccessModule } from "../coffee-shop-access/coffee-shop-access.module";
import { Employee, EmployeeSchema } from "./employee/employee-schema";
import { DailyReport, DailyReportSchema } from "./daily-report/daily-report-schema";
import { ExpenseReport, ExpenseReportSchema } from "./expense-report/expense-report-schema";
import { InventoryAudit, InventoryAuditSchema } from "./inventory-audit/inventory-audit-schema";
import { CoffeeShop, CoffeeShopEntitySchema } from "./coffee-shop-schema";
import { CoffeeShopService } from "./coffee-shop.service";
import { CoffeeShopController } from "./coffee-shop.controller";

@Module({
    imports: [
        MongooseModule.forFeature([
            { name: CoffeeShop.name, schema: CoffeeShopEntitySchema },
            { name: Employee.name, schema: EmployeeSchema },
            { name: DailyReport.name, schema: DailyReportSchema },
            { name: ExpenseReport.name, schema: ExpenseReportSchema },
            { name: InventoryAudit.name, schema: InventoryAuditSchema },
        ]),
        WorkspaceMemberModule,
        WorkspaceModule,
        CoffeeShopAccessModule,
    ],
    controllers: [CoffeeShopController],
    providers: [CoffeeShopService],
    exports: [CoffeeShopService, WorkspaceMemberModule],
})
export class CoffeeShopModule {}
