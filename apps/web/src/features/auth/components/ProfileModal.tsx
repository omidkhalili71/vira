import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "../auth.store";
import { useUpdateProfile } from "../auth.hooks";
import { resolveMediaUrl, uploadImage } from "../../../lib/api";

interface ProfileModalProps {
  onClose: () => void;
}

const phoneRegex = /^\+?[1-9]\d{9,14}$/;

export function ProfileModal({ onClose }: ProfileModalProps) {
  const user = useAuthStore((state) => state.user);
  const updateProfile = useUpdateProfile();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(
    user?.displayName ?? ""
  );
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setPhone(user.phone ?? "");
    }
  }, [user]);

  async function handleAvatarChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    e.target.value = "";

    if (!file) return;

    setAvatarError(null);

    if (
      !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
        file.type
      )
    ) {
      setAvatarError("فقط عکس JPEG، PNG، WebP یا GIF مجاز است.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setAvatarError("حجم عکس نباید بیشتر از ۱۰ مگابایت باشد.");
      return;
    }

    setUploadingAvatar(true);

    try {
      const url = await uploadImage(file);

      await updateProfile.mutateAsync({ avatarUrl: url });
    } catch (error) {
      console.error("Avatar upload failed:", error);
      setAvatarError("تغییر تصویر پروفایل ناموفق بود.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedName = displayName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 50) {
      return;
    }

    if (trimmedPhone && !phoneRegex.test(trimmedPhone)) {
      setPhoneError("شماره تلفن معتبر نیست.");
      return;
    }

    setPhoneError(null);

    updateProfile.mutate(
      {
        displayName: trimmedName,
        phone: trimmedPhone,
      },
      {
        onSuccess: () => {
          onClose();
        },
      }
    );
  }

  if (!user) return null;

  const avatarSrc = resolveMediaUrl(user.avatarUrl);
  const phoneConflict =
    updateProfile.isError &&
    typeof updateProfile.error === "object" &&
    updateProfile.error !== null &&
    "response" in updateProfile.error &&
    (updateProfile.error as { response?: { status?: number } }).response
      ?.status === 409;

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
            <div className="relative h-24 w-24 overflow-hidden rounded-full bg-indigo-100 text-3xl font-bold text-indigo-600">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt="تصویر پروفایل"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}

              {uploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs text-white">
                  در حال آپلود...
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handleAvatarChange}
            />

            <button
              type="button"
              disabled={uploadingAvatar || updateProfile.isPending}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-indigo-200 px-3 py-1.5 text-xs text-indigo-600 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {user.avatarUrl ? "تغییر تصویر پروفایل" : "انتخاب تصویر پروفایل"}
            </button>

            {avatarError && (
              <p className="text-xs text-red-500">{avatarError}</p>
            )}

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
              dir="ltr"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={user.phone ? "" : "شماره تلفن را وارد کنید"}
              maxLength={16}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />

            {phoneError && (
              <p className="mt-1 text-xs text-red-500">{phoneError}</p>
            )}
          </div>

          {phoneConflict ? (
            <p className="text-sm text-red-500">
              این شماره تلفن قبلاً ثبت شده است.
            </p>
          ) : (
            updateProfile.isError && (
              <p className="text-sm text-red-500">
                ویرایش پروفایل ناموفق بود. دوباره تلاش کنید.
              </p>
            )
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
                uploadingAvatar ||
                (displayName.trim() === user.displayName &&
                  phone.trim() === (user.phone ?? ""))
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
