### How to create custom errors

```typescript
import {createRootError} from '@jsnw/errors';

// We have to create root error first
const RootError = createRootError(Symbol.for('my-root-error'));

// Now we can implement our custom error.
// `named()` sets the error name (used for `name`, `code` and `isInstance`) - it survives minification,
// unlike the class name
export class MyCustomError extends RootError.named('MyCustomError')<{greeting: 'hello' | 'bonjour'}> {
    // Optionally, you can override getMessage method to specify the message that is returned by this error by default
    public override getMessage(): string {
        return `Custom greeting: ${this.context.greeting}`;
    }
}

// ---
throw new MyCustomError({context: {greeting: 'hello'}});

// Custom errors can be extended further the same way
export class MyFrenchError extends MyCustomError.named('MyFrenchError') {}
```

### Retryable errors

`isRetryable` defaults to `false`. A class can change the default via `named()` options - subclasses inherit it,
and it can still be overridden per instance:

```typescript
export class UpstreamError extends RootError.named('UpstreamError', {retryable: true}) {}

new UpstreamError().isRetryable; // true
new UpstreamError({isRetryable: false}).isRetryable; // false
```

### Cause and serialization

`cause` accepts anything (`unknown`), so a value caught in `catch (e)` can be passed as is:

```typescript
try {
    await fetchUser(id);
} catch (e) {
    throw new MyErrors.ExternalServiceError({context: {service: 'users-api'}, cause: e});
}
```

`toJSON()` makes errors usable with `JSON.stringify` and loggers. It returns
`{ name, message, code, context, isRetryable, cause }`, where the `cause` chain is serialized recursively
(native `Error` causes become `{ name, message, code? }`). `stack` is intentionally not included.

### How to create common errors

```typescript
import {createRootError, createErrors} from '@jsnw/errors';

const RootError = createRootError(Symbol.for('my-root-error'));

export const MyErrors = createErrors(RootError);

// Alternatively you can do this
const errors = createErrors(RootError);

export const AllMyErrors = {
    ...errors,
    RootError,
} as const;
```

### Currently available common errors

| Error                            | Description                                                         | Context                                                                                        |
| -------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `InvalidArgumentError`           | An argument passed to a function/method failed validation           | `{ argName: string; expected?: string; actual?: string; }`                                     |
| `ConfigurationError`             | A required or invalid configuration value                           | `{ key: string; reason?: string; }`                                                            |
| `TimeoutError`                   | An operation exceeded its allotted time                             | `{ operation?: string; timeoutMs?: number; }`                                                  |
| `RateLimitError`                 | A rate limit was hit                                                | `{ retryAfterMs?: number; limit?: number; scope?: string; }`                                   |
| `ValidationError`                | Structured validation failed with one or more issues                | `{ issues: ValidationIssue[]; }` (see below)                                                   |
| `NotImplementedError`            | A feature or code path is not yet implemented                       | `{ feature?: string; }`                                                                        |
| `ParseError`                     | Parsing input in a given format failed                              | `{ input?: string; format?: string; position?: number \| { line: number; column: number; }; }` |
| `ExternalServiceError<TDetails>` | A call to an external service failed                                | `{ service: string; operation?: string; statusCode?: number; details?: TDetails; }`            |
| `UnauthorizedError`              | The caller is not authenticated                                     | `{ reason?: string; }`                                                                         |
| `ForbiddenError`                 | The caller is authenticated but not allowed to perform the action   | `{ action?: string; resource?: string; }`                                                      |
| `ConflictError`                  | The operation conflicts with existing state (e.g. a duplicate)      | `{ entity: string; field?: string; value?: unknown; }`                                         |
| `NotFoundError`                  | An entity could not be found (optionally by a specific field/value) | `{ entity: string; field?: string; value?: unknown; }`                                         |
| `CancelledError`                 | An operation was cancelled (e.g. aborted by the caller)             | `{ reason?: string; }`                                                                         |

Each of these implements `getMessage()`, so `err.message` is already a readable string built
from error `context` - no need to format it yourself.

`ValidationIssue` is exported as a type: `{ path: PropertyKey[]; message: string; code?: string; }`.
It is compatible with issues produced by common schema libraries (e.g. zod), so they can be passed as is.

`TimeoutError`, `RateLimitError` and `ExternalServiceError` are retryable by default (`isRetryable: true`).

`CancelledError.fromAbortSignal(signal, params?)` creates an error from an aborted `AbortSignal`: `signal.reason`
becomes the `cause`, and its text (a string reason, or an error message other than the generic `AbortError` one)
becomes `context.reason`:

```typescript
const controller = new AbortController();
controller.abort('user closed the dialog');

throw MyErrors.CancelledError.fromAbortSignal(controller.signal);
// message: "Operation cancelled: user closed the dialog"
```
