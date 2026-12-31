import { useState, useEffect, useRef } from "react";

import { useConversations, useHideDirectConversation } from "../chat.hooks";
import { useAuthStore } from "../../auth/auth.store";
import { useLogout } from "../../auth/auth.hooks";

import { ConversationList } from "../components/ConversationList";
import type { Conversation, ConversationsResponse } from "../chat.api";

import { useMessages } from "../chat.hooks";
import { MessageList } from "../components/MessageList";

import { useQueryClient } from "@tanstack/react-query";

import { getSocket } from "../../../lib/socket";
import type {
    Message,
    MessagesResponse,
} from "../messages.api";
import { MessageInput } from "../components/MessageInput";
import { NewConversationModal } from "../components/NewConversationModal";
import { NewGroupModal } from "../components/NewGroupModal";
import { usePresenceStore } from "../presence.store";
import { GroupMembers } from "../components/GroupMembers";
import { ProfileModal } from "../../auth/components/ProfileModal";
import { resolveMediaUrl } from "../../../lib/api";

import Setting from "../../../assets/images/settings.svg"

export function ChatPage() {
    const [selectedConversation, setSelectedConversation] =
        useState<Conversation | null>(null);

    const user = useAuthStore((state) => state.user);
    const [isNewConversationOpen, setIsNewConversationOpen] = useState(false);
    const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);
    const [isGroupMembersOpen, setIsGroupMembersOpen] = useState(false);
    const logout = useLogout();
    const setOnline = usePresenceStore((state) => state.setOnline);
    const setOffline = usePresenceStore((state) => state.setOffline);
    const hideDirectMutation = useHideDirectConversation();
    const lastSeen = usePresenceStore((state) => state.lastSeen);
    const onlineUserIds = usePresenceStore(
        (state) => state.onlineUserIds
    );
    const [typingUsers, setTypingUsers] = useState<string[]>([]);

    const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isTypingSent = useRef(false);
    const {
        data,
        isLoading,
        isError,
    } = useConversations();
    const conversations = data?.conversations ?? [];
    const {
        data: messagesData,
        isLoading: messagesLoading,
    } = useMessages(selectedConversation?.id ?? null);

    const queryClient = useQueryClient();
    const [sendError, setSendError] = useState<string | null>(null);
    const [replyingTo, setReplyingTo] = useState<Message | null>(null);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const settingsRef = useRef<HTMLDivElement>(null);

    const conversationId = selectedConversation?.id ?? null;

    useEffect(() => {
        const socket = getSocket();

        if (!socket) return;

        const handleNewMessage = (message: Message) => {
            queryClient.setQueryData<MessagesResponse>(
                ["messages", message.conversationId],
                (oldData) => {
                    if (!oldData) return oldData;

                    if (oldData.messages.some((item) => item.id === message.id)) {
                        return oldData;
                    }

                    return {
                        ...oldData,
                        messages: [message, ...oldData.messages],
                    };
                }
            );

            let conversationFound = false;

            queryClient.setQueryData<ConversationsResponse>(
                ["conversations"],
                (oldData) => {
                    if (!oldData) return oldData;

                    const updatedConversations = oldData.conversations.map(
                        (conversation) => {
                            if (conversation.id !== message.conversationId) {
                                return conversation;
                            }

                            conversationFound = true;

                            return {
                                ...conversation,
                                updatedAt: message.createdAt,
                                messages: [message],
                                _count: {
                                    ...conversation._count,
                                    messages:
                                        conversation._count.messages +
                                        (message.senderId !== user?.id ? 1 : 0),
                                },
                            };
                        }
                    );

                    updatedConversations.sort(
                        (a, b) =>
                            new Date(b.updatedAt).getTime() -
                            new Date(a.updatedAt).getTime()
                    );

                    return {
                        ...oldData,
                        conversations: updatedConversations,
                    };
                }
            );

            // گفتگوی پنهان‌شده دوباره فعال شده است؛ لیست را از سرور بگیر.
            if (!conversationFound) {
                queryClient.invalidateQueries({
                    queryKey: ["conversations"],
                });
            }

            if (
                message.conversationId === conversationId &&
                message.senderId !== user?.id
            ) {
                socket.emit(
                    "mark_messages_read",
                    { conversationId },
                    (result: {
                        success: boolean;
                        error?: string;
                    }) => {
                        if (!result.success) {
                            console.error(
                                "Mark messages as read failed:",
                                result.error
                            );
                        }
                    }
                );
            }
        };

        const handleMessagesRead = (data: {
            conversationId: string;
            userId: string;
            messageIds: string[];
            readAt: string;
        }) => {
            if (data.userId === user?.id) {
                queryClient.setQueryData<ConversationsResponse>(
                    ["conversations"],
                    (oldData) => {
                        if (!oldData) return oldData;

                        return {
                            ...oldData,
                            conversations: oldData.conversations.map(
                                (conversation) => {
                                    if (conversation.id !== data.conversationId) {
                                        return conversation;
                                    }

                                    return {
                                        ...conversation,
                                        _count: {
                                            ...conversation._count,
                                            messages: Math.max(
                                                0,
                                                conversation._count.messages -
                                                data.messageIds.length
                                            ),
                                        },
                                    };
                                }
                            ),
                        };
                    }
                );
            }

            queryClient.setQueryData<MessagesResponse>(
                ["messages", data.conversationId],
                (oldData) => {
                    if (!oldData) return oldData;

                    return {
                        ...oldData,
                        messages: oldData.messages.map((message) => {
                            if (!data.messageIds.includes(message.id)) {
                                return message;
                            }

                            const alreadyRead = message.reads.some(
                                (read) => read.userId === data.userId
                            );

                            if (alreadyRead) return message;

                            return {
                                ...message,
                                reads: [
                                    ...message.reads,
                                    {
                                        userId: data.userId,
                                        readAt: data.readAt,
                                    },
                                ],
                            };
                        }),
                    };
                }
            );
        };

        const handleMessageUpdated = (message: Message) => {
            queryClient.setQueryData<MessagesResponse>(
                ["messages", message.conversationId],
                (oldData) => {
                    if (!oldData) return oldData;

                    return {
                        ...oldData,
                        messages: oldData.messages.map((item) =>
                            item.id === message.id ? message : item
                        ),
                    };
                }
            );

            queryClient.invalidateQueries({
                queryKey: ["conversations"],
            });
        };

        const handleMessageDeleted = (message: Message) => {
            queryClient.setQueryData<MessagesResponse>(
                ["messages", message.conversationId],
                (oldData) => {
                    if (!oldData) return oldData;

                    return {
                        ...oldData,
                        messages: oldData.messages.map((item) =>
                            item.id === message.id ? message : item
                        ),
                    };
                }
            );

            queryClient.invalidateQueries({
                queryKey: ["conversations"],
            });
        };

        // دریافت اطلاعیه اضافه شدن به گروه
        const handleConversationsUpdated = (data: {
            conversationId: string;
        }) => {
            console.log("New conversation membership:", data.conversationId);

            queryClient.invalidateQueries({
                queryKey: ["conversations"],
            });
        };

        socket.on("new_message", handleNewMessage);
        socket.on("message_updated", handleMessageUpdated);
        socket.on("message_deleted", handleMessageDeleted);
        socket.on("messages_read", handleMessagesRead);
        socket.on("conversations_updated", handleConversationsUpdated);

        return () => {
            socket.off("new_message", handleNewMessage);
            socket.off("message_updated", handleMessageUpdated);
            socket.off("message_deleted", handleMessageDeleted);
            socket.off("messages_read", handleMessagesRead);
            socket.off("conversations_updated", handleConversationsUpdated);
        };
    }, [queryClient, conversationId, user?.id]);


    function handleSendMessage(
        content: string,
        imageUrl?: string,
        audioUrl?: string
    ) {
        const socket = getSocket();

        if (!socket?.connected || !conversationId) {
            setSendError("اتصال به سرور برقرار نیست.");
            return;
        }

        setSendError(null);

        socket.emit(
            "send_message",
            {
                conversationId,
                content,
                imageUrl,
                audioUrl,
                replyToId: replyingTo?.id,
            },
            (result: {
                success: boolean;
                error?: string;
            }) => {
                if (!result.success) {
                    setSendError("ارسال پیام ناموفق بود.");
                    console.error("Send message failed:", result.error);
                    return;
                }

                setReplyingTo(null);
            }
        );
    }

    useEffect(() => {
        const socket = getSocket();

        if (!socket) return;

        const handleUserOnline = (data: { userId: string }) => {
            setOnline(data.userId);
        };

        const handleUserOffline = (data: {
            userId: string;
            lastSeenAt: string;
        }) => {
            setOffline(data.userId, data.lastSeenAt);
        };

        const handlePresenceSnapshot = (data: {
            userIds: string[];
        }) => {
            data.userIds.forEach((userId) => {
                setOnline(userId);
            });
        };

        socket.on("presence_snapshot", handlePresenceSnapshot);
        socket.on("user_online", handleUserOnline);
        socket.on("user_offline", handleUserOffline);

        return () => {
            socket.off("user_online", handleUserOnline);
            socket.off("user_offline", handleUserOffline);
            socket.off("presence_snapshot", handlePresenceSnapshot);
        };
    }, [setOnline, setOffline]);

    function handleTyping(isTyping: boolean) {
        const socket = getSocket();

        if (!socket?.connected || !conversationId) return;

        if (isTyping) {
            if (!isTypingSent.current) {
                socket.emit("start_typing", { conversationId });
                isTypingSent.current = true;
            }

            if (typingTimer.current) {
                clearTimeout(typingTimer.current);
            }

            typingTimer.current = setTimeout(() => {
                socket.emit("stop_typing", { conversationId });
                isTypingSent.current = false;
            }, 1200);
        } else {
            if (typingTimer.current) {
                clearTimeout(typingTimer.current);
                typingTimer.current = null;
            }

            if (isTypingSent.current) {
                socket.emit("stop_typing", { conversationId });
                isTypingSent.current = false;
            }
        }
    }

    useEffect(() => {
        const socket = getSocket();

        setTypingUsers([]);

        if (!socket || !conversationId) return;

        const handleUserTyping = (data: {
            conversationId: string;
            userId: string;
        }) => {
            if (data.conversationId !== conversationId) return;

            setTypingUsers((current) =>
                current.includes(data.userId)
                    ? current
                    : [...current, data.userId]
            );
        };

        const handleUserStoppedTyping = (data: {
            conversationId: string;
            userId: string;
        }) => {
            if (data.conversationId !== conversationId) return;

            setTypingUsers((current) =>
                current.filter((id) => id !== data.userId)
            );
        };

        socket.on("user_typing", handleUserTyping);
        socket.on("user_stopped_typing", handleUserStoppedTyping);

        return () => {
            socket.off("user_typing", handleUserTyping);
            socket.off("user_stopped_typing", handleUserStoppedTyping);
        };
    }, [conversationId]);

    useEffect(() => {
        const socket = getSocket();

        if (!socket?.connected || !conversationId) return;

        socket.emit(
            "mark_messages_read",
            { conversationId },
            (result: {
                success: boolean;
                error?: string;
            }) => {
                if (!result.success) {
                    console.error(
                        "Mark messages as read failed:",
                        result.error
                    );
                }
            }
        );
    }, [conversationId]);

    useEffect(() => {
        if (!isSettingsOpen) return;

        function handleOutsideClick(event: PointerEvent) {
            if (
                settingsRef.current &&
                !settingsRef.current.contains(event.target as Node)
            ) {
                setIsSettingsOpen(false);
            }
        }

        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsSettingsOpen(false);
            }
        }

        document.addEventListener("pointerdown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("pointerdown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isSettingsOpen]);

    const handleEditMessage = (
        messageId: string,
        content: string
    ) => {
        const socket = getSocket();

        if (!socket?.connected) {
            setSendError("اتصال به سرور برقرار نیست");
            return;
        }

        socket.emit(
            "edit_message",
            { messageId, content },
            (result: { success: boolean; error?: string }) => {
                if (!result.success) {
                    setSendError("ویرایش پیام انجام نشد");
                    return;
                }

                setSendError(null);
            }
        );
    };

    const handleDeleteMessage = (messageId: string) => {
        const socket = getSocket();

        if (!socket?.connected) {
            setSendError("اتصال به سرور برقرار نیست");
            return;
        }

        socket.emit(
            "delete_message",
            { messageId },
            (result: { success: boolean; error?: string }) => {
                if (!result.success) {
                    setSendError("حذف پیام انجام نشد");
                    return;
                }

                setSendError(null);
            }
        );
    };

    if (isLoading) {
        return <div className="p-8">در حال دریافت گفتگوها...</div>;
    }

    if (isError) {
        return <div className="p-8 text-red-500">خطا در دریافت گفتگوها</div>;
    }

    if (!user) return null;

    const selectedConversationName = selectedConversation
        ? selectedConversation.type === "GROUP"
            ? selectedConversation.title ?? "گروه بدون نام"
            : selectedConversation.members.find(
                (member) => member.userId !== user.id
            )?.user.displayName ?? "کاربر"
        : null;

    const selectedAvatarUrl =
        selectedConversation?.type === "DIRECT"
            ? resolveMediaUrl(
                selectedConversation.members.find(
                    (member) => member.userId !== user.id
                )?.user.avatarUrl
            )
            : null;

    const selectedOtherUserId =
        selectedConversation?.type === "DIRECT"
            ? selectedConversation.members.find(
                (member) => member.userId !== user.id
            )?.userId ?? ""
            : "";

    const isSelectedOnline = selectedOtherUserId
        ? onlineUserIds.includes(selectedOtherUserId)
        : false;


    return (
        <main
            dir="rtl"
            className="flex h-screen overflow-hidden bg-[#eef3f0]"
        >
            <ConversationList
                conversations={conversations}
                currentUserId={user.id}
                selectedId={selectedConversation?.id ?? null}
                onSelect={(conversation) => {
                    setSelectedConversation(conversation);
                    setReplyingTo(null);
                }}
                onlineUserIds={onlineUserIds}
                lastSeen={lastSeen}
                onNewConversation={() => setIsNewConversationOpen(true)}
                onNewGroup={() => setIsNewGroupOpen(true)}
            />

            <section
                className={`
                ${selectedConversation ? "flex" : "hidden md:flex"}
                min-w-0 flex-1 flex-col
                `}
            >
                <header className="flex min-h-17 items-center justify-between gap-2 border-b border-[#e6ece8] bg-white/85 px-3 py-3 backdrop-blur-md sm:min-h-19 sm:px-8">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                        {selectedConversation && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedConversation(null);
                                    setReplyingTo(null);
                                }}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden"
                                aria-label="بازگشت به گفتگوها"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    className="h-5 w-5"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                >
                                    <path
                                        d="m15 18-6-6 6-6"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </button>
                        )}

                        {selectedConversation && (
                            <>
                                <div className="relative h-10 w-10 shrink-0 sm:h-11 sm:w-11">
                                    <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-emerald-100 to-teal-100 text-lg font-bold text-emerald-700 ring-2 ring-white sm:text-xl">
                                        {selectedAvatarUrl ? (
                                            <img
                                                src={selectedAvatarUrl}
                                                alt=""
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            selectedConversationName?.charAt(0)
                                        )}
                                    </div>
                                </div>

                                <div className="min-w-0">
                                    <h2 className="truncate text-sm font-extrabold text-slate-800 sm:text-base">
                                        {selectedConversationName}
                                    </h2>

                                    <p className={`mt-1 flex items-center gap-1.5 truncate text-[11px] sm:text-xs ${selectedConversation.type === "DIRECT" && isSelectedOnline ? "font-medium text-emerald-600" : "text-slate-400"}`}>
                                        {selectedConversation.type === "GROUP" ? (
                                            `${selectedConversation.members.length} عضو`
                                        ) : isSelectedOnline ? (
                                            <>
                                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                                آنلاین
                                            </>
                                        ) : (
                                            "آفلاین"
                                        )}
                                    </p>
                                </div>
                            </>
                        )}

                        {!selectedConversation && (
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] text-white shadow-md shadow-emerald-700/25">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.4-5.7A8.5 8.5 0 1 1 21 12Z" />
                                    </svg>
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-slate-800">
                                        ویرا
                                    </h2>
                                    <p className="text-xs text-slate-400">
                                        یک گفتگو انتخاب کنید
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                        {selectedConversation?.type === "GROUP" && (
                            <button
                                type="button"
                                onClick={() => setIsGroupMembersOpen(true)}
                                className="rounded-full border border-[#e3e9e5] bg-white px-3 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 sm:px-4 sm:text-xs"
                            >
                                اعضای گروه
                            </button>
                        )}

                        {selectedConversation?.type === "DIRECT" && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (!window.confirm("آیا از حذف این گفتگو مطمئن هستید؟")) {
                                        return;
                                    }

                                    hideDirectMutation.mutate(selectedConversation.id, {
                                        onSuccess: () => {
                                            setSelectedConversation(null);
                                            setReplyingTo(null);
                                        },
                                    });
                                }}
                                disabled={hideDirectMutation.isPending}
                                title="حذف گفتگو"
                                aria-label="حذف گفتگو"
                                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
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
                                        d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"
                                    />
                                </svg>
                            </button>
                        )}

                        <div ref={settingsRef} className="hidden sm:block relative">
                            <button
                                type="button"
                                onClick={() => setIsSettingsOpen((prev) => !prev)}
                                aria-label="تنظیمات"
                                title="تنظیمات"
                                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-[#f1f5f3] hover:text-emerald-700 cursor-pointer"
                            >
                                <img src={Setting} alt="" width={20} />
                            </button>

                            {isSettingsOpen && (
                                <div className="animate-pop-in absolute left-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-2xl border border-slate-100 bg-white p-1.5 shadow-xl shadow-slate-900/10">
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
                </header>


                <div className="flex flex-1 flex-col overflow-hidden">
                    {!selectedConversation ? (
                        <div className="chat-canvas flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
                            <div className="flex h-20 w-20 items-center justify-center rounded-[28px] bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] text-white shadow-xl shadow-emerald-700/25">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-10 w-10">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.4-5.7A8.5 8.5 0 1 1 21 12Z" />
                                    <path strokeLinecap="round" d="M8.5 11h.01M12 11h.01M15.5 11h.01" />
                                </svg>
                            </div>

                            <div>
                                <h3 className="text-lg font-extrabold text-slate-800">
                                    به ویرا خوش آمدید
                                </h3>
                                <p className="mt-1.5 text-sm text-slate-400">
                                    برای شروع، یک گفتگو انتخاب کنید.
                                </p>
                            </div>
                        </div>
                    ) : messagesLoading ? (
                        <div className="chat-canvas flex flex-1 items-center justify-center text-sm text-slate-400">
                            در حال دریافت پیام‌ها...
                        </div>
                    ) : (
                        <MessageList
                            messages={messagesData?.messages ?? []}
                            currentUserId={user!.id}
                            members={selectedConversation.members}
                            conversationType={selectedConversation.type}
                            onEdit={handleEditMessage}
                            onDelete={handleDeleteMessage}
                            onReply={setReplyingTo}
                        />
                    )}
                    {typingUsers.length > 0 && (
                        <p className="bg-[#eef3f0] px-5 pb-2 text-xs font-medium text-emerald-600 sm:px-8">
                            {typingUsers.length === 1
                                ? "در حال تایپ..."
                                : `${typingUsers.length} نفر در حال تایپ هستند...`}
                        </p>
                    )}

                    {selectedConversation && (
                        <MessageInput
                            onSend={handleSendMessage}
                            onTyping={handleTyping}
                            error={sendError}
                            replyingTo={replyingTo}
                            onCancelReply={() => setReplyingTo(null)}
                        />
                    )}
                </div>
            </section>
            {isNewConversationOpen && (
                <NewConversationModal
                    onClose={() => setIsNewConversationOpen(false)}
                    onCreated={(conversation) => {
                        setSelectedConversation(conversation);
                        setReplyingTo(null);
                    }}
                />
            )}
            {isNewGroupOpen && (
                <NewGroupModal
                    onClose={() => setIsNewGroupOpen(false)}
                    onCreated={(conversation) => {
                        setSelectedConversation(conversation);
                        setReplyingTo(null);
                    }}
                />
            )}
            {isGroupMembersOpen && selectedConversation?.type === "GROUP" && (
                <GroupMembers
                    conversation={selectedConversation}
                    currentUserId={user.id}
                    onClose={() => setIsGroupMembersOpen(false)}
                    onLeave={() => {
                        setIsGroupMembersOpen(false);
                        setSelectedConversation(null);
                    }}
                />
            )}
            {isProfileOpen && (
                <ProfileModal onClose={() => setIsProfileOpen(false)} />
            )}
        </main>
    );
}