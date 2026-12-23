import { IsIn, IsOptional, IsString, Matches } from "class-validator";

export const privat24DirectionFilters = ["all", "incoming", "outgoing"] as const;
export type Privat24DirectionFilter = (typeof privat24DirectionFilters)[number];

export class GetPrivat24StatementDto {
    @IsOptional()
    @IsString()
    @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "startDate must be in YYYY-MM-DD format" })
    startDate?: string;

    @IsOptional()
    @IsString()
    @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "endDate must be in YYYY-MM-DD format" })
    endDate?: string;

    @IsOptional()
    @IsIn(privat24DirectionFilters)
    direction?: Privat24DirectionFilter;

    @IsOptional()
    @IsString()
    @Matches(/^$|^(?:\s*UA(?:\s*\d){27}\s*)$/i, {
        message: "iban must be a valid Ukrainian IBAN (UA + 27 digits)",
    })
    iban?: string;
}
