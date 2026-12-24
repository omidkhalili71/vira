import { useState } from "react";
import { useSearchUsers, useCreateDirectConversation } from "../chat.hooks";
import type { Conversation } from "../chat.api";

interface Props {
    onClose: () => void;
    onCreated: (conversation: Conversation) => void;
}

export function NewConversationModal({ onClose, onCreated }: Props) {
    const [search, setSearch] = useState("");

    const searchQuery = useSearchUsers(search);
    const createConversation = useCreateDirectConversation();

    async function handleSelectUser(userId: string) {
        try {
            const conversation = await createConversation.mutateAsync(userId);

            onCreated(conversation);
            onClose();
        } catch (error) {
            console.error("Could not create conversation:", error);
        }
    }

    const users = searchQuery.data ?? [];

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={onClose}
        >
            <div
                dir="rtl"
                className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b p-5">
                    <h2 className="text-lg font-bold">گفتگوی جدید</h2>

                    <button
                        type="button"
                        onClick={onClose}
                        className="text-xl text-slate-400 hover:text-slate-700"
                    >
                        ×
                    </button>
                </div>

                <div className="p-4">
                    <input
                        autoFocus
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="نام، ایمیل یا شماره موبایل..."
                        className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                    />
                </div>

                <div className="min-h-40 flex-1 overflow-y-auto px-4 pb-4">
                    {search.trim().length < 2 ? (
                        <p className="py-8 text-center text-sm text-slate-400">
                            برای جستجو حداقل دو حرف وارد کنید.
                        </p>
                    ) : searchQuery.isLoading ? (
                        <p className="py-8 text-center text-sm text-slate-400">
                            در حال جستجو...
                        </p>
                    ) : searchQuery.isError ? (
                        <p className="py-8 text-center text-sm text-red-500">
                            خطا در جستجوی کاربران
                        </p>
                    ) : users.length === 0 ? (
                        <p className="py-8 text-center text-sm text-slate-400">
                            کاربری پیدا نشد.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {users.map((user) => (
                                <button
                                    key={user.id}
                                    type="button"
                                    disabled={createConversation.isPending}
                                    onClick={() => handleSelectUser(user.id)}
                                    className="flex w-full items-center gap-3 rounded-xl p-3 text-right transition hover:bg-slate-100 disabled:opacity-50"
                                >
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-600">
                                        {user.displayName.charAt(0)}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-slate-800">
                                            {user.displayName}
                                        </p>
                                        <p className="truncate text-sm text-slate-500">
                                            {user.email ?? user.phone ?? ""}
                                        </p>
                                    </div>

                                    <span className="text-sm text-indigo-600">
                                        انتخاب
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {createConversation.isError && (
                        <p className="mt-3 text-sm text-red-500">
                            ایجاد گفتگو ناموفق بود. دوباره تلاش کنید.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}