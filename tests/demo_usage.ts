import { define, e, generateMarkdown } from '../src/index';
import * as util from 'util';
import * as fs from 'fs';
import * as path from 'path';

console.log('--- Starting EnvSeal Integration Test (v0.0.6 Docs) ---');

try {
    // --- 1. Basic Injected Test ---
    const mockEnv = { PORT: '8081', DB_HOST: 'test-db', API_KEY: 'test-secret' };
    console.log('[INFO] Testing with injected environment object...');
    const config1 = define({
        PORT: e.number().default(3000),
        DB_HOST: e.string(),
    }, { env: mockEnv });

    if (config1.PORT !== 8081) throw new Error('[FAIL] PORT mismatch');
    console.log('[PASS] Injected environment works.');

    // --- 2. Secret Redaction ---
    console.log('[INFO] Testing Secret Redaction...');
    const config2 = define({ SECRET: e.string().secret() }, { env: { SECRET: 'hidden' } });
    if (util.inspect(config2).includes('hidden')) throw new Error('[FAIL] util.inspect leaked secret');
    console.log('[PASS] Secrets redacted.');

    // --- 3. Granular Validation Tests ---
    console.log('[INFO] Testing Granular Validators (Email, Min/Max)...');

    // 3a. Invalid Email
    try {
        define({
            CONTACT_EMAIL: e.string().email()
        }, { env: { CONTACT_EMAIL: 'invalid-email' } });
        throw new Error('[FAIL] Should have thrown on invalid email.');
    } catch (err: any) {
        if (!err.message.includes('not a valid email')) throw err;
        console.log('[PASS] Invalid email caught.');
    }

    // 3b. Invalid Max (Number)
    try {
        define({
            MAX_RETRIES: e.number().max(5)
        }, { env: { MAX_RETRIES: '10' } });
        throw new Error('[FAIL] Should have thrown on max violation.');
    } catch (err: any) {
        if (!err.message.includes('must be <=')) throw err;
        console.log('[PASS] Max value violation caught.');
    }

    // 3c. Valid Granular Config
    const schemaDef = {
        SITE_URL: e.string().url(),
        USERNAME: e.string().min(3).max(20),
        API_TOKEN: e.string().secret().default('dev_key'),
    };

    const validGranular = define(schemaDef, {
        env: { SITE_URL: 'https://example.com', USERNAME: 'user123', API_TOKEN: 'live_key' }
    });

    if (validGranular.SITE_URL !== 'https://example.com') throw new Error('[FAIL] Valid URL mismatched');
    console.log('[PASS] Valid granular config parsed successfully.');

    // --- 4. Native .env Loading ---
    console.log('[INFO] Testing Native .env Loading / Multi-line / Inline Comments...');
    const tempEnvPath = path.resolve(process.cwd(), '.env.test.msg');

    fs.writeFileSync(tempEnvPath, `
        # Comment
        TEST_VAR=loaded_from_file
        INLINE_TEST="valid_value" # inline comment
    `);

    try {
        const config3 = define({
            TEST_VAR: e.string(),
            INLINE_TEST: e.string(),
        }, {
            loadDotEnv: true,
            dotEnvPath: tempEnvPath
        });

        if (config3.TEST_VAR !== 'loaded_from_file') throw new Error(`[FAIL] TEST_VAR mismatch`);
        if (config3.INLINE_TEST !== 'valid_value') throw new Error(`[FAIL] Inline comment parser failed.`);

        console.log('[PASS] Native .env parsing successful.');
    } finally {
        if (fs.existsSync(tempEnvPath)) fs.unlinkSync(tempEnvPath);
    }

    // --- 5. Documentation Generator Test ---
    console.log('[INFO] Testing Documentation Generator...');
    const md = generateMarkdown(schemaDef);
    console.log('\n--- Generated Markdown Preview ---');
    console.log(md);
    console.log('----------------------------------\n');

    if (!md.includes('| Variable |') || !md.includes('**SITE_URL**') || !md.includes('`[REDACTED]`')) {
        throw new Error('[FAIL] Generated markdown missing key elements.');
    }
    console.log('[PASS] Markdown generated correctly.');

    console.log('--- All Tests Passed ---');

} catch (error) {
    console.error('Test Failed:', error);
    process.exit(1);
}
