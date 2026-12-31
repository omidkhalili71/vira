import { useMemo, useRef, useState } from "react";
import type { Conversation } from "../chat.api";
import { ProfileModal } from "../../auth/components/ProfileModal";
import Setting from "../../../assets/images/settings.svg"
import { useLogout } from "../../auth/auth.hooks";
import { resolveMediaUrl } from "../../../lib/api";

interface Props {
  conversations: Conversation[];
  currentUserId: string;
  selectedId: string | null;
  onSelect: (conversation: Conversation) => void;
  onNewConversation: () => void;
  onlineUserIds: string[];
  lastSeen: Record<string, string>;
  onNewGroup: () => void;
}

const avatarColors = [
  "from-emerald-100 to-teal-100 text-emerald-700",
  "from-sky-100 to-blue-100 text-sky-700",
  "from-violet-100 to-purple-100 text-violet-700",
  "from-amber-100 to-orange-100 text-amber-700",
  "from-rose-100 to-pink-100 text-rose-700",
];

export function ConversationList({
  conversations,
  currentUserId,
  selectedId,
  onSelect,
  onNewConversation,
  onlineUserIds,
  lastSeen,
  onNewGroup,
}: Props) {
  const [search, setSearch] = useState("");
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const logout = useLogout();


  function getConversationName(conversation: Conversation) {
    if (conversation.type === "GROUP") {
      return conversation.title ?? "گروه بدون نام";
    }

    const otherMember = conversation.members.find(
      (member) => member.userId !== currentUserId
    );

    return otherMember?.user.displayName ?? "کاربر";
  }

  function getLastMessageTime(value: string) {
    const date = new Date(value);
    const now = new Date();

    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    return date.toLocaleDateString("fa-IR", {
      month: "short",
      day: "numeric",
    });
  }

  function getLastSeen(value: string | null) {
    if (!value) return "هنوز بازدیدی ثبت نشده";

    return new Date(value).toLocaleDateString("fa-IR");
  }

  const filteredConversations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    if (!normalizedSearch) return conversations;

    return conversations.filter((conversation) =>
      getConversationName(conversation)
        .toLowerCase()
        .includes(normalizedSearch)
    );
  }, [conversations, search, getConversationName]);

  return (
    <aside
      className={`
        ${selectedId ? "hidden md:flex" : "flex"}
        h-full min-h-0 w-full flex-col border-l border-[#e6ece8] bg-white
        md:w-[340px] md:shrink-0
      `}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-800 sm:text-2xl">
            پیام‌ها
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            گفتگوهای شما
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNewConversation}
            title="گفتگوی جدید"
            aria-label="ایجاد گفتگوی جدید"
            className="
              fixed bottom-6 left-5 z-20
              flex h-14 w-14 items-center justify-center
              rounded-full bg-gradient-to-br from-[#1ca35c] to-[#0b7a44]
              text-2xl text-white shadow-xl shadow-emerald-700/30
              transition hover:brightness-110 active:scale-95
              md:static md:h-10 md:w-10 md:rounded-2xl md:pt-1
            "
          >
            +
          </button>

          <button
            type="button"
            onClick={onNewGroup}
            title="گروه جدید"
            aria-label="ایجاد گروه جدید"
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f1f5f3] text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m16-13a4 4 0 0 1 0 8m4 5v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"
              />
            </svg>
          </button>
          <div ref={settingsRef} className="block sm:hidden relative">
            <button
              type="button"
              onClick={() => setIsSettingsOpen((prev) => !prev)}
              aria-label="تنظیمات"
              title="تنظیمات"
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-slate-600 transition hover:bg-[#f1f5f3] cursor-pointer"
            >
              <img src={Setting} alt="" width={20} />
            </button>

            {isSettingsOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-2xl border border-slate-100 bg-white p-1.5 shadow-xl shadow-slate-900/10">
                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(false);
                    setIsProfileOpen(true);
                  }}
                  className="w-full rounded-xl px-3 py-2.5 text-right text-sm text-slate-700 transition hover:bg-[#f1f5f3] cursor-pointer"
                >
                  پروفایل
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(false);
                    logout();
                  }}
                  className="w-full rounded-xl px-3 py-2.5 text-right text-sm text-red-500 transition hover:bg-red-50 cursor-pointer"
                >
                  خروج از حساب
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="shrink-0 px-3 pb-3 sm:px-4 sm:pb-4">
        <div className="relative">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          >
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m20 20-3.5-3.5" />
          </svg>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جستجوی گفتگو"
            className="h-11 w-full rounded-2xl border border-transparent bg-[#f1f5f3] pr-10 pl-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-200 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
          />
        </div>
      </div>

      {/* Conversation items */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {filteredConversations.map((conversation, index) => {
          const name = getConversationName(conversation);
          const lastMessage = conversation?.messages?.[0];
          const unreadCount = conversation._count?.messages ?? 0;

          const otherMember = conversation.members.find(
            (member) => member.userId !== currentUserId
          );

          const isOnline =
            conversation.type === "DIRECT" && otherMember
              ? onlineUserIds.includes(otherMember.userId)
              : false;

          const lastSeenAt = otherMember
            ? lastSeen[otherMember.userId] ??
            otherMember.user.lastSeenAt
            : null;

          const avatarColor =
            avatarColors[index % avatarColors.length];

          const avatarUrl =
            conversation.type === "DIRECT"
              ? resolveMediaUrl(otherMember?.user.avatarUrl)
              : null;

          const isSelected = selectedId === conversation.id;

          return (
            <button
              key={conversation.id}
              type="button"
              onClick={() => onSelect(conversation)}
              className={`
                mb-0.5 flex w-full items-center gap-3 rounded-2xl
                px-2.5 py-3 text-right transition sm:px-3
                ${isSelected
                  ? "bg-gradient-to-l from-[#eaf7f0] to-[#f3fbf6] ring-1 ring-emerald-100"
                  : "hover:bg-[#f5f8f6] active:bg-[#eef3f0]"
                }
              `}
            >
              {/* Avatar */}
              <div className="relative h-12 w-12 shrink-0">
                <div
                  className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br text-lg font-bold ring-2 ring-white ${avatarColor}`}
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    name.charAt(0)
                  )}
                </div>

                {isOnline && (
                  <span className="absolute bottom-0 left-0 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500 shadow-sm" />
                )}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`truncate text-sm text-slate-800 ${
                      unreadCount > 0 ? "font-extrabold" : "font-bold"
                    }`}
                  >
                    {name}
                  </p>

                  <span
                    className={`shrink-0 text-[10px] sm:text-[11px] ${
                      unreadCount > 0
                        ? "font-semibold text-emerald-600"
                        : "text-slate-400"
                    }`}
                  >
                    {lastMessage
                      ? getLastMessageTime(lastMessage.createdAt)
                      : getLastSeen(lastSeenAt)}
                  </span>
                </div>

                <div className="mt-1 flex items-center justify-between gap-2">
                  <p
                    className={`truncate text-xs ${
                      unreadCount > 0
                        ? "font-medium text-slate-600"
                        : "text-slate-400"
                    }`}
                  >
                    {lastMessage
                      ? lastMessage.content ||
                      (lastMessage.imageUrl
                        ? "عکس"
                        : lastMessage.audioUrl
                          ? "پیام صوتی"
                          : "")
                      : isOnline
                        ? "آنلاین"
                        : "هنوز پیامی ارسال نشده"}
                  </p>

                  {unreadCount > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] px-1.5 text-[10px] font-bold text-white shadow-sm shadow-emerald-700/30">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}

        {filteredConversations.length === 0 && (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f5f3] text-slate-400">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-6 w-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.4-5.7A8.5 8.5 0 1 1 21 12Z"
                />
              </svg>
            </div>

            <p className="text-sm text-slate-400">
              {search
                ? "گفتگویی با این نام پیدا نشد."
                : "هنوز گفتگویی ندارید."}
            </p>
          </div>
        )}
      </div>
      {isProfileOpen && (
        <ProfileModal onClose={() => setIsProfileOpen(false)} />
      )}
    </aside>
  );
}
