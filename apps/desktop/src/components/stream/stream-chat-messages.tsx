import type { ChatMessage } from "@/lib/stream-overlay/chat-check";

/** The latest chat messages from a test, with the commands the overlay reads highlighted. */
export const StreamChatMessages = ({ messages }: { messages: ChatMessage[] }) =>
  messages.length === 0 ? null : (
    <ul className='space-y-0.5 rounded-md bg-muted/50 px-3 py-2'>
      {messages.map((message) => (
        <li className='truncate' key={message.id}>
          <span className='font-medium'>{message.user}</span>
          {": "}
          <span
            className={
              message.command
                ? "font-semibold text-primary"
                : "text-muted-foreground"
            }>
            {message.text}
          </span>
        </li>
      ))}
    </ul>
  );
