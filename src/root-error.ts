import type {IfAllPropertiesOptional} from './types';

export type ErrorContext = {[key: string]: any};
export type ErrorParams<T extends ErrorContext = {}> = IfAllPropertiesOptional<T, {context?: T}, {context: T}> & {
    message?: string;
    cause?: unknown;
    isRetryable?: boolean;
};

export type NamedErrorOptions = {
    /**
     * Default value of `isRetryable` for instances of this error (and its subclasses, unless they override it). Can
     * still be overridden per instance via `isRetryable` constructor param
     */
    retryable?: boolean;
};

export type SerializedError = {
    name: string;
    message: string;
    code?: string;
    context?: ErrorContext;
    isRetryable?: boolean;
    cause?: unknown;
};

function serializeCause(cause: unknown, seen: WeakSet<object>): unknown {
    if (!(cause instanceof Error)) return cause;

    if (seen.has(cause)) return '[Circular]';

    return serializeError(cause, seen);
}

function serializeError(error: Error, seen: WeakSet<object>): SerializedError {
    seen.add(error);

    const source = error as Error & Partial<Record<'code' | 'context' | 'isRetryable' | 'cause', unknown>>;
    const result: SerializedError = {name: source.name, message: source.message};

    if (typeof source.code === 'string') result.code = source.code;

    if (typeof source.context === 'object' && source.context !== null) result.context = source.context as ErrorContext;

    if (typeof source.isRetryable === 'boolean') result.isRetryable = source.isRetryable;

    if (source.cause !== undefined) result.cause = serializeCause(source.cause, seen);

    return result;
}

export function createRootError(marker: symbol, name?: string) {
    class RootError<T extends ErrorContext = {}> extends Error {
        public static errorName: string = name ?? 'RootError';
        public static defaultRetryable: boolean = false;
        public readonly [marker] = true;

        public get name(): string {
            return (this.constructor as typeof RootError).errorName;
        }

        public readonly message: string;
        public readonly code: string;
        public readonly context: T;
        public readonly isRetryable: boolean;
        public readonly cause?: unknown;

        /**
         * Returns an anonymous subclass of `this` with the given error name, meant to be extended: `class NotFoundError
         * extends RootError.named('NotFoundError')<{ entity: string; }> {}`
         */
        public static named<TBase extends abstract new (...args: any[]) => any>(
            this: TBase,
            errorName: string,
            options: NamedErrorOptions = {}
        ): TBase {
            const Named = class extends (this as unknown as typeof RootError) {
                public static override errorName = errorName;
            };
            Object.defineProperty(Named, 'name', {value: errorName});

            if (options.retryable !== undefined) Named.defaultRetryable = options.retryable;

            return Named as unknown as TBase;
        }

        public static isInstance<T extends new (...args: any[]) => any>(
            this: T,
            error: unknown
        ): error is InstanceType<T> {
            if (error instanceof this) return true;

            return (
                typeof error === 'object' &&
                error !== null &&
                marker in error &&
                'name' in error &&
                typeof error['name'] === 'string' &&
                error['name'] === (this as unknown as typeof RootError).errorName
            );
        }

        public constructor(
            ...args: IfAllPropertiesOptional<T, true, false> extends true
                ? [params?: ErrorParams<T>]
                : [params: ErrorParams<T>]
        ) {
            const params: ErrorParams<T> = (args[0] ?? {}) as ErrorParams<T>;
            super();

            this.code = this.name.replace(/([a-zA-Z])(?=[A-Z])/g, '$1_').toUpperCase();
            this.context = (params?.context ?? {}) as T;
            this.message = params?.message ?? this.getMessage();
            this.isRetryable = params?.isRetryable ?? (this.constructor as typeof RootError).defaultRetryable;
            this.cause = params?.cause;
        }

        public getMessage(): string {
            return '';
        }

        /**
         * Plain-object representation used by `JSON.stringify`. The `cause` chain is serialized recursively, `stack` is
         * intentionally omitted
         */
        public toJSON(): SerializedError {
            return serializeError(this, new WeakSet());
        }
    }

    return RootError;
}

export type AnyRootErrorInstance = ReturnType<typeof createRootError>;
