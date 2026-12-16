using ChatApp.Api.Data;
using ChatApp.Api.Models;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace ChatApp.Api.Hubs;

public sealed class ChatHub(ChatDbContext db) : Hub
{
    private const int RecentMessageCount = 50;

    public override async Task OnConnectedAsync()
    {
        var recentMessages = await db.Messages
            .AsNoTracking()
            .OrderByDescending(message => message.Id)
            .Take(RecentMessageCount)
            .ToListAsync();

        recentMessages.Reverse();
        await Clients.Caller.SendAsync("HistoryLoaded", recentMessages.Select(ToDto));
        await base.OnConnectedAsync();
    }

    public async Task SetTyping(string displayName, bool isTyping)
    {
        var name = displayName?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 40)
        {
            throw new HubException("Display names must be between 1 and 40 characters.");
        }

        await Clients.Others.SendAsync("UserTyping", name, isTyping);
    }

    public async Task SendMessage(string displayName, string content)
    {
        var name = displayName?.Trim();
        var text = content?.Trim();

        if (string.IsNullOrWhiteSpace(name) || name.Length > 40)
        {
            throw new HubException("Display names must be between 1 and 40 characters.");
        }

        if (string.IsNullOrWhiteSpace(text) || text.Length > 1000)
        {
            throw new HubException("Messages must be between 1 and 1000 characters.");
        }

        var message = new ChatMessage
        {
            DisplayName = name,
            Content = text,
            SentAt = DateTimeOffset.UtcNow
        };

        db.Messages.Add(message);
        await db.SaveChangesAsync();
        await Clients.All.SendAsync("ReceiveMessage", ToDto(message));
    }

    private static ChatMessageDto ToDto(ChatMessage message) =>
        new(message.Id, message.DisplayName, message.Content, message.SentAt);
}
