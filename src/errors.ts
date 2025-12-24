export class EnvSealValidationError extends Error {
    constructor(public issues: string[]) {
        super(`Validation failed: ${issues.join(', ')}`);
        this.name = 'EnvSealValidationError';
    }
}
