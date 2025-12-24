import { parseDotEnv } from './dotenv.js';
import { createRequire } from 'node:module'; // Safe to import in Node (both CJS/ESM if using 'node:' prefix usually, but tsup handles it)
// Actually, to be ultra-safe for "Zero Dep" and Bundlers that dislike 'node:module', we should use a try-catch for the import or use the global require check first.

// Sensitive keys that .env should NEVER be allowed to override if missing in System
const PROTECTED_KEYS = new Set([
    'PATH',
    'NODE_ENV',
    'NODE_OPTIONS',
    'LD_LIBRARY_PATH'
]);

export interface EnvResult {
    env: Record<string, string | undefined>;
    sourceMap: Record<string, 'System' | '.env'>;
}

/**
 * Synchronous environment loader.
 * Safe for Node, Deno, and Bundlers.
 */
export function getEnvironment(dotEnvPath?: string): EnvResult {
    const _global = globalThis as any;

    const env: Record<string, string | undefined> = {};
    const sourceMap: Record<string, 'System' | '.env'> = {};

    // 1. Gather System/Process Environment
    let systemEnv: Record<string, string | undefined> = {};
    if (_global.process?.env) {
        systemEnv = { ..._global.process.env };
    } else if (_global.Deno?.env) {
        try {
            systemEnv = _global.Deno.env.toObject();
        } catch { /* Permission Denied */ }
    }

    // Populate System Env
    for (const key in systemEnv) {
        env[key] = systemEnv[key];
        sourceMap[key] = 'System';
    }

    // 2. Load .env file (if requested)
    if (dotEnvPath) {
        let fileContent: string | null = null;

        // Deno (Sync)
        if (_global.Deno?.readTextFileSync) {
            try {
                fileContent = _global.Deno.readTextFileSync(dotEnvPath);
            } catch (e) { /* Missing or Denied */ }
        }
        // Node / Bun (Sync)
        else if (typeof process !== 'undefined') {
            try {
                let fs;
                let pathLib;

                // A. CommonJS / Bun: global 'require' is available
                if (typeof require !== 'undefined') {
                    // @ts-ignore
                    fs = require('node:fs');
                    // @ts-ignore
                    pathLib = require('node:path');
                }
                // B. Node ESM: global 'require' is missing, but 'import.meta' exists.
                // We must construct a require using module.createRequire
                else if (typeof import.meta !== 'undefined' && import.meta.url) {
                    // This usage assumes we are in a Node environment that supports node:module
                    const req = createRequire(import.meta.url);
                    fs = req('node:fs');
                    pathLib = req('node:path');
                }

                if (fs && pathLib) {
                    const resolvedPath = pathLib.resolve(process.cwd(), dotEnvPath);
                    if (fs.existsSync(resolvedPath)) {
                        fileContent = fs.readFileSync(resolvedPath, 'utf-8');
                    }
                }
            } catch (e) {
                // Graceful fallback: functionality unavailable in this runtime
            }
        }

        if (fileContent) {
            const dotEnvVars = parseDotEnv(fileContent);

            for (const key in dotEnvVars) {
                // Security: Precedence Check
                if (env[key] !== undefined) {
                    continue;
                }

                // Security: Protected Keys
                if (PROTECTED_KEYS.has(key)) {
                    console.warn(`[Env-Seal] Warning: Ignoring attempt to override protected variable '${key}' from .env file.`);
                    continue;
                }

                // Apply
                env[key] = dotEnvVars[key];
                sourceMap[key] = '.env';
            }
        }
    }

    return { env, sourceMap };
}
