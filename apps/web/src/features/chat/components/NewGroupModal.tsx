
import { useState } from "react";
import type { Conversation } from "../chat.api";
import {
  useCreateGroupConversation,
  useSearchUsers,
} from "../chat.hooks";

interface Props {
  onClose: () => void;
  onCreated: (conversation: Conversation) => void;
}

export function NewGroupModal({ onClose, onCreated }: Props) {
  const [title, setTitle] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data: users = [], isLoading } = useSearchUsers(search);
  const createGroup = useCreateGroupConversation();

  function toggleUser(userId: string) {
    setSelectedIds((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  }

  async function handleSubmit() {
    if (title.trim().length < 2 || selectedIds.length === 0) return;

    try {
      const conversation = await createGroup.mutateAsync({
        title: title.trim(),
        memberIds: selectedIds,
      });

      onCreated(conversation);
      onClose();
    } catch {
      // خطا در رابط نمایش داده می‌شود.
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold">ساخت گروه جدید</h2>
          <button onClick={onClose} type="button">✕</button>
        </div>

        <label className="mb-2 block text-sm font-medium">
          نام گروه
        </label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثلاً تیم برنامه‌نویسی"
          className="mb-4 w-full rounded-lg border p-3 text-sm outline-none focus:border-indigo-500"
        />

        <label className="mb-2 block text-sm font-medium">
          جستجوی اعضا
        </label>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="نام یا ایمیل کاربر..."
          className="mb-3 w-full rounded-lg border p-3 text-sm outline-none focus:border-indigo-500"
        />

        <div className="max-h-52 space-y-2 overflow-y-auto">
          {isLoading && (
            <p className="text-sm text-slate-500">در حال جستجو...</p>
          )}

          {!isLoading && search.trim().length >= 2 && users.length === 0 && (
            <p className="text-sm text-slate-500">کاربری پیدا نشد.</p>
          )}

          {users.map((user) => (
            <label
              key={user.id}
              className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(user.id)}
                onChange={() => toggleUser(user.id)}
              />
              <span className="text-sm">{user.displayName}</span>
            </label>
          ))}
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {selectedIds.length} عضو انتخاب شده
        </p>

        {createGroup.isError && (
          <p className="mt-3 text-sm text-red-600">
            ساخت گروه انجام نشد. دوباره تلاش کن.
          </p>
        )}

        <button
          type="button"
          disabled={
            title.trim().length < 2 ||
            selectedIds.length === 0 ||
            createGroup.isPending
          }
          onClick={handleSubmit}
          className="mt-5 w-full rounded-lg bg-indigo-600 p-3 text-sm text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {createGroup.isPending ? "در حال ساخت..." : "ساخت گروه"}
        </button>
      </div>
    </div>
  );
}
