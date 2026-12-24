import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { useLogin } from "../auth.hooks";
import {
  loginSchema,
  type LoginFormValues,
} from "../auth.schema";

export function LoginPage() {
  const login = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  const onSubmit = (data: LoginFormValues) => {
    login.mutate(data);
  };

  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-slate-100 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="mb-2 text-2xl font-bold text-slate-800">
          ورود به ویرا
        </h1>

        <p className="mb-8 text-sm text-slate-500">
          برای ادامه وارد حساب کاربری خود شوید.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium">
              ایمیل یا شماره موبایل
            </label>

            <input
              {...register("identifier")}
              type="text"
              placeholder="ایمیل یا شماره موبایل"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
            />

            {errors.identifier && (
              <p className="mt-1 text-sm text-red-500">
                {errors.identifier.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              رمز عبور
            </label>

            <input
              {...register("password")}
              type="password"
              placeholder="رمز عبور"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
            />

            {errors.password && (
              <p className="mt-1 text-sm text-red-500">
                {errors.password.message}
              </p>
            )}
          </div>

          {login.isError && (
            <p className="text-sm text-red-500">
              ورود ناموفق بود. اطلاعات حساب خود را بررسی کنید.
            </p>
          )}

          <button
            type="submit"
            disabled={login.isPending}
            className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {login.isPending ? "در حال ورود..." : "ورود"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          حساب کاربری ندارید؟
          <Link
            to="/register"
            className="mr-1 font-semibold text-indigo-600 hover:text-indigo-700"
          >
            ثبت‌نام کنید
          </Link>
        </p>
      </div>
    </main>
  );
}