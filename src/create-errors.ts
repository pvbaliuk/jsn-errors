import {type AnyRootErrorInstance, type ErrorParams} from './root-error';
import {abortReasonToString, formatValue} from './utils';

export type ValidationIssue = {
    path: PropertyKey[];
    message: string;
    /** Machine-readable issue code, e.g. `too_small` */
    code?: string;
};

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
                    this.context.actual && `got: ${this.context.actual}`,
                ].filter(Boolean);

                return (
                    `Invalid argument: ${this.context.argName}` + (details.length > 0 ? '; ' + details.join(', ') : '')
                );
            }
        },
        ConfigurationError: class ConfigurationError extends RootError.named('ConfigurationError')<{
            key: string;
            reason?: string;
        }> {
            public override getMessage(): string {
                return (
                    `Invalid configuration: ${this.context.key}` +
                    (this.context.reason ? ` - ${this.context.reason}` : '')
                );
            }
        },
        TimeoutError: class TimeoutError extends RootError.named('TimeoutError', {retryable: true})<{
            operation?: string;
            timeoutMs?: number;
        }> {
            public override getMessage(): string {
                return (
                    'Operation' +
                    (this.context.operation ? ` '${this.context.operation}'` : '') +
                    ' timed out' +
                    (this.context.timeoutMs !== undefined ? ` after ${this.context.timeoutMs}ms` : '')
                );
            }
        },
        RateLimitError: class RateLimitError extends RootError.named('RateLimitError', {retryable: true})<{
            retryAfterMs?: number;
            limit?: number;
            scope?: string;
        }> {
            public override getMessage(): string {
                return (
                    'Rate limit exceeded' +
                    (this.context.scope ? ` for ${this.context.scope}` : '') +
                    (this.context.limit !== undefined ? ` (limit: ${this.context.limit})` : '') +
                    (this.context.retryAfterMs !== undefined ? `, retry after ${this.context.retryAfterMs}ms` : '')
                );
            }
        },
        ValidationError: class ValidationError extends RootError.named('ValidationError')<{issues: ValidationIssue[]}> {
            public override getMessage(): string {
                const first = this.context.issues[0];
                const suffix = this.context.issues.length > 1 ? ` (+${this.context.issues.length - 1} more)` : '';
                if (!first) return 'Validation failed';

                return first.path.length > 0
                    ? `Validation failed: ${first.path.map(String).join('.')} — ${first.message}${suffix}`
                    : `Validation failed: ${first.message}${suffix}`;
            }
        },
        NotImplementedError: class NotImplementedError extends RootError.named('NotImplementedError')<{
            feature?: string;
        }> {
            public override getMessage(): string {
                return this.context.feature ? `Not implemented: ${this.context.feature}` : 'Not implemented';
            }
        },
        ParseError: class ParseError extends RootError.named('ParseError')<{
            input?: string;
            format?: string;
            /** Offset in the input, or line/column (both 1-based by convention) */
            position?: number | {line: number; column: number};
        }> {
            public override getMessage(): string {
                const {format, position} = this.context;
                const at =
                    position === undefined
                        ? ''
                        : typeof position === 'number'
                          ? ` at position ${position}`
                          : ` at line ${position.line}, column ${position.column}`;

                return 'Failed to parse' + (format ? ` ${format}` : '') + at;
            }
        },
        ExternalServiceError: class ExternalServiceError<
            TDetails extends Record<string, unknown> = {},
        > extends RootError.named('ExternalServiceError', {retryable: true})<{
            service: string;
            operation?: string;
            statusCode?: number;
            details?: TDetails;
        }> {
            public override getMessage(): string {
                const details = [
                    this.context.operation && `operation: ${this.context.operation}`,
                    this.context.statusCode !== undefined && `status: ${this.context.statusCode}`,
                ].filter(Boolean);

                return (
                    `External service failure: ${this.context.service}` +
                    (details.length > 0 ? ` (${details.join(', ')})` : '')
                );
            }
        },
        UnauthorizedError: class UnauthorizedError extends RootError.named('UnauthorizedError')<{reason?: string}> {
            public override getMessage(): string {
                return 'Authentication required' + (this.context.reason ? `: ${this.context.reason}` : '');
            }
        },
        ForbiddenError: class ForbiddenError extends RootError.named('ForbiddenError')<{
            action?: string;
            resource?: string;
        }> {
            public override getMessage(): string {
                const {action, resource} = this.context;
                if (action) return `Forbidden: cannot ${action}` + (resource ? ` ${resource}` : '');

                return resource ? `Forbidden: access to ${resource} denied` : 'Forbidden';
            }
        },
        ConflictError: class ConflictError extends RootError.named('ConflictError')<{
            entity: string;
            field?: string;
            value?: unknown;
        }> {
            public override getMessage(): string {
                return this.context.field
                    ? `${this.context.entity} conflict on \'${this.context.field}\'${this.context.value !== undefined ? ': ' + formatValue(this.context.value) : ''}`
                    : `${this.context.entity} conflict`;
            }
        },
        NotFoundError: class NotFoundError extends RootError.named('NotFoundError')<{
            entity: string;
            field?: string;
            value?: unknown;
        }> {
            public override getMessage(): string {
                return this.context.field
                    ? `${this.context.entity} not found: ${this.context.field}${this.context.value !== undefined ? ' = ' + formatValue(this.context.value) : ''}`
                    : `${this.context.entity} not found`;
            }
        },
        CancelledError: class CancelledError extends RootError.named('CancelledError')<{reason?: string}> {
            /**
             * Creates an error from an aborted `AbortSignal`. `signal.reason` becomes the `cause`, and its text (a
             * string reason or an error message, except the generic `AbortError` one) becomes `context.reason`
             */
            public static fromAbortSignal<R>(
                this: new (params?: ErrorParams<{reason?: string}>) => R,
                signal: {readonly reason?: unknown},
                params: Omit<ErrorParams<{reason?: string}>, 'cause'> = {}
            ): R {
                return new this({
                    ...params,
                    context: {reason: abortReasonToString(signal.reason), ...params.context},
                    cause: signal.reason,
                });
            }

            public override getMessage(): string {
                return this.context.reason ? `Operation cancelled: ${this.context.reason}` : `Operation cancelled`;
            }
        },
    };
}
