namespace AiFinancePlanner.Api.Services;

public sealed class DueBillNotificationWorker(
    WebPushService pushService,
    ILogger<DueBillNotificationWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var sent = await pushService.CheckAndNotifyDueBillsAsync(stoppingToken);
                if (sent > 0)
                {
                    logger.LogInformation("Sent due-bill push notifications to {Count} phone(s).", sent);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error checking due bills for push notifications.");
            }

            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        }
    }
}
