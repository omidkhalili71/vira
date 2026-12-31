import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { Message } from "../messages.api";
import {
  getImageFileError,
  uploadAudio,
  uploadImage,
} from "../../../lib/api";

interface Props {
  onSend: (content: string, imageUrl?: string, audioUrl?: string) => void;
  onTyping: (isTyping: boolean) => void;
  disabled?: boolean;
  error?: string | null;
  replyingTo: Message | null;
  onCancelReply: () => void;
}

const MAX_VOICE_SECONDS = 180;

const emojis = [
  "😀", "😂", "😍", "😊", "😘", "😎", "🤔", "😢",
  "😡", "👍", "👎", "👏", "🙏", "💪", "❤️", "🔥",
  "🎉", "😅", "😉", "😁", "🥰", "😭", "😱", "🤝",
  "✅", "❌", "⭐", "💯", "🎁", "☕", "🌹", "🍕",
];

function formatDuration(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function MessageInput({
  onSend,
  disabled,
  onTyping,
  error,
  replyingTo,
  onCancelReply,
}: Props) {
  const [content, setContent] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const secondsTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingSecondsRef = useRef(0);
  const discardRecordingRef = useRef(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = content.trim();

    if (!message || disabled || uploading || isRecording) return;

    onTyping(false);
    onSend(message);
    setContent("");
    setIsEmojiOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function handleImageChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file || disabled || uploading) return;

    setFileError(null);

    const fileError = getImageFileError(file);

    if (fileError) {
      setFileError(fileError);
      return;
    }

    setUploading(true);

    try {
      const url = await uploadImage(file);
      const message = content.trim();

      onTyping(false);
      onSend(message, url);
      setContent("");
    } catch (err) {
      console.error("Image upload failed:", err);
      setFileError("ارسال عکس ناموفق بود.");
    } finally {
      setUploading(false);
    }
  }

  function stopRecordingTimer() {
    if (secondsTimerRef.current) {
      clearInterval(secondsTimerRef.current);
      secondsTimerRef.current = null;
    }
  }

  function handleRecorderStop(mimeType: string) {
    stopRecordingTimer();
    setIsRecording(false);

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    recorder?.stream.getTracks().forEach((track) => track.stop());

    const chunks = audioChunksRef.current;
    audioChunksRef.current = [];

    if (discardRecordingRef.current) {
      discardRecordingRef.current = false;
      return;
    }

    const blob = new Blob(chunks, { type: mimeType || "audio/webm" });

    if (blob.size === 0) return;

    void sendAudio(blob);
  }

  async function sendAudio(blob: Blob) {
    setUploading(true);

    try {
      const url = await uploadAudio(blob);

      onTyping(false);
      onSend(content.trim(), undefined, url);
      setContent("");
    } catch (err) {
      console.error("Audio upload failed:", err);
      setFileError("ارسال پیام صوتی ناموفق بود.");
    } finally {
      setUploading(false);
    }
  }

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  async function startRecording() {
    if (disabled || uploading || isRecording) return;

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setFileError("ضبط صدا در این مرورگر پشتیبانی نمی‌شود.");
      return;
    }

    setFileError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);

      audioChunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => handleRecorderStop(recorder.mimeType);

      mediaRecorderRef.current = recorder;
      recordingSecondsRef.current = 0;
      setRecordingSeconds(0);
      setIsRecording(true);
      recorder.start();

      secondsTimerRef.current = setInterval(() => {
        recordingSecondsRef.current += 1;
        setRecordingSeconds(recordingSecondsRef.current);

        if (recordingSecondsRef.current >= MAX_VOICE_SECONDS) {
          stopRecordingTimer();
          recorder.stop();
        }
      }, 1000);
    } catch (err) {
      console.error("Microphone access failed:", err);
      setFileError("دسترسی به میکروفون داده نشد.");
    }
  }

  function finishRecording(send: boolean) {
    const recorder = mediaRecorderRef.current;

    if (!recorder) return;

    discardRecordingRef.current = !send;

    if (recorder.state !== "inactive") {
      recorder.stop();
    }
  }

  useEffect(() => {
    return () => {
      stopRecordingTimer();

      const recorder = mediaRecorderRef.current;

      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
        recorder.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  function insertEmoji(emoji: string) {
    setContent((prev) => prev + emoji);
    textareaRef.current?.focus();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 bg-gradient-to-t from-[#eef3f0] to-[#eef3f0]/60 px-3 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-8 sm:py-4"
    >
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border-r-[3px] border-[#1ca35c] bg-white p-2.5 shadow-sm sm:mb-3 sm:p-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0b8a52]">
              پاسخ به {replyingTo.sender.displayName}
            </p>

            <p
              dir="auto"
              className="mt-1 truncate text-xs text-slate-500 sm:text-sm"
            >
              {replyingTo.deletedAt
                ? "این پیام حذف شده است."
                : replyingTo.content ||
                  (replyingTo.imageUrl
                    ? "عکس"
                    : replyingTo.audioUrl
                      ? "پیام صوتی"
                      : "این پیام حذف شده است.")}
            </p>
          </div>

          <button
            type="button"
            onClick={onCancelReply}
            className="shrink-0 rounded-full px-3 py-1.5 text-xs text-red-500 transition hover:bg-red-50"
          >
            لغو
          </button>
        </div>
      )}

      {isRecording && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-rose-200/70 bg-gradient-to-l from-rose-50 to-red-50 p-2.5 text-xs shadow-sm sm:mb-3">
          <span className="flex items-center gap-2 font-medium text-rose-600">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
            </span>
            در حال ضبط صدا · {formatDuration(recordingSeconds)} / 3:00
          </span>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => finishRecording(false)}
              className="rounded-full px-3 py-1.5 text-slate-500 transition hover:bg-white"
            >
              لغو
            </button>

            <button
              type="button"
              onClick={() => finishRecording(true)}
              className="rounded-full bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] px-3.5 py-1.5 font-bold text-white shadow-sm shadow-emerald-700/25 transition hover:brightness-110"
            >
              ارسال
            </button>
          </div>
        </div>
      )}

      {(error || fileError) && (
        <p className="mb-2 px-2 text-xs text-red-500">{error || fileError}</p>
      )}

      <div className="relative">
        {isEmojiOpen && (
          <div className="animate-pop-in absolute bottom-full right-0 z-30 mb-2 w-72 rounded-2xl border border-slate-200/70 bg-white/95 p-2.5 shadow-2xl shadow-slate-900/15 backdrop-blur">
            <div className="grid grid-cols-8 gap-0.5">
              {emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertEmoji(emoji)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-lg transition hover:scale-110 hover:bg-emerald-50"
                  aria-label={`ایموجی ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-end gap-1 rounded-[26px] border border-[#e1e8e4] bg-white p-1.5 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.4)] transition focus-within:border-emerald-200 focus-within:ring-4 focus-within:ring-emerald-500/10 sm:gap-1.5 sm:p-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleImageChange}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading || isRecording}
            aria-label="ارسال عکس"
            title="ارسال عکس"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {uploading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
              >
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21 15-5-5L5 21"
                />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsEmojiOpen((prev) => !prev)}
            disabled={disabled || isRecording}
            aria-label="انتخاب ایموجی"
            title="ایموجی"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-emerald-50 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40 ${
              isEmojiOpen
                ? "bg-emerald-50 text-emerald-600"
                : "text-slate-400"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <circle cx="12" cy="12" r="9" />
              <path
                strokeLinecap="round"
                d="M8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => void startRecording()}
            disabled={disabled || uploading || isRecording}
            aria-label="ضبط پیام صوتی"
            title="پیام صوتی"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 11a7 7 0 0 0 14 0M12 18v3"
              />
            </svg>
          </button>

          <textarea
            ref={textareaRef}
            dir="auto"
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              onTyping(event.target.value.trim().length > 0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="پیامت رو بنویس..."
            maxLength={5000}
            disabled={disabled || isRecording}
            rows={1}
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 disabled:opacity-50 sm:px-3"
          />

          <button
            type="submit"
            disabled={
              !content.trim() || disabled || uploading || isRecording
            }
            aria-label="ارسال پیام"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1ca35c] to-[#0b7a44] text-white shadow-md shadow-emerald-700/30 transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between px-3 pt-2">
        <span className="text-[10px] text-slate-400">
          <span className="hidden sm:inline">
            Enter برای ارسال · Shift + Enter برای خط جدید
          </span>
          <span className="sm:hidden">
            برای ارسال Enter بزنید
          </span>
        </span>

        {content.length > 4500 && (
          <span className="text-[10px] text-slate-400">
            {content.length}/5000
          </span>
        )}
      </div>
    </form>
  );
}
