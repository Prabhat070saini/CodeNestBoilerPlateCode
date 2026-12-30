# CodeNest NestJS API

A NestJS and TypeScript backend starter using Fastify, PostgreSQL with TypeORM, Redis, and JWT based authentication. This README is the starting guide for developers and AI coding agents: it describes the code that exists today, where to put new code, and how the main request and data flows work.

## Start here

1. Read this guide, then check `src/app.module.ts` and `src/main.ts` to understand application wiring and startup.
2. Read the feature closest to your task under `src/apis/`. A feature normally has a controller, service, repository, DTOs, interfaces, entities, and a module.
3. Check `src/config/schema.config.ts` and `src/config/config.ts` before adding environment settings. Do not read environment variables throughout feature code.
4. Keep changes inside the relevant feature unless the behavior is truly shared. Register any new provider/controller in its Nest module.
5. Follow the existing response and validation patterns. Avoid logging credentials, tokens, OTPs, passwords, or other personal data.

## Requirements and setup

- Node.js `>=24 <27`
- npm `>=10`
- PostgreSQL
- Redis when `USE_REDIS=true` (the default in configuration)
- RabbitMQ only if queue support is enabled in `src/core/core.module.ts`

```bash
npm install
cp .env.example .env
npm run start:dev
```

Configuration is validated on startup, so replace the placeholder values in `.env` with values for your local services. `.env.example` lists the current keys from the Joi schema; some AWS, email, and RabbitMQ settings are required by validation even though those integrations are not active. Keep personal credentials in `.env`, not in `.env.example` or source control. PostgreSQL configuration includes master and slave settings. Swagger is served at `http://localhost:<SERVER_PORT>/docs`.

## Project layout

```text
src/
├── apis/                         # HTTP features: auth, user, book
│   └── <feature>/
│       ├── *.controller.ts       # HTTP routes, DTO input, response writing
│       ├── *.service.ts          # Business rules and orchestration
│       ├── *.interface.ts        # Feature-specific data and service contracts
│       ├── dto/                  # Validated request DTO classes
│       ├── entities/             # TypeORM entity classes
│       ├── repository/           # Feature database queries and mapping
│       └── *.module.ts           # Nest dependency injection registration
├── bootstrap/                    # Global app setup and Swagger setup
├── common/                       # Reusable cross-feature code
│   ├── constants/                # Shared enums, tokens, messages, exceptions
│   ├── decorators/               # Reusable route/property decorators
│   ├── dto/                      # Shared request DTOs (pagination, params)
│   ├── guards/                   # API key, authentication, and role checks
│   ├── Interceptor/              # Fastify adapter, plugins, request hooks
│   ├── lib/                      # Logger, tracing, crypto, hashing, HTTP client
│   ├── repository/               # Shared repository helpers
│   ├── token/                    # JWT token service and providers
│   └── utils/                    # Shared response and utility behavior
├── config/                       # Environment schema and typed config object
├── core/                         # Infrastructure providers
│   ├── cache/                    # Cache interface and Redis implementation
│   ├── database/                 # TypeORM DataSource, migrations, seeders
│   └── queue/                    # RabbitMQ implementation (currently not mounted)
├── integrations/                 # External integration code (payments is a stub)
├── app.module.ts                 # Root module and global API key guard
└── main.ts                       # Application entry point
test/                             # End-to-end test setup and specs
```

## How a request is handled

`src/main.ts` creates the Fastify adapter, starts the Nest app, installs the custom logger, registers cookies, applies global settings, configures Swagger, and listens on the configured port. `src/bootstrap/application.bootstrap.ts` sets `/api`, URI versioning, validation, and shutdown hooks. Feature controllers therefore expose routes such as `/api/v1/book/list`.

The root module installs `ValidateApiKeyGuard` globally. Routes marked `@IsPublic()` bypass that API key check. Other guards such as `AuthnGuard` and `PermissionGuard` are added at controller or route level. Do not assume every protected route has the same authentication behavior; check its decorators.

Typical feature request flow:

```text
HTTP request → controller → DTO validation → service → repository → database/cache
                                      service result → controller response helper → HTTP response
```

Controllers should handle HTTP concerns and delegate business decisions to services. Services coordinate rules and providers. Repositories own persistence queries. The current controllers commonly call `UtilsService.sendRestResponse()` with an `IServiceOutput` returned by a service.

## Where to put things

### Interfaces and types

- Put feature-only interfaces beside the feature, for example `src/apis/auth/auth.interface.ts` or `src/apis/user/user.interface.ts`.
- Put repository query result types next to that repository when they are only used by it, as in `src/apis/book/repository/interface.ts`.
- Put genuinely shared service/function output contracts in `src/common/constants/app.interface.ts`.
- Prefer a feature-local contract over growing a global interface file with unrelated types.

### Constants and enums

- Put feature-specific values beside that feature.
- Put values shared across features in `src/common/constants/`: enums in `app.enum.ts`, response messages in `response.message.ts`, exception definitions in `exception.ts`, and application/provider tokens in `app.constant.ts`.
- Export shared constants through `src/common/constants/index.ts` where that barrel is already used.
- Keep secrets and deployment-specific values in validated environment configuration, never as source constants.

### DTOs and validation

- Feature request DTOs belong in `src/apis/<feature>/dto/` and use `class-validator` decorators.
- Reuse shared DTOs such as `PaginationDto` from `src/common/dto/` when the shape and rules are truly common.
- The global `ValidationPipe` transforms inputs, strips no unknown fields silently, and rejects unknown properties (`whitelist`, `transform`, `forbidNonWhitelisted`). Add validation to new input fields.
- Keep response interfaces separate from DTOs: DTOs describe input; interfaces describe internal or returned data.

### Repositories and services

- Add feature-specific queries to `src/apis/<feature>/repository/`. Keep SQL and TypeORM operations there, not in controllers.
- Put business rules and orchestration in the feature service. Reuse common providers by injecting them instead of copying their implementation.
- `src/common/repository/transaction.repository.ts` is a generic TypeORM helper used by `UserRepository`. Its methods can accept an existing `QueryRunner`, which lets several operations share a transaction. It does **not** begin, commit, or roll back a transaction for you.
- `src/common/repository/common.repository.ts` currently only exposes the shared `DataSource`; it is not a generic CRUD base.
- `BookRepository.getBookbyId()` currently creates a `QueryRunner`, explicitly connects/starts/commits or rolls back, then releases it. That transaction is used to consume PostgreSQL function cursors. Use `try/catch/finally`, roll back on failure, and always release the runner when writing this pattern.

### Entities, migrations, and seeders

- TypeORM entities belong in the feature's `entities/` directory.
- Keep schema changes in migrations under `src/core/database/migration_seeder_setup/migrations/`; production config sets `synchronize: false`.
- Seed data and schema setup live under `.../seeds/`. Review generated migrations before applying them.

### Shared infrastructure

- Add a reusable decorator, guard, provider, or utility under the matching `src/common/` folder only when it serves multiple features.
- Database, Redis, and queue providers are under `src/core/`. Redis is mounted through `CoreModule`; RabbitMQ code exists but is commented out and is not currently active.
- Put third-party service adapters in `src/integrations/`. `payments.integration.ts` is currently a stub, not a working payment flow.
- Add a new feature module to `src/apis/apis.module.ts`; add infrastructure modules to `src/core/core.module.ts` when they should start with the app.

## Logging and tracing

The application provides `CustomLoggerService` in `src/common/lib/logger/custom.logger.ts`. It implements Nest's `LoggerService` and is installed as the app logger in `main.ts`. It emits OpenTelemetry log records through `ConsoleLogRecordExporter`; the provider is configured in `logger.provider.ts`. Log level comes from `LOG_LEVEL` (`error`, `warn`, `info`, or `debug`; invalid values fall back to `info`). The OpenTelemetry tracer provider is created separately; do not imply that an OTLP remote exporter is configured here.

Most feature classes currently instantiate Nest's `Logger` directly (for example `new Logger(BookService.name)`). This is the pattern already present in services and repositories. The custom app logger handles Nest application logging, while the feature `Logger` calls are Nest logger calls. Keep log messages useful and brief; never serialize request DTOs that may contain credentials. `src/common/lib/tracing/tracing.service.ts` stores a request tracing ID in async local storage, and the request hooks/interceptor propagate the `x-request-id` correlation value.

## Transactions

Use a transaction when a business operation must make multiple database writes succeed or fail together, or when a database feature requires a transaction (such as the cursor-based book lookup). Create one `QueryRunner`, connect, start the transaction, pass the same runner to all repository calls, then commit. On error, roll back if active. Release in `finally`. Keep external network calls outside a database transaction where possible.

```ts
const runner = dataSource.createQueryRunner();
try {
  await runner.connect();
  await runner.startTransaction();
  // Pass runner to each repository operation in this unit of work.
  await runner.commitTransaction();
} catch (error) {
  if (runner.isTransactionActive) await runner.rollbackTransaction();
  throw error;
} finally {
  await runner.release();
}
```

Do not assume calling `TransactionBaseRepository.save()` or `update()` alone creates a transaction. If calls need atomicity, the caller must create and pass the shared runner.

## Configuration

`src/config/validation.config.ts` loads and validates environment variables using the Joi schema in `src/config/schema.config.ts`. `src/config/config.ts` converts validated values into the typed object injected/read by application code. When adding a setting, update the schema and typed config together, then use `config` instead of `process.env` in application code. `GoogleStrategy` is an existing exception that reads Google OAuth variables directly from `process.env`; new code should follow the typed config path.

The schema includes app/server, API key, database, Redis, RabbitMQ, JWT, AWS, email, and OTP settings. Some values are required even when their integration is not mounted or implemented. Check the schema before assuming an integration is usable. In particular, RabbitMQ is not registered in `CoreModule`, and AWS/email/payment support is not fully wired in the current tree.

## Database commands

```bash
npm run migration:generate # builds and generates a migration from entity changes
npm run migration:run      # applies migrations, then runs seeders
npm run migration:revert   # reverts the most recent migration
npm run seed               # runs seeders
```

These commands use the built TypeORM data source at `dist/core/database/migration_seeder_setup/data.source.js`. Inspect generated migration contents before running against shared environments.

## Development commands

```bash
npm run start:dev   # start with watch mode
npm run build       # compile the application
npm run test        # unit tests
npm run test:e2e    # end-to-end tests
npm run lint        # ESLint with automatic fixes
npm run format      # Prettier for source and test files
```

The pre-commit hook runs lint-staged. `npm run lint` modifies files because the script includes `--fix`; review its changes before committing.

## Adding a feature checklist

1. Create `src/apis/<feature>/` with a module, controller, service, DTOs, and repository as needed.
2. Put feature-specific interfaces and constants in the feature folder; promote them to `src/common/` only when multiple features share them.
3. Register providers/controllers in the feature module and import that module from `ApisModule`.
4. Validate incoming data with DTO decorators and document routes with Swagger decorators.
5. Keep database access in the repository and choose an explicit transaction boundary for multi-step writes.
6. Apply the correct API key/public/auth/role decorators after reviewing the existing guards.
7. Return the established `IServiceOutput` shape and use the shared response helper where appropriate.
8. Add or update focused tests for behavior changed by the feature.

## Current limitations to keep in mind

- Queue implementation exists but is not enabled by `CoreModule`.
- Payment integration is a stub; AWS and SMTP/email are not implemented as active providers in this tree.
- The auth service contains placeholder sign-in values in the current implementation; inspect and complete that flow before treating it as production authentication.
- The app logger emits to console via OpenTelemetry's console exporter; no remote log collector exporter is configured here.

## License

MIT. See `package.json`.
