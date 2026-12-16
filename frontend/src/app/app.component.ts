import { NgFor, NgIf, DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState
} from '@microsoft/signalr';

interface ChatMessage {
  id: number;
  displayName: string;
  content: string;
  sentAt: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [DatePipe, FormsModule, NgFor, NgIf],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  @ViewChild('messageList') private messageList?: ElementRef<HTMLElement>;

  displayName = localStorage.getItem('chat-display-name') ?? '';
  draft = '';
  messages: ChatMessage[] = [];
  typingUsers: string[] = [];
  connected = false;
  connecting = false;
  error = '';

  private connection?: HubConnection;
  private typingStopTimeout?: ReturnType<typeof setTimeout>;
  private readonly remoteTypingTimeouts = new Map<string, ReturnType<typeof setTimeout>>();
  private hasSentTyping = false;

  constructor(private readonly changeDetector: ChangeDetectorRef) {}

  async join(): Promise<void> {
    const name = this.displayName.trim();
    if (!name || this.connecting) {
      return;
    }

    this.error = '';
    this.connecting = true;
    this.displayName = name;
    localStorage.setItem('chat-display-name', name);

    const connection = new HubConnectionBuilder()
      .withUrl('http://localhost:5100/chatHub')
      .withAutomaticReconnect()
      .build();

    connection.on('HistoryLoaded', (history: ChatMessage[]) => {
      this.messages = history;
      this.scrollToLatest();
      this.changeDetector.markForCheck();
    });
    connection.on('ReceiveMessage', (message: ChatMessage) => {
      this.messages = [...this.messages, message];
      this.scrollToLatest();
      this.changeDetector.markForCheck();
    });
    connection.on('UserTyping', (name: string, isTyping: boolean) => {
      if (name !== this.displayName) {
        this.updateTypingUser(name, isTyping);
      }
    });
    connection.onreconnecting(() => {
      this.connected = false;
      this.changeDetector.markForCheck();
    });
    connection.onreconnected(() => {
      this.connected = true;
      this.changeDetector.markForCheck();
    });
    connection.onclose(() => {
      this.connected = false;
      this.changeDetector.markForCheck();
    });

    this.connection = connection;
    try {
      await connection.start();
      this.connected = true;
      this.changeDetector.markForCheck();
    } catch {
      this.error = 'Could not connect. Check that the chat API and database are running.';
      this.connection = undefined;
      this.changeDetector.markForCheck();
    } finally {
      this.connecting = false;
      this.changeDetector.markForCheck();
    }
  }

  async sendMessage(): Promise<void> {
    const content = this.draft.trim();
    if (!content || !this.connection || this.connection.state !== HubConnectionState.Connected) {
      return;
    }

    this.error = '';
    try {
      await this.connection.invoke('SendMessage', this.displayName, content);
      this.draft = '';
      this.stopTyping();
      this.changeDetector.markForCheck();
    } catch {
      this.error = 'Your message could not be sent. Please try again.';
      this.changeDetector.markForCheck();
    }
  }

  async leave(): Promise<void> {
    const connection = this.connection;
    this.stopTyping();
    this.connection = undefined;
    this.connected = false;
    this.messages = [];
    this.clearTypingUsers();
    this.changeDetector.markForCheck();
    if (connection) {
      await connection.stop();
    }
  }

  addEmoji(emoji: string): void {
    this.draft += emoji;
    this.onDraftChanged();
  }

  onDraftChanged(): void {
    if (!this.draft.trim()) {
      this.stopTyping();
      return;
    }

    if (!this.connection || this.connection.state !== HubConnectionState.Connected) {
      return;
    }

    if (!this.hasSentTyping) {
      this.hasSentTyping = true;
      void this.sendTypingStatus(true);
    }

    if (this.typingStopTimeout) {
      clearTimeout(this.typingStopTimeout);
    }
    this.typingStopTimeout = setTimeout(() => this.stopTyping(), 1200);
  }

  private async sendTypingStatus(isTyping: boolean): Promise<void> {
    if (!this.connection || this.connection.state !== HubConnectionState.Connected) {
      return;
    }

    try {
      await this.connection.invoke('SetTyping', this.displayName, isTyping);
    } catch {
      this.error = 'Could not update your typing status.';
      this.changeDetector.markForCheck();
    }
  }

  private stopTyping(): void {
    if (this.typingStopTimeout) {
      clearTimeout(this.typingStopTimeout);
      this.typingStopTimeout = undefined;
    }

    if (this.hasSentTyping) {
      this.hasSentTyping = false;
      void this.sendTypingStatus(false);
    }
  }

  private updateTypingUser(name: string, isTyping: boolean): void {
    const existingTimeout = this.remoteTypingTimeouts.get(name);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      this.remoteTypingTimeouts.delete(name);
    }

    if (isTyping) {
      if (!this.typingUsers.includes(name)) {
        this.typingUsers = [...this.typingUsers, name];
      }
      this.remoteTypingTimeouts.set(name, setTimeout(() => this.updateTypingUser(name, false), 3000));
    } else {
      this.typingUsers = this.typingUsers.filter(user => user !== name);
    }

    this.changeDetector.markForCheck();
  }

  private clearTypingUsers(): void {
    for (const timeout of this.remoteTypingTimeouts.values()) {
      clearTimeout(timeout);
    }
    this.remoteTypingTimeouts.clear();
    this.typingUsers = [];
  }

  private scrollToLatest(): void {
    setTimeout(() => {
      const element = this.messageList?.nativeElement;
      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    });
  }
}
