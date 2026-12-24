
import { useState } from "react";
import type { Conversation } from "../chat.api";
import {
    useAddGroupMember,
    useRemoveGroupMember,
    useSearchUsers,
    useLeaveGroup,
    useTransferGroupOwnership,
} from "../chat.hooks";

interface Props {
    conversation: Conversation;
    currentUserId: string;
    onClose: () => void;
    onLeave: () => void;
}

export function GroupMembers({
    conversation,
    currentUserId,
    onClose,
    onLeave,
}: Props) {
    const [members, setMembers] = useState(conversation.members);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");

    const { data: users = [], isLoading: searching } =
        useSearchUsers(search);

    const addMutation = useAddGroupMember();
    const leaveMutation = useLeaveGroup();
    const removeMutation = useRemoveGroupMember();
    const transferMutation = useTransferGroupOwnership();

    const currentMember = members.find(
        (member) => member.userId === currentUserId
    );

    const canManageMembers =
        currentMember?.role === "OWNER" ||
        currentMember?.role === "ADMIN";

    const availableUsers = users.filter(
        (user) => !members.some((member) => member.userId === user.id)
    );

    function handleAddMember(userId: string) {
        setError("");

        addMutation.mutate(
            {
                conversationId: conversation.id,
                userId,
            },
            {
                onSuccess: (member) => {
                    setMembers((current) => [...current, member]);
                    setSearch("");
                },
                onError: () => {
                    setError("افزودن عضو انجام نشد.");
                },
            }
        );
    }
    function handleLeaveGroup() {
        const confirmed = window.confirm(
            "آیا مطمئنی می‌خواهی از این گروه خارج شوی؟"
        );

        if (!confirmed) return;

        leaveMutation.mutate(conversation.id, {
            onSuccess: () => {
                onLeave();
            },
            onError: () => {
                setError("خروج از گروه انجام نشد.");
            },
        });
    }
    function handleTransferOwnership(
        newOwnerId: string,
        displayName: string
    ) {
        const confirmed = window.confirm(
            `آیا می‌خواهی مالکیت گروه به ${displayName} منتقل شود؟`
        );

        if (!confirmed) return;

        setError("");

        transferMutation.mutate(
            {
                conversationId: conversation.id,
                newOwnerId,
            },
            {
                onSuccess: () => {
                    setMembers((current) =>
                        current.map((member) => {
                            if (member.userId === currentUserId) {
                                return { ...member, role: "MEMBER" };
                            }

                            if (member.userId === newOwnerId) {
                                return { ...member, role: "OWNER" };
                            }

                            return member;
                        })
                    );
                },
                onError: () => {
                    setError("انتقال مالکیت انجام نشد.");
                },
            }
        );
    }

    function handleRemoveMember(userId: string, displayName: string) {
        const confirmed = window.confirm(
            `آیا از حذف ${displayName} از گروه مطمئنی؟`
        );

        if (!confirmed) return;

        setError("");

        removeMutation.mutate(
            {
                conversationId: conversation.id,
                userId,
            },
            {
                onSuccess: () => {
                    setMembers((current) =>
                        current.filter((member) => member.userId !== userId)
                    );
                },
                onError: () => {
                    setError("حذف عضو انجام نشد.");
                },
            }
        );
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="mb-5 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold">اعضای گروه</h2>
                        <p className="text-sm text-slate-500">
                            {members.length} عضو
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg px-3 py-1 text-slate-500 hover:bg-slate-100"
                    >
                        ✕
                    </button>
                </div>

                {canManageMembers && (
                    <div className="mb-5">
                        <label className="mb-2 block text-sm font-medium">
                            افزودن عضو جدید
                        </label>

                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="نام کاربر را جست‌وجو کن..."
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                        />

                        {search.length >= 2 && (
                            <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                                {searching ? (
                                    <p className="p-2 text-sm text-slate-400">
                                        در حال جست‌وجو...
                                    </p>
                                ) : availableUsers.length === 0 ? (
                                    <p className="p-2 text-sm text-slate-400">
                                        کاربر جدیدی پیدا نشد.
                                    </p>
                                ) : (
                                    availableUsers.map((user) => (
                                        <div
                                            key={user.id}
                                            className="flex items-center justify-between rounded-lg bg-slate-50 p-2"
                                        >
                                            <span className="text-sm font-medium">
                                                {user.displayName}
                                            </span>

                                            <button
                                                type="button"
                                                disabled={addMutation.isPending}
                                                onClick={() => handleAddMember(user.id)}
                                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs text-white hover:bg-indigo-700 disabled:opacity-50"
                                            >
                                                افزودن
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>
                )}

                {error && (
                    <p className="mb-3 text-xs text-red-500">{error}</p>
                )}

                <div className="border-t border-slate-200 pt-4">
                    <h3 className="mb-3 text-sm font-semibold">
                        اعضای فعلی
                    </h3>

                    <div className="max-h-64 space-y-3 overflow-y-auto">
                        {members.map((member) => {
                            const canRemove =
                                canManageMembers &&
                                member.userId !== currentUserId &&
                                member.role !== "OWNER" &&
                                (currentMember?.role === "OWNER" ||
                                    member.role === "MEMBER");

                            return (
                                <div
                                    key={member.userId}
                                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-600">
                                            {member.user.displayName.charAt(0)}
                                        </div>

                                        <div>
                                            <p className="font-medium">
                                                {member.user.displayName}
                                                {member.userId === currentUserId && (
                                                    <span className="mr-2 text-xs text-slate-400">
                                                        شما
                                                    </span>
                                                )}
                                            </p>

                                            <p className="text-xs text-slate-500">
                                                {member.role === "OWNER"
                                                    ? "مالک گروه"
                                                    : member.role === "ADMIN"
                                                        ? "مدیر گروه"
                                                        : "عضو"}
                                            </p>
                                        </div>
                                    </div>

                                    {member.role === "OWNER" ? (
                                        <span className="rounded-full bg-indigo-100 px-2 py-1 text-xs text-indigo-700">
                                            مالک
                                        </span>
                                    ) : canRemove ? (
                                        <button
                                            type="button"
                                            disabled={removeMutation.isPending}
                                            onClick={() =>
                                                handleRemoveMember(
                                                    member.userId,
                                                    member.user.displayName
                                                )
                                            }
                                            className="rounded-lg px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                                        >
                                            حذف
                                        </button>
                                    ) : null}
                                    {currentMember?.role === "OWNER" &&
                                        member.userId !== currentUserId && (
                                            <button
                                                type="button"
                                                disabled={transferMutation.isPending}
                                                onClick={() =>
                                                    handleTransferOwnership(
                                                        member.userId,
                                                        member.user.displayName
                                                    )
                                                }
                                                className="rounded-lg px-3 py-1.5 text-xs text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                                            >
                                                انتقال مالکیت
                                            </button>
                                        )}

                                </div>
                            );
                        })}
                    </div>
                    {currentMember && currentMember.role !== "OWNER" && (
                        <button
                            type="button"
                            disabled={leaveMutation.isPending}
                            onClick={handleLeaveGroup}
                            className="mt-5 w-full rounded-xl border border-red-200 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                            {leaveMutation.isPending ? "در حال خروج..." : "خروج از گروه"}
                        </button>
                    )}
                </div>
            </div>

        </div>
    );
}
