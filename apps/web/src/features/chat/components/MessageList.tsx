import { Fragment, useState } from "react";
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

function getDayLabel(value: string) {
  const date = new Date(value);
  const now = new Date();

  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const day = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const diffDays = Math.round((today - day) / 86_400_000);

  if (diffDays === 0) return "امروز";
  if (diffDays === 1) return "دیروز";

  return date.toLocaleDateString("fa-IR", {
    month: "long",
    day: "numeric",
  });
}

function CheckIcon({ double, className }: { double: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      className={`h-3.5 w-3.5 ${className ?? ""}`}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d={double ? "m2 12.5 4 4L13 9M9.5 15l1.5 1.5L21 6" : "m5 12.5 4.5 4.5L19 7"}
      />
    </svg>
  );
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

  function getReadInfo(message: Message) {
    const recipients = members.filter(
      (member) => member.userId !== message.senderId
    );

    const readUserIds = new Set(
      message.reads.map((read) => read.userId)
    );

    const readCount = recipients.filter((member) =>
      readUserIds.has(member.userId)
    ).length;

    return {
      readCount,
      recipientsCount: recipients.length,
    };
  }

  if (messages.length === 0) {
    return (
      <div className="chat-canvas flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] text-white shadow-lg shadow-emerald-600/25">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            className="h-8 w-8"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.4-5.7A8.5 8.5 0 1 1 21 12Z"
            />
          </svg>
        </div>

        <p className="text-sm font-bold text-slate-700">
          هنوز پیامی اینجا نیست
        </p>
        <p className="text-xs text-slate-400">
          اولین پیام را بفرست تا گفتگو شروع شود.
        </p>
      </div>
    );
  }

  return (
    <div className="chat-canvas flex flex-1 flex-col-reverse gap-2.5 overflow-y-auto px-3 py-4 sm:gap-3.5 sm:px-8 sm:py-6">
      {messages.map((message, index) => {
        const isMine = message.senderId === currentUserId;
        const isEditing = editingMessageId === message.id;
        const isDeleted = Boolean(message.deletedAt);
        const showSenderName =
          conversationType === "GROUP" && !isMine;

        const olderMessage = messages[index + 1];
        const showDayLabel =
          !olderMessage ||
          new Date(olderMessage.createdAt).toDateString() !==
            new Date(message.createdAt).toDateString();

        const { readCount, recipientsCount } = getReadInfo(message);

        return (
          <Fragment key={message.id}>
            <div
              className={`flex w-full ${isMine ? "justify-start" : "justify-end"}`}
            >
              <div className="group min-w-0 max-w-[92%] sm:max-w-[72%]">
                <div
                  className={`min-w-0 rounded-[20px] px-3.5 py-2.5 text-sm sm:px-4 sm:py-3 ${
                    isMine
                      ? "rounded-tr-[6px] bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] text-white shadow-[0_8px_20px_-10px_rgba(11,122,68,0.65)]"
                      : "rounded-tl-[6px] border border-[#e4eae6] bg-white text-slate-800 shadow-[0_6px_16px_-12px_rgba(15,23,42,0.35)]"
                  }`}
                >
                  {showSenderName && (
                    <p className="mb-1 text-xs font-bold text-[#0b8a52]">
                      {message.sender.displayName}
                    </p>
                  )}

                  {!isDeleted && message.replyTo && (
                    <div
                      className={`mb-2 rounded-xl border-r-[3px] p-2.5 text-xs sm:mb-3 ${
                        isMine
                          ? "border-white/60 bg-white/15"
                          : "border-[#1ca35c] bg-[#f3f7f4]"
                      }`}
                    >
                      <p className="mb-1 font-bold">
                        {message.replyTo.sender.displayName}
                      </p>

                      <p dir="auto" className="break-words opacity-80">
                        {message.replyTo.content ||
                          (message.replyTo.imageUrl
                            ? "عکس"
                            : message.replyTo.audioUrl
                              ? "پیام صوتی"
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
                        className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/15"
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
                          className="rounded-lg px-3 py-1.5 text-xs text-white/85 transition hover:bg-white/10"
                        >
                          انصراف
                        </button>

                        <button
                          type="button"
                          disabled={!editedContent.trim()}
                          onClick={() => handleEdit(message.id)}
                          className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#0b7a44] transition hover:bg-emerald-50 disabled:opacity-50"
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
                          className="mb-1.5 block overflow-hidden rounded-2xl"
                        >
                          <img
                            src={resolveMediaUrl(message.imageUrl) ?? undefined}
                            alt="عکس"
                            loading="lazy"
                            className="max-h-80 w-auto max-w-full object-contain transition duration-300 hover:scale-[1.02]"
                          />
                        </a>
                      )}

                      {message.audioUrl && (
                        <div
                          className={`mb-1.5 rounded-2xl p-1 ${
                            isMine ? "bg-white/15" : "bg-[#f1f5f2]"
                          }`}
                        >
                          <audio
                            controls
                            src={resolveMediaUrl(message.audioUrl) ?? undefined}
                            className="h-10 w-60 max-w-full rounded-xl"
                          />
                        </div>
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
                    className={`mt-1.5 flex flex-wrap items-center justify-end gap-1.5 text-[10px] ${
                      isMine ? "text-white/75" : "text-slate-400"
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
                      conversationType === "DIRECT" ? (
                        <CheckIcon
                          double={readCount > 0}
                          className={readCount > 0 ? "text-sky-200" : "text-white/75"}
                        />
                      ) : (
                        <span>
                          خوانده شده توسط {readCount} از {recipientsCount} نفر
                        </span>
                      )
                    )}
                  </div>
                </div>

                {!isDeleted && !isEditing && (
                  <div
                    className={`mt-1.5 flex w-fit flex-wrap gap-1 rounded-full border border-[#e4eae6] bg-white/95 px-1.5 py-0.5 text-[11px] text-slate-500 shadow-sm backdrop-blur transition sm:opacity-0 sm:group-hover:opacity-100 ${
                      isMine ? "justify-start" : "justify-end"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onReply(message)}
                      className="rounded-full px-2.5 py-1 transition hover:bg-emerald-50 hover:text-emerald-700"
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
                            className="rounded-full px-2.5 py-1 transition hover:bg-emerald-50 hover:text-emerald-700"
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
                          className="rounded-full px-2.5 py-1 transition hover:bg-red-50 hover:text-red-600"
                        >
                          حذف
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {showDayLabel && (
              <div className="flex justify-center py-1">
                <span className="rounded-full border border-[#e4eae6] bg-white/80 px-3 py-1 text-[10px] font-medium text-slate-500 shadow-sm backdrop-blur">
                  {getDayLabel(message.createdAt)}
                </span>
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
