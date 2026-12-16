# Chat app starter

A minimal single-room chat with an Angular frontend, an ASP.NET Core SignalR backend, and PostgreSQL persistence through EF Core. It includes live typing indicators and quick emoji shortcuts.

## Prerequisites

- .NET 10 SDK
- Node.js 22.22.3 or newer supported by Angular 22, and npm
- Docker with Docker Compose (or a local PostgreSQL 16 instance)

## Run locally

1. Start PostgreSQL. Set a local development password in your shell; do not commit it:

   **PowerShell**
   ```powershell
   $env:POSTGRES_PASSWORD = "choose-a-local-password"
   docker compose up -d postgres
   ```

   **macOS/Linux**
   ```sh
   export POSTGRES_PASSWORD='choose-a-local-password'
   docker compose up -d postgres
   ```

2. Configure the backend connection string using the same local password:

   **PowerShell**
   ```powershell
   $env:ConnectionStrings__ChatDatabase = "Host=localhost;Port=5433;Database=chatapp;Username=chatapp;Password=$env:POSTGRES_PASSWORD"
   dotnet run --project backend/ChatApp.Api --urls http://localhost:5100
   ```

   **macOS/Linux**
   ```sh
   export ConnectionStrings__ChatDatabase="Host=localhost;Port=5433;Database=chatapp;Username=chatapp;Password=$POSTGRES_PASSWORD"
   dotnet run --project backend/ChatApp.Api --urls http://localhost:5100
   ```

   The API creates the chat table on first startup. It exposes SignalR at `/chatHub` and a basic health check at `/health`.

3. In another terminal, install and start the Angular app:

   ```sh
   cd frontend
   npm install
   npm start
   ```

   Open <http://localhost:4201>, choose a display name, and start chatting. The latest 50 messages are loaded from PostgreSQL when a client joins; messages are persisted in the database.

## Configuration and scope

- The frontend connects to `http://localhost:5100/chatHub`; the backend allows the Angular dev server at `http://localhost:4201`.
- Set `ConnectionStrings__ChatDatabase` in the environment for any non-local deployment. No credentials are checked into the repository.
- This starter intentionally has no authentication, private rooms, moderation, or production database migration workflow. Display names are user-provided and are not identity-verified.
