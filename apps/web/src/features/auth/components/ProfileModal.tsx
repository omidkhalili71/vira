
import { useEffect, useState } from "react";
import { useAuthStore } from "../auth.store";
import { useUpdateProfile } from "../auth.hooks";

interface ProfileModalProps {
  onClose: () => void;
}

export function ProfileModal({ onClose }: ProfileModalProps) {
  const user = useAuthStore((state) => state.user);
  const updateProfile = useUpdateProfile();

  const [displayName, setDisplayName] = useState(
    user?.displayName ?? ""
  );

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
    }
  }, [user]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedName = displayName.trim();

    if (trimmedName.length < 2 || trimmedName.length > 50) {
      return;
    }

    updateProfile.mutate(
      { displayName: trimmedName },
      {
        onSuccess: () => {
          onClose();
        },
      }
    );
  }

  if (!user) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">
            پروفایل کاربری
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="text-xl text-slate-400 hover:text-slate-700"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-col items-center gap-2">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-100 text-3xl font-bold text-indigo-600">
              {user.displayName.charAt(0).toUpperCase()}
            </div>

            <p className="font-semibold text-slate-800">
              {user.displayName}
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-600">
              نام نمایشی
            </label>

            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={50}
              minLength={2}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-600">
              ایمیل
            </label>

            <input
              value={user.email ?? "ثبت نشده"}
              disabled
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-600">
              شماره تلفن
            </label>

            <input
              value={user.phone ?? "ثبت نشده"}
              disabled
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-500"
            />
          </div>

          {updateProfile.isError && (
            <p className="text-sm text-red-500">
              ویرایش پروفایل ناموفق بود. دوباره تلاش کنید.
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-300 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              انصراف
            </button>

            <button
              type="submit"
              disabled={
                updateProfile.isPending ||
                displayName.trim() === user.displayName
              }
              className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {updateProfile.isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
