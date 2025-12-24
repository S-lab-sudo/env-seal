import { SchemaBuilder, EnvSealSchemaItem } from './schema.js';

/**
 * Generates a Markdown documentation table for the provided schema.
 * Useful for creating llms.txt or README.md sections.
 * 
 * @param schemaMap The schema definition object used in `define()`.
 * @returns A formatted Markdown string.
 */
export function generateMarkdown(schemaMap: Record<string, SchemaBuilder<any>>): string {
    const lines: string[] = [];

    lines.push('# Environment Variables');
    lines.push('');
    // Markdown Table Header
    lines.push('| Variable | Type | Required | Default | Rules |');
    lines.push('| :--- | :--- | :--- | :--- | :--- |');

    for (const key in schemaMap) {
        const item = schemaMap[key].toSchemaItem();

        const type = `\`${item.type}\``;
        const required = (!item.isOptional && item.defaultValue === undefined) ? '**Yes**' : 'No';

        // Default Value
        let def = '-';
        if (item.defaultValue !== undefined) {
            if (item.isSecret) {
                def = '`[REDACTED]`';
            } else {
                def = `\`${String(item.defaultValue)}\``;
            }
        }

        // Rules
        const rules: string[] = [];
        if (item.rules && item.rules.length > 0) {
            for (const r of item.rules) {
                if (r.type === 'email') rules.push('Email');
                else if (r.type === 'url') rules.push('URL');
                else if (r.type === 'min') rules.push(`Min: ${r.value}`);
                else if (r.type === 'max') rules.push(`Max: ${r.value}`);
                else if (r.type === 'regex') rules.push(`Regex: \`${r.value}\``);
            }
        }
        if (item.isSecret) {
            rules.push('*(Secret)*');
        }
        const rulesStr = rules.length > 0 ? rules.join(', ') : '-';

        lines.push(`| **${key}** | ${type} | ${required} | ${def} | ${rulesStr} |`);
    }

    return lines.join('\n');
}
