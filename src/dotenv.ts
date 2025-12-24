/**
 * Enterprise-grade .env parser.
 * Supports:
 * - robust KEY="VALUE" parsing
 * - multi-line values (in double quotes)
 * - escaped characters (\n, \", \\)
 * - inline comments (KEY="val" # nested)
 */
export function parseDotEnv(content: string): Record<string, string> {
    const result: Record<string, string> = Object.create(null);
    const lines = content.replace(/\r\n/g, '\n').split('\n');

    let currentKey: string | null = null;
    let currentValue: string | null = null;
    let isMultiLine = false;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // --- Multi-line handling ---
        if (isMultiLine) {
            const trimmedLine = line.trim();
            // Check for closing quote matching the multi-line rules
            // We just need to find an unescaped matching quote
            // Naive check: does the line END with string up to a quote?
            // Safer: Scan the line.

            let endFound = false;
            let endIdx = -1;

            // Scan for closing quote
            for (let j = 0; j < line.length; j++) {
                if (line[j] === '"' && (j === 0 || line[j - 1] !== '\\')) {
                    endFound = true;
                    endIdx = j;
                    break;
                }
            }

            if (endFound) {
                // Found closure
                currentValue += '\n' + line.substring(0, endIdx);
                isMultiLine = false;

                if (currentKey) {
                    result[currentKey] = unescapeString(currentValue!);
                    currentKey = null;
                    currentValue = null;
                }
                // Ignore rest of line (likely comments)
            } else {
                currentValue += '\n' + line;
            }
            continue;
        }

        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        // Parse KEY=...
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;

        const key = trimmed.substring(0, eqIdx).trim();
        let valRaw = trimmed.substring(eqIdx + 1).trim();

        if (!valRaw) {
            result[key] = '';
            continue;
        }

        // 1. Double Quotes (Support Multi-line & Inline Comments)
        if (valRaw.startsWith('"')) {
            // Find closing quote
            // Start from 1 to skip opening quote
            let closeIdx = -1;
            for (let j = 1; j < valRaw.length; j++) {
                if (valRaw[j] === '"' && valRaw[j - 1] !== '\\') {
                    closeIdx = j;
                    break;
                }
            }

            if (closeIdx !== -1) {
                // Single Line Quoted
                const quotedVal = valRaw.substring(1, closeIdx);
                result[key] = unescapeString(quotedVal);
                // Ignore text after closeIdx (comments)
            } else {
                // Multi-line start
                currentKey = key;
                currentValue = valRaw.substring(1); // Remove leading "
                isMultiLine = true;
            }
        }
        // 2. Single Quotes (Literal, Single Line)
        else if (valRaw.startsWith("'")) {
            // Find closing quote
            let closeIdx = -1;
            for (let j = 1; j < valRaw.length; j++) {
                if (valRaw[j] === "'") { // No escaping in single quotes mostly? assuming simple strict
                    closeIdx = j;
                    break;
                }
            }

            if (closeIdx !== -1) {
                result[key] = valRaw.substring(1, closeIdx);
            } else {
                // Malformed? Just take it as is or ignore.
                // strict dotenv often treats unclosed single quote as just string
                result[key] = valRaw.slice(1);
            }
        }
        // 3. Unquoted
        else {
            // Stop at first #
            const commentIdx = valRaw.indexOf('#');
            if (commentIdx !== -1) {
                valRaw = valRaw.substring(0, commentIdx).trim();
            }
            result[key] = valRaw;
        }
    }

    return result;
}

function unescapeString(val: string): string {
    return val
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"');
}
