using AiFinancePlanner.Api.Data;
using AiFinancePlanner.Api.Endpoints;
using AiFinancePlanner.Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection")
        ?? "Data Source=finance_planner.db"));
builder.Services.AddSingleton<WebPushService>();
builder.Services.AddHostedService<DueBillNotificationWorker>();

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    EnsureSchemaUpToDate(db);
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();
app.MapSyncEndpoints();
app.MapSplitEndpoints();
app.MapPushEndpoints();

app.Run();

static void EnsureSchemaUpToDate(AppDbContext db)
{
    var conn = db.Database.GetDbConnection();
    conn.Open();
    try
    {
        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "PRAGMA table_info(Settings);";
            var hasFoodBudget = false;
            using (var reader = cmd.ExecuteReader())
            {
                while (reader.Read())
                {
                    if (string.Equals(reader.GetString(1), "FoodBudgetMinor", StringComparison.OrdinalIgnoreCase))
                    {
                        hasFoodBudget = true;
                        break;
                    }
                }
            }

            if (!hasFoodBudget)
            {
                using var alter = conn.CreateCommand();
                alter.CommandText = "ALTER TABLE Settings ADD COLUMN FoodBudgetMinor INTEGER NOT NULL DEFAULT 0;";
                alter.ExecuteNonQuery();
            }
        }

        using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "PRAGMA table_info(Bills);";
            var hasKind = false;
            using (var reader = cmd.ExecuteReader())
            {
                while (reader.Read())
                {
                    if (string.Equals(reader.GetString(1), "Kind", StringComparison.OrdinalIgnoreCase))
                    {
                        hasKind = true;
                        break;
                    }
                }
            }

            if (!hasKind)
            {
                using var alter = conn.CreateCommand();
                alter.CommandText = "ALTER TABLE Bills ADD COLUMN Kind TEXT NOT NULL DEFAULT 'Bill';";
                alter.ExecuteNonQuery();
            }
        }

        var createSql = """
            CREATE TABLE IF NOT EXISTS FoodMenuItems (
                Id TEXT NOT NULL CONSTRAINT PK_FoodMenuItems PRIMARY KEY,
                Name TEXT NOT NULL,
                Category TEXT NOT NULL,
                PriceMinor INTEGER NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_FoodMenuItems_UpdatedAtUtc ON FoodMenuItems (UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS FoodBills (
                Id TEXT NOT NULL CONSTRAINT PK_FoodBills PRIMARY KEY,
                BillNumber TEXT NOT NULL,
                ItemsJson TEXT NOT NULL,
                TotalAmountMinor INTEGER NOT NULL,
                Bucket TEXT NOT NULL,
                BillDate TEXT NOT NULL,
                Note TEXT NULL,
                SpendEntryId TEXT NULL,
                PaydayCycleId TEXT NULL,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_FoodBills_BillDate_UpdatedAtUtc ON FoodBills (BillDate, UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS PetrolExpenses (
                Id TEXT NOT NULL CONSTRAINT PK_PetrolExpenses PRIMARY KEY,
                SpendEntryId TEXT NULL,
                AmountMinor INTEGER NOT NULL,
                Liters REAL NULL,
                PricePerLiterMinor INTEGER NULL,
                OdometerKm REAL NULL,
                StationName TEXT NULL,
                VehicleName TEXT NULL,
                ExpenseDate TEXT NOT NULL,
                Note TEXT NULL,
                PaydayCycleId TEXT NULL,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_PetrolExpenses_ExpenseDate_UpdatedAtUtc ON PetrolExpenses (ExpenseDate, UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS ExpenseSplits (
                Id TEXT NOT NULL CONSTRAINT PK_ExpenseSplits PRIMARY KEY,
                Title TEXT NOT NULL,
                TotalAmountMinor INTEGER NOT NULL,
                SplitMode TEXT NOT NULL,
                PaidBy TEXT NOT NULL,
                ParticipantsJson TEXT NOT NULL,
                SourceType TEXT NOT NULL,
                SourceId TEXT NULL,
                Bucket TEXT NOT NULL DEFAULT 'Wants',
                Note TEXT NULL,
                SplitDate TEXT NOT NULL,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_ExpenseSplits_SplitDate_UpdatedAtUtc ON ExpenseSplits (SplitDate, UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS SpendTemplates (
                Id TEXT NOT NULL CONSTRAINT PK_SpendTemplates PRIMARY KEY,
                Name TEXT NOT NULL,
                AmountMinor INTEGER NOT NULL,
                Bucket TEXT NOT NULL,
                Category TEXT NOT NULL,
                Note TEXT NULL,
                UsageCount INTEGER NOT NULL DEFAULT 0,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_SpendTemplates_UpdatedAtUtc ON SpendTemplates (UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS PushSubscriptions (
                Id TEXT NOT NULL CONSTRAINT PK_PushSubscriptions PRIMARY KEY,
                Endpoint TEXT NOT NULL,
                P256dh TEXT NOT NULL,
                Auth TEXT NOT NULL,
                DeviceLabel TEXT NOT NULL DEFAULT 'Phone',
                IsMobile INTEGER NOT NULL DEFAULT 1,
                DaysBeforeDue INTEGER NOT NULL DEFAULT 1,
                LastNotifiedDate TEXT NULL,
                IsActive INTEGER NOT NULL DEFAULT 1,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_PushSubscriptions_Endpoint ON PushSubscriptions (Endpoint);

            CREATE TABLE IF NOT EXISTS PushVapidConfigs (
                Id TEXT NOT NULL CONSTRAINT PK_PushVapidConfigs PRIMARY KEY,
                Subject TEXT NOT NULL,
                PublicKey TEXT NOT NULL,
                PrivateKey TEXT NOT NULL,
                CreatedAtUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS WishlistItems (
                Id TEXT NOT NULL CONSTRAINT PK_WishlistItems PRIMARY KEY,
                Name TEXT NOT NULL,
                Category TEXT NOT NULL,
                EstimatedPriceMinor INTEGER NOT NULL,
                Bucket TEXT NOT NULL,
                Priority TEXT NOT NULL,
                StoreOrLink TEXT NULL,
                Note TEXT NULL,
                IsPurchased INTEGER NOT NULL,
                PurchasedDate TEXT NULL,
                SpendEntryId TEXT NULL,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_WishlistItems_UpdatedAtUtc ON WishlistItems (UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS VehicleCareRecords (
                Id TEXT NOT NULL CONSTRAINT PK_VehicleCareRecords PRIMARY KEY,
                SpendEntryId TEXT NULL,
                VehicleName TEXT NOT NULL,
                ServiceType TEXT NOT NULL,
                AmountMinor INTEGER NOT NULL,
                OdometerKm REAL NULL,
                ServiceDate TEXT NOT NULL,
                NextDueDate TEXT NULL,
                NextDueOdometerKm REAL NULL,
                Note TEXT NULL,
                PaydayCycleId TEXT NULL,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_VehicleCareRecords_ServiceDate_UpdatedAtUtc ON VehicleCareRecords (ServiceDate, UpdatedAtUtc);

            CREATE TABLE IF NOT EXISTS MoneyAdditions (
                Id TEXT NOT NULL CONSTRAINT PK_MoneyAdditions PRIMARY KEY,
                PaydayCycleId TEXT NULL,
                AmountMinor INTEGER NOT NULL,
                Source TEXT NOT NULL,
                FromPerson TEXT NULL,
                Bucket TEXT NOT NULL,
                ReceivedDate TEXT NOT NULL,
                Note TEXT NULL,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT NOT NULL,
                IsDeleted INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_MoneyAdditions_ReceivedDate_UpdatedAtUtc ON MoneyAdditions (ReceivedDate, UpdatedAtUtc);
            """;

        using var createCmd = conn.CreateCommand();
        createCmd.CommandText = createSql;
        createCmd.ExecuteNonQuery();

        EnsureColumnExists(conn, "ExpenseSplits", "Bucket", "TEXT NOT NULL DEFAULT 'Wants'");
        EnsureColumnExists(conn, "ExpenseSplits", "Note", "TEXT NULL");
    }
    finally
    {
        conn.Close();
    }
}

static void EnsureColumnExists(System.Data.Common.DbConnection conn, string tableName, string columnName, string columnDef)
{
    using var checkCmd = conn.CreateCommand();
    checkCmd.CommandText = $"PRAGMA table_info({tableName});";
    using var reader = checkCmd.ExecuteReader();
    while (reader.Read())
    {
        if (string.Equals(reader.GetString(1), columnName, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }
    }

    using var alterCmd = conn.CreateCommand();
    alterCmd.CommandText = $"ALTER TABLE {tableName} ADD COLUMN {columnName} {columnDef};";
    alterCmd.ExecuteNonQuery();
}
