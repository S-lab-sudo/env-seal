import { e, InferEnvSealConfig, SchemaBuilder } from './schema.js';
import { validateInternal } from './validator.js';
import { getEnvironment } from './provider.js';
import { generateMarkdown } from './docs.js';

export interface EnvSealOptions {
    /**
     * Optional override for environment variables.
     * Useful for testing.
     */
    env?: Record<string, string | undefined>;

    /**
     * Path to a .env file to load.
     * Defaults to '.env' if `loadDotEnv` is true.
     */
    dotEnvPath?: string;

    /**
     * Whether to automatically look for and load a .env file.
     * @default false
     */
    loadDotEnv?: boolean;
}

/**
 * Defines and validates the application configuration.
 * Synchronous execution.
 * 
 * @param schemaMap An object where keys are environment variable names and values are EnvSeal schema definitions.
 * @param options Optional configuration.
 * @returns The strictly typed, validated configuration object.
 */
export function define<S extends Record<string, SchemaBuilder<any>>>(
    schemaMap: S,
    options?: EnvSealOptions
): InferEnvSealConfig<S> {
    // 1. Unwrap
    const rawSchema: any = {};
    for (const key in schemaMap) {
        rawSchema[key] = schemaMap[key].toSchemaItem();
    }

    // 2. Resolve Environment (Sync)
    let env: Record<string, string | undefined>;
    let sourceMap: Record<string, 'System' | '.env'> = {};

    if (options?.env) {
        env = options.env;
        for (const k in env) sourceMap[k] = 'System';
    } else {
        const dotEnvPath = options?.loadDotEnv ? (options.dotEnvPath || '.env') : undefined;
        const result = getEnvironment(dotEnvPath);
        env = result.env;
        sourceMap = result.sourceMap;
    }

    // 3. Validation
    return validateInternal<InferEnvSealConfig<S>>(rawSchema, { env, sourceMap });
}

export { e, generateMarkdown };
