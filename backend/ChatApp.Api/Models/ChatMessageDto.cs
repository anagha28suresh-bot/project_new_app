namespace ChatApp.Api.Models;

public sealed record ChatMessageDto(long Id, string DisplayName, string Content, DateTimeOffset SentAt);
