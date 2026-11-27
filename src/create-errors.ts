import {type AnyRootErrorInstance} from './root-error';

/**
 * Formats an arbitrary value for an error message. Never throws (unlike `JSON.stringify` on bigint / circular values)
 */
function formatValue(value: unknown): string {
    if(typeof value === 'bigint')
        return `${value}n`;

    try {
        return JSON.stringify(value) ?? String(value);
    } catch {
        return String(value);
    }
}

export function createErrors(RootError: AnyRootErrorInstance) {
    return {
        InvalidArgumentError: class InvalidArgumentError extends RootError.named('InvalidArgumentError')<{
            argName: string;
            expected?: string;
            actual?: string;
        }> {
            public override getMessage(): string {
                const details = [
                    this.context.expected && `expected: ${this.context.expected}`,
                    this.context.actual && `got: ${this.context.actual}`
                ].filter(Boolean);

                return `Invalid argument: ${this.context.argName}` + (details.length > 0 ? '; ' + details.join(', ') : '');
            }
        },
        ConfigurationError: class ConfigurationError extends RootError.named('ConfigurationError')<{ key: string; reason?: string; }> {
            public override getMessage(): string {
                return `Invalid configuration: ${this.context.key}` + (
                    this.context.reason ? ` - ${this.context.reason}` : ''
                );
            }
        },
        TimeoutError: class TimeoutError extends RootError.named('TimeoutError', {retryable: true}) {
            public override getMessage(): string {
                return 'Operation timed out';
            }
        },
        RateLimitError: class RateLimitError extends RootError.named('RateLimitError', {retryable: true})<{ retryAfterMs?: number; limit?: number; }> {
            public override getMessage(): string {
                return 'Rate limit exceeded'
                    + (this.context.limit !== undefined ? ` (limit: ${this.context.limit})` : '')
                    + (this.context.retryAfterMs !== undefined ? `, retry after ${this.context.retryAfterMs}ms` : '');
            }
        },
        ValidationError: class ValidationError extends RootError.named('ValidationError')<{
            issues: Array<{ path: (string | number)[]; message: string; }>
        }> {
            public override getMessage(): string {
                const first = this.context.issues[0];
                const suffix = this.context.issues.length > 1 ? ` (+${this.context.issues.length - 1} more)` : '';
                if(!first)
                    return 'Validation failed';

                return first.path.length > 0
                    ? `Validation failed: ${first.path.join('.')} — ${first.message}${suffix}`
                    : `Validation failed: ${first.message}${suffix}`;
            }
        },
        NotImplementedError: class NotImplementedError extends RootError.named('NotImplementedError')<{ feature?: string; }> {
            public override getMessage(): string {
                return this.context.feature
                    ? `Not implemented: ${this.context.feature}`
                    : 'Not implemented';
            }
        },
        ParseError: class ParseError extends RootError.named('ParseError')<{ input?: string; format?: string; }> {
            public override getMessage(): string {
                return 'Failed to parse' + (this.context.format ? ` ${this.context.format}` : '');
            }
        },
        ExternalServiceError: class ExternalServiceError<TDetails extends Record<string, unknown> = {}> extends RootError.named('ExternalServiceError', {retryable: true})<{
            service: string;
            operation?: string;
            details?: TDetails;
        }> {
            public override getMessage(): string {
                return `External service failure: ${this.context.service}`
                    + (this.context.operation ? ` (operation: ${this.context.operation})` : '');
            }
        },
        UnauthorizedError: class UnauthorizedError extends RootError.named('UnauthorizedError') {
            public override getMessage(): string {
                return 'Authentication required';
            }
        },
        ForbiddenError: class ForbiddenError extends RootError.named('ForbiddenError')<{ action?: string; resource?: string; }> {
            public override getMessage(): string {
                const {action, resource} = this.context;
                if(action)
                    return `Forbidden: cannot ${action}` + (resource ? ` ${resource}` : '');

                return resource
                    ? `Forbidden: access to ${resource} denied`
                    : 'Forbidden';
            }
        },
        ConflictError: class ConflictError extends RootError.named('ConflictError')<{entity: string; field?: string; value?: unknown;}>{
            public override getMessage(): string {
                return this.context.field
                    ? `${this.context.entity} conflict on \'${this.context.field}\'${this.context.value !== undefined ? ': ' + formatValue(this.context.value) : ''}`
                    : `${this.context.entity} conflict`;
            }
        },
        NotFoundError: class NotFoundError extends RootError.named('NotFoundError')<{entity: string; field?: string; value?: unknown;}>{
            public override getMessage(): string {
                return this.context.field
                    ? `${this.context.entity} not found: ${this.context.field}${this.context.value !== undefined ? ' = ' + formatValue(this.context.value) : ''}`
                    : `${this.context.entity} not found`;
            }
        },
        CancelledError: class CancelledError extends RootError.named('CancelledError')<{reason?: string;}>{
            public override getMessage(): string {
                return this.context.reason
                    ? `Operation cancelled: ${this.context.reason}`
                    : `Operation cancelled`;
            }
        }
    };
}
