import dotenv from "dotenv";

export function getDotenvConfig() {
    const result = dotenv.config({ quiet: true });

    return result;
}
