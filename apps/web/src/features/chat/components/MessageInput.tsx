import { useState, type FormEvent, type KeyboardEvent } from "react";
import type { Message } from "../messages.api";

interface Props {
  onSend: (content: string) => void;
  onTyping: (isTyping: boolean) => void;
  disabled?: boolean;
  error?: string | null;
  replyingTo: Message | null;
  onCancelReply: () => void;
}

export function MessageInput({
  onSend,
  disabled,
  onTyping,
  error,
  replyingTo,
  onCancelReply,
}: Props) {
  const [content, setContent] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = content.trim();

    if (!message || disabled) return;

    onTyping(false);
    onSend(message);
    setContent("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 border-t border-[#eeede9] bg-white px-3 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-7 sm:py-4"
    >
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border-r-[3px] border-[#2450d5] bg-[#f7f8fc] p-2.5 sm:mb-3 sm:p-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#2450d5]">
              پاسخ به {replyingTo.sender.displayName}
            </p>

            <p
              dir="auto"
              className="mt-1 truncate text-xs text-slate-500 sm:text-sm"
            >
              {replyingTo.deletedAt
                ? "این پیام حذف شده است."
                : replyingTo.content}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancelReply}
            className="shrink-0 rounded-lg px-2 py-2 text-xs text-red-500 transition hover:bg-red-50 sm:px-3"
          >
            لغو
          </button>
        </div>
      )}

      {error && (
        <p className="mb-2 text-xs text-red-500">
          {error}
        </p>
      )}

      <div className="flex items-end gap-2 rounded-2xl border border-[#e9e8e3] bg-[#f8f8f6] p-1.5 transition focus-within:border-blue-300 focus-within:bg-white sm:gap-3 sm:p-2">
        <textarea
          dir="auto"
          value={content}
          onChange={(event) => {
            setContent(event.target.value);
            onTyping(event.target.value.trim().length > 0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="پیامت رو بنویس..."
          maxLength={5000}
          disabled={disabled}
          rows={1}
          className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 disabled:opacity-50 sm:px-3"
        />

        <button
          type="submit"
          disabled={!content.trim() || disabled}
          aria-label="ارسال پیام"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2450d5] text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40 sm:h-11 sm:w-11"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-5 w-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"
            />
          </svg>
        </button>
      </div>

      <div className="flex items-center justify-between px-2 pt-2">
        <span className="text-[10px] text-slate-400">
          <span className="hidden sm:inline">
            Enter برای ارسال · Shift + Enter برای خط جدید
          </span>
          <span className="sm:hidden">
            برای ارسال Enter بزنید
          </span>
        </span>

        {content.length > 4500 && (
          <span className="text-[10px] text-slate-400">
            {content.length}/5000
          </span>
        )}
      </div>
    </form>
  );
}