
import { useState } from "react";
import type { Message } from "../messages.api";
import { resolveMediaUrl } from "../../../lib/api";

interface Props {
  messages: Message[];
  currentUserId: string;
  members: {
    userId: string;
  }[];
  conversationType: "DIRECT" | "GROUP";
  onEdit: (messageId: string, content: string) => void;
  onDelete: (messageId: string) => void;
  onReply: (message: Message) => void;
}

export function MessageList({
  messages,
  currentUserId,
  members,
  conversationType,
  onEdit,
  onDelete,
  onReply,
}: Props) {
  const [editingMessageId, setEditingMessageId] =
    useState<string | null>(null);

  const [editedContent, setEditedContent] = useState("");

  function handleEdit(messageId: string) {
    const content = editedContent.trim();

    if (!content) return;

    onEdit(messageId, content);
    setEditingMessageId(null);
    setEditedContent("");
  }

  function getReadStatus(message: Message) {
    const recipients = members.filter(
      (member) => member.userId !== message.senderId
    );

    const readUserIds = new Set(
      message.reads.map((read) => read.userId)
    );

    const readCount = recipients.filter((member) =>
      readUserIds.has(member.userId)
    ).length;

    if (conversationType === "DIRECT") {
      return readCount > 0 ? "✔✔" : "✔";
    }

    return `خوانده شده توسط ${readCount} از ${recipients.length} نفر`;
  }

  return (
    <div className="flex flex-1 flex-col-reverse gap-3 overflow-y-auto bg-[#f7f6f3] px-3 py-4 sm:gap-5 sm:px-8 sm:py-6">
      {messages.map((message) => {
        const isMine = message.senderId === currentUserId;
        const isEditing = editingMessageId === message.id;
        const isDeleted = Boolean(message.deletedAt);
        const showSenderName =
          conversationType === "GROUP" && !isMine;

        return (
          <div
            key={message.id}
            className={`flex w-full ${isMine ? "justify-start" : "justify-end"
              }`}
          >
            <div className="group min-w-0 max-w-[90%] sm:max-w-[70%]">
              <div
                className={`min-w-0 rounded-2xl px-3 py-2.5 shadow-sm sm:px-4 sm:py-3 ${isMine
                  ? "rounded-tr-md bg-[#267e14] text-white"
                  : "rounded-tl-md border border-[#e8e6e0] bg-white text-[#292929]"
                  }`}
              >
                {showSenderName && (
                  <p className="mb-1 text-xs font-semibold text-[#267e14]">
                    {message.sender.displayName}
                  </p>
                )}
                {!isDeleted && message.replyTo && (
                  <div
                    className={`mb-2 rounded-lg border-r-[3px] p-2.5 text-xs sm:mb-3 ${isMine
                      ? "border-white/60 bg-white/10"
                      : "border-[#267e14] bg-[#f5f5f5]"
                      }`}
                  >
                    <p className="mb-1 font-semibold">
                      {message.replyTo.sender.displayName}
                    </p>

                    <p dir="auto" className="break-words opacity-75">
                      {message.replyTo.content ||
                        (message.replyTo.imageUrl
                          ? "عکس"
                          : "این پیام حذف شده است.")}
                    </p>
                  </div>
                )}

                {isDeleted ? (
                  <p className="text-sm italic opacity-60">
                    این پیام حذف شده است.
                  </p>
                ) : isEditing ? (
                  <div className="min-w-0 space-y-2">
                    <textarea
                      dir="auto"
                      value={editedContent}
                      onChange={(event) =>
                        setEditedContent(event.target.value)
                      }
                      className="w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none focus:border-indigo-400"
                      rows={3}
                      autoFocus
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMessageId(null);
                          setEditedContent("");
                        }}
                        className="rounded-lg px-3 py-1.5 text-xs text-white/80 transition hover:bg-white/10"
                      >
                        انصراف
                      </button>

                      <button
                        type="button"
                        disabled={!editedContent.trim()}
                        onClick={() => handleEdit(message.id)}
                        className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#267e14] transition hover:bg-slate-100 disabled:opacity-50"
                      >
                        ذخیره
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {message.imageUrl && (
                      <a
                        href={resolveMediaUrl(message.imageUrl) ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="mb-1.5 block"
                      >
                        <img
                          src={resolveMediaUrl(message.imageUrl) ?? undefined}
                          alt="عکس"
                          loading="lazy"
                          className="max-h-80 w-auto max-w-full rounded-xl object-contain"
                        />
                      </a>
                    )}

                    {message.content && (
                      <p
                        dir="auto"
                        className="whitespace-pre-wrap break-words text-sm leading-7 [overflow-wrap:anywhere]"
                      >
                        {message.content}
                      </p>
                    )}

                    {message.editedAt && (
                      <span className="mt-1 block text-[10px] opacity-60">
                        ویرایش‌شده
                      </span>
                    )}
                  </>
                )}

                <div
                  className={`mt-2 flex flex-wrap items-center justify-end gap-2 text-[10px] ${isMine ? "text-white/70" : "text-slate-400"
                    }`}
                >
                  <span>
                    {new Date(message.createdAt).toLocaleTimeString(
                      "fa-IR",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}
                  </span>

                  {isMine && !isDeleted && (
                    <span>{getReadStatus(message)}</span>
                  )}
                </div>
              </div>

              {!isDeleted && !isEditing && (
                <div
                  className={`mt-1 flex flex-wrap gap-3 px-1 text-xs opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 ${isMine ? "justify-start" : "justify-end"
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => onReply(message)}
                    className="py-1 text-slate-500 transition hover:text-indigo-600"
                  >
                    پاسخ
                  </button>

                  {isMine && (
                    <>
                      {message.content && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMessageId(message.id);
                            setEditedContent(message.content);
                          }}
                          className="py-1 text-slate-500 transition hover:text-indigo-600"
                        >
                          ویرایش
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              "از حذف این پیام مطمئنی؟"
                            )
                          ) {
                            onDelete(message.id);
                          }
                        }}
                        className="py-1 text-slate-500 transition hover:text-red-600"
                      >
                        حذف
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
