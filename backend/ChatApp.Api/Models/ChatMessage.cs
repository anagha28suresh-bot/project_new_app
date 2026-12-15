namespace ChatApp.Api.Models;

public sealed class ChatMessage
{
    public long Id { get; set; }
    public required string DisplayName { get; set; }
    public required string Content { get; set; }
    public DateTimeOffset SentAt { get; set; }
}
