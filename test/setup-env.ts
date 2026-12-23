const testEnvDefaults: Record<string, string> = {
    NODE_ENV: "test",
    MONGO_USER: "test-user",
    MONGO_PASSWORD: "test-password",
    MONGO_CLUSTER: "test-cluster.mongodb.net",
    MONGO_DB: "test-db",
    JWT_SECRET: "test-jwt-secret",
    JWT_EXPIRATION: "1h",
    OPENROUTER_API_KEY: "test-openrouter-key",
    TELEGRAM_BOT_TOKEN: "test-telegram-token",
    ENCRYPTION_SECRET: "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff",
};

for (const [key, value] of Object.entries(testEnvDefaults)) {
    process.env[key] ??= value;
}
