import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { startOfDay } from "date-fns";
import type { Model, Types } from "mongoose";
import type { CreateEmployeeDto } from "./dto/create-employee-dto";
import type { UpdateEmployeeDto } from "./dto/update-employee-dto";
import { Employee, type EmployeeDocument } from "./employee-schema";
import { errorMessages } from "../../../common/constants/error-messages";
import { parseOptionalDateInput } from "../coffee-shop-stats";

export function resolveEmployeeIsActive(employmentEndDate?: Date, referenceDate: Date = new Date()): boolean {
    if (!employmentEndDate) {
        return true;
    }

    const parsedEnd = new Date(employmentEndDate);

    if (Number.isNaN(parsedEnd.getTime())) {
        return true;
    }

    return startOfDay(parsedEnd) > startOfDay(referenceDate);
}

@Injectable()
export class EmployeeService {
    constructor(@InjectModel(Employee.name) private readonly employeeModel: Model<EmployeeDocument>) {}

    async findEmployee(coffeeShopId: string) {
        const employees = await this.employeeModel.find({ coffeeShopId }).lean<Employee[]>().exec();

        await this.syncEmployeesActiveStatus(employees);

        return employees;
    }

    async findByIdEmployee(id: string, coffeeShopId: string) {
        const employee = await this.employeeModel.findOne({ _id: id, coffeeShopId }).lean<Employee>().exec();

        if (!employee) throw new NotFoundException(errorMessages.notFound.replace("{0}", Employee.name));

        await this.syncEmployeesActiveStatus([employee]);

        return employee;
    }

    createEmployee(dto: CreateEmployeeDto, coffeeShopId: string) {
        const { employmentEndDate, isActive: _ignoredIsActive, ...restDto } = dto;
        const parsedEndDate = parseOptionalDateInput(employmentEndDate);
        const resolvedEndDate = parsedEndDate instanceof Date ? parsedEndDate : undefined;

        const employee = new this.employeeModel({
            ...restDto,
            coffeeShopId,
            ...(resolvedEndDate ? { employmentEndDate: resolvedEndDate } : {}),
            isActive: resolveEmployeeIsActive(resolvedEndDate),
        });

        return employee.save();
    }

    async updateEmployee(id: string, dto: UpdateEmployeeDto, coffeeShopId: string) {
        const existing = await this.employeeModel.findOne({ _id: id, coffeeShopId }).exec();

        if (!existing) throw new NotFoundException(errorMessages.notFound.replace("{0}", Employee.name));

        const updateQuery = this.buildEmployeeUpdateQuery(dto, existing.employmentEndDate);
        const updated = await this.employeeModel
            .findOneAndUpdate({ _id: id, coffeeShopId }, updateQuery, { new: true })
            .exec();

        if (!updated) throw new NotFoundException(errorMessages.notFound.replace("{0}", Employee.name));

        return updated;
    }

    async deleteEmployee(id: string, coffeeShopId: string) {
        const deleted = await this.employeeModel.findOneAndDelete({ _id: id, coffeeShopId });

        if (!deleted) throw new NotFoundException(errorMessages.notFound.replace("{0}", Employee.name));
    }

    async deleteAllEmployee(coffeeShopId: string) {
        const result = await this.employeeModel.deleteMany({ coffeeShopId });

        return { deletedCount: result.deletedCount };
    }

    private buildEmployeeUpdateQuery(dto: UpdateEmployeeDto, currentEmploymentEndDate?: Date) {
        const { employmentEndDate, isActive: _ignoredIsActive, ...restDto } = dto;
        const parsedEndDate = parseOptionalDateInput(employmentEndDate);

        const setFields: Record<string, unknown> = {
            ...restDto,
        };
        const unsetFields: Record<string, ""> = {};

        let effectiveEndDate: Date | undefined = currentEmploymentEndDate;

        if (parsedEndDate === null) {
            unsetFields.employmentEndDate = "";
            effectiveEndDate = undefined;
        } else if (parsedEndDate instanceof Date) {
            setFields.employmentEndDate = parsedEndDate;
            effectiveEndDate = parsedEndDate;
        }

        setFields.isActive = resolveEmployeeIsActive(effectiveEndDate);

        const updateQuery: { $set: Record<string, unknown>; $unset?: Record<string, ""> } = {
            $set: setFields,
        };

        if (Object.keys(unsetFields).length > 0) {
            updateQuery.$unset = unsetFields;
        }

        return updateQuery;
    }

    private async syncEmployeesActiveStatus(employees: Employee[]) {
        const referenceDate = new Date();
        const idsToActivate: Types.ObjectId[] = [];
        const idsToDeactivate: Types.ObjectId[] = [];

        for (const employee of employees) {
            const resolvedIsActive = resolveEmployeeIsActive(employee.employmentEndDate, referenceDate);

            if (employee.isActive !== resolvedIsActive) {
                employee.isActive = resolvedIsActive;
                if (resolvedIsActive) {
                    idsToActivate.push(employee._id);
                } else {
                    idsToDeactivate.push(employee._id);
                }
            }
        }

        const batches: Array<[boolean, Types.ObjectId[]]> = [
            [true, idsToActivate],
            [false, idsToDeactivate],
        ];

        const updates = batches
            .filter(([, ids]) => ids.length > 0)
            .map(([isActive, ids]) =>
                this.employeeModel.updateMany({ _id: { $in: ids } }, { $set: { isActive } }).exec(),
            );

        if (updates.length > 0) {
            await Promise.all(updates);
        }
    }
}
