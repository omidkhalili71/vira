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
  "bg-blue-100 text-blue-700",
  "bg-orange-100 text-orange-700",
  "bg-green-100 text-green-700",
  "bg-purple-100 text-purple-700",
  "bg-amber-100 text-amber-700",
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
        h-full min-h-0 w-full flex-col border-l border-slate-200 bg-white
        md:w-[320px] md:shrink-0
      `}
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6">
        <div>
          <h1 className="text-xl font-bold text-[#242424] sm:text-2xl">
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
              rounded-full bg-[#267e14]
              text-2xl text-white shadow-lg
              transition hover:bg-blue-700 active:scale-95
              md:static md:h-10 md:w-10 md:rounded-xl pt-1.5
            "
          >
            +
          </button>

          <button
            type="button"
            onClick={onNewGroup}
            title="گروه جدید"
            aria-label="ایجاد گروه جدید"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 active:scale-95"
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
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 cursor-pointer"
            >
              <img src={Setting} alt="" width={20} />
            </button>

            {isSettingsOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(false);
                    setIsProfileOpen(true);
                  }}
                  className="w-full px-4 py-3 text-right text-sm text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                >
                  پروفایل
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(false);
                    logout();
                  }}
                  className="w-full px-4 py-3 text-right text-sm text-red-500 transition hover:bg-red-50 cursor-pointer"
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
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="جستجوی گفتگو"
            className="h-11 w-full rounded-xl border border-transparent bg-[#f1f0ec] px-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-200 focus:bg-white"
          />
        </div>
      </div>

      {/* Conversation items */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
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

          return (
            <button
              key={conversation.id}
              type="button"
              onClick={() => onSelect(conversation)}
              className={`
                flex w-full items-center gap-3 border-b border-slate-100
                px-3 py-3.5 text-right transition sm:px-4 sm:py-4
                ${selectedId === conversation.id
                  ? "bg-[#f2f4fb]"
                  : "hover:bg-slate-50 active:bg-slate-100"
                }
              `}
            >
              {/* Avatar */}
              <div
                className={`relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-lg font-semibold ${avatarColor}`}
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

                {isOnline && (
                  <span className="absolute bottom-0 left-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
                )}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-[#292929]">
                    {name}
                  </p>

                  <span className="shrink-0 text-[10px] text-slate-400 sm:text-[11px]">
                    {lastMessage
                      ? getLastMessageTime(lastMessage.createdAt)
                      : getLastSeen(lastSeenAt)}
                  </span>
                </div>

                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-slate-500">
                    {lastMessage
                      ? lastMessage.content ||
                      (lastMessage.imageUrl ? "عکس" : "")
                      : isOnline
                        ? "آنلاین"
                        : "هنوز پیامی ارسال نشده"}
                  </p>

                  {unreadCount > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#267e14] px-1.5 text-[10px] font-semibold text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}

        {filteredConversations.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-slate-400">
            {search
              ? "گفتگویی با این نام پیدا نشد."
              : "هنوز گفتگویی ندارید."}
          </p>
        )}
      </div>
      {isProfileOpen && (
        <ProfileModal onClose={() => setIsProfileOpen(false)} />
      )}
    </aside>
  );
}