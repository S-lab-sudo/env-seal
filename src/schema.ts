export type EnvSealType = 'string' | 'number' | 'boolean';

export type ValidationRuleType = 'email' | 'url' | 'min' | 'max' | 'regex';

export interface ValidationRule {
    type: ValidationRuleType;
    value?: any;
    message?: string;
}

export interface EnvSealSchemaItem<T = any> {
    type: EnvSealType;
    defaultValue?: T;
    isOptional: boolean;
    isSecret: boolean;
    rules: ValidationRule[];
}

export type EnvSealSchema = Record<string, EnvSealSchemaItem>;

export class SchemaBuilder<T> {
    private item: EnvSealSchemaItem<T>;

    constructor(type: EnvSealType) {
        this.item = {
            type,
            isOptional: false,
            isSecret: false,
            rules: []
        };
    }

    /**
     * Sets a default value.
     */
    default(value: T): SchemaBuilder<T> {
        this.item.defaultValue = value;
        return this;
    }

    /**
     * Marks the variable as optional.
     */
    optional(): SchemaBuilder<T | undefined> {
        this.item.isOptional = true;
        return this as any;
    }

    /**
     * Marks the variable as a secret (hidden from logs/JSON).
     */
    secret(): SchemaBuilder<T> {
        this.item.isSecret = true;
        return this;
    }

    /**
     * Enforces valid email format (Simple Regex).
     * Only works on strings.
     */
    email(): SchemaBuilder<T> {
        this.item.rules.push({ type: 'email' });
        return this;
    }

    /**
     * Enforces valid URL format.
     * Only works on strings.
     */
    url(): SchemaBuilder<T> {
        this.item.rules.push({ type: 'url' });
        return this;
    }

    /**
     * Enforces minimum value (numbers) or length (strings).
     */
    min(val: number): SchemaBuilder<T> {
        this.item.rules.push({ type: 'min', value: val });
        return this;
    }

    /**
     * Enforces maximum value (numbers) or length (strings).
     */
    max(val: number): SchemaBuilder<T> {
        this.item.rules.push({ type: 'max', value: val });
        return this;
    }

    /**
     * Enforces a custom regex pattern.
     * Only works on strings.
     */
    regex(pattern: RegExp): SchemaBuilder<T> {
        this.item.rules.push({ type: 'regex', value: pattern });
        return this;
    }

    toSchemaItem(): EnvSealSchemaItem<T> {
        return this.item;
    }
}

export const e = {
    string: () => new SchemaBuilder<string>('string'),
    number: () => new SchemaBuilder<number>('number'),
    boolean: () => new SchemaBuilder<boolean>('boolean'),
};

export type InferEnvSealConfig<S extends Record<string, SchemaBuilder<any>>> = {
    [K in keyof S]: S[K] extends SchemaBuilder<infer T> ? T : never;
};
