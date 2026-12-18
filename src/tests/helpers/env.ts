const TEST_ENV_DEFAULTS: Record<string, string> = {
    NODE_ENV: "development",
    PORT: "3000",
    MONGO_HOST: "localhost",
    MONGO_PORT: "27017",
    MONGO_INITDB_ROOT_USERNAME: "root",
    MONGO_INITDB_ROOT_PASSWORD: "password",
    MONGO_INITDB_DATABASE: "pass_safer",
    MONGO_AUTH_SOURCE: "admin",
    SALT: "1234567890123456",
    JWT_SECRET: "12345678901234567890123456789012",
    ENCRYPTION_KEY: "12345678901234567890123456789012",
    SESSION_SECRET: "12345678901234567890123456789012",
    CORS_ALLOWED_ORIGINS: "http://localhost:8080",
    CORS_ALLOW_NO_ORIGIN: "true",
};

export function setupTestEnv(): void {
    for (const [key, value] of Object.entries(TEST_ENV_DEFAULTS)) {
        process.env[key] ??= value;
    }
}
