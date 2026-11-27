/**
 * Formats an arbitrary value for an error message. Never throws (unlike `JSON.stringify` on bigint / circular values)
 *
 * @param {unknown} value
 * @returns {string}
 */
export function formatValue(value: unknown): string {
    if (typeof value === 'bigint') return `${value}n`;

    try {
        return JSON.stringify(value) ?? String(value);
    } catch {
        return String(value);
    }
}

/**
 * @param {unknown} reason
 * @returns {string | undefined}
 */
export function abortReasonToString(reason: unknown): string | undefined {
    if (typeof reason === 'string') return reason || undefined;

    // The default reason of `controller.abort()` is a DOMException named AbortError - its message adds nothing
    if (reason instanceof Error && reason.name !== 'AbortError') return reason.message || undefined;

    return undefined;
}
