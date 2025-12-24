import { EnvSealSchemaItem } from './schema.js';
import { EnvSealValidationError } from './errors.js';

export interface ValidationContext {
    env: Record<string, string | undefined>;
    sourceMap: Record<string, 'System' | '.env'>;
}

export function validateInternal<T>(
    schema: Record<string, EnvSealSchemaItem<any>>,
    context: ValidationContext
): T {
    const { env: envInput, sourceMap } = context;
    const result: any = {};
    const issues: string[] = [];

    for (const key in schema) {
        const item = schema[key];
        let rawValue = envInput[key];

        // 0. Sanitize Input
        if (typeof rawValue === 'string') {
            rawValue = rawValue.trim();
        }

        // Source Trace
        const source = sourceMap[key] || 'Unknown';

        // 1. Handle Missing Values
        if (rawValue === undefined || rawValue === '') {
            if (item.defaultValue !== undefined) {
                assign(result, key, item.defaultValue, item.isSecret);
                continue;
            } else if (item.isOptional) {
                assign(result, key, undefined, item.isSecret);
                continue;
            } else {
                issues.push(`Missing required environment variable: ${key}`);
                continue;
            }
        }

        // 2. Parse & Validate Types
        try {
            let parsedValue: any = rawValue;

            // --- Type Coercion ---
            if (item.type === 'number') {
                const num = Number(rawValue);
                if (isNaN(num)) {
                    issues.push(`Variable ${key} (Source: ${source}) must be a number, got "${rawValue}"`);
                    continue;
                }
                parsedValue = num;
            } else if (item.type === 'boolean') {
                const lower = rawValue.toLowerCase();
                const validTrue = ['true', '1', 'yes', 'on'];
                const validFalse = ['false', '0', 'no', 'off'];

                if (validTrue.includes(lower)) {
                    parsedValue = true;
                } else if (validFalse.includes(lower)) {
                    parsedValue = false;
                } else {
                    issues.push(`Variable ${key} (Source: ${source}) must be a boolean (true/false, 1/0, yes/no, on/off), got "${rawValue}"`);
                    continue;
                }
            }

            // --- Granular Rule Validation ---
            if (item.rules && item.rules.length > 0) {
                for (const rule of item.rules) {
                    // Email
                    if (rule.type === 'email') {
                        if (typeof parsedValue !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsedValue)) {
                            issues.push(`Variable ${key} (Source: ${source}) is not a valid email.`);
                        }
                    }
                    // URL
                    else if (rule.type === 'url') {
                        try {
                            new URL(parsedValue);
                        } catch {
                            issues.push(`Variable ${key} (Source: ${source}) is not a valid URL.`);
                        }
                    }
                    // Min
                    else if (rule.type === 'min') {
                        const minVal = rule.value;
                        if (typeof parsedValue === 'number') {
                            if (parsedValue < minVal) issues.push(`Variable ${key} (Source: ${source}) must be >= ${minVal}.`);
                        } else if (typeof parsedValue === 'string') {
                            if (parsedValue.length < minVal) issues.push(`Variable ${key} (Source: ${source}) length must be >= ${minVal}.`);
                        }
                    }
                    // Max
                    else if (rule.type === 'max') {
                        const maxVal = rule.value;
                        if (typeof parsedValue === 'number') {
                            if (parsedValue > maxVal) issues.push(`Variable ${key} (Source: ${source}) must be <= ${maxVal}.`);
                        } else if (typeof parsedValue === 'string') {
                            if (parsedValue.length > maxVal) issues.push(`Variable ${key} (Source: ${source}) length must be <= ${maxVal}.`);
                        }
                    }
                    // Regex
                    else if (rule.type === 'regex') {
                        const pattern = rule.value as RegExp;
                        if (typeof parsedValue !== 'string' || !pattern.test(parsedValue)) {
                            issues.push(`Variable ${key} (Source: ${source}) failed to match pattern.`);
                        }
                    }
                }
            }

            assign(result, key, parsedValue, item.isSecret);
        } catch (err) {
            issues.push(`Failed to parse ${key} (Source: ${source}): ${err}`);
        }
    }

    if (issues.length > 0) {
        throw new EnvSealValidationError(issues);
    }

    return result as T;
}

function assign(obj: any, key: string, value: any, isSecret: boolean) {
    if (isSecret) {
        Object.defineProperty(obj, key, {
            value,
            enumerable: false,
            writable: false,
            configurable: false
        });

        if (!obj.__envseal_secrets) {
            Object.defineProperty(obj, '__envseal_secrets', {
                value: new Set(),
                enumerable: false,
                configurable: false
            });

            const redactFunction = () => {
                const clone = { ...obj };
                delete (clone as any).__envseal_secrets;
                for (const s of obj.__envseal_secrets) {
                    clone[s] = '[REDACTED]';
                }
                return clone;
            };

            Object.defineProperty(obj, Symbol.for('nodejs.util.inspect.custom'), { value: redactFunction, enumerable: false });
            Object.defineProperty(obj, Symbol.for('Deno.customInspect'), { value: redactFunction, enumerable: false });
            Object.defineProperty(obj, 'toJSON', { value: redactFunction, enumerable: false });
        }
        obj.__envseal_secrets.add(key);
    } else {
        obj[key] = value;
    }
}
