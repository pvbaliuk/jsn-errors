/**
 * Formats an arbitrary value for an error message. Never throws (unlike `JSON.stringify` on bigint / circular values)
 * @param {unknown} value
 * @returns {string}
 */
export function formatValue(value: unknown): string {
    if(typeof value === 'bigint')
        return `${value}n`;

    try {
        return JSON.stringify(value) ?? String(value);
    } catch {
        return String(value);
    }
}
