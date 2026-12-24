import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { useRegister } from "../../auth/auth.hooks";
import { registerSchema, type RegisterFormValues } from "../../auth/auth.schema";

export function RegisterPage() {
    const registerMutation = useRegister();
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterFormValues>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            displayName: "",
            email: "",
            phone: "",
            password: "",
        },
    });

    const onSubmit = (data: RegisterFormValues) => {
        const payload = {
            displayName: data.displayName,
            email: data.email || undefined,
            phone: data.phone || undefined,
            password: data.password,
        };

        registerMutation.mutate(payload, {
            onSuccess: () => {
                navigate("/", { replace: true });
            },
        });
    };

    return (
        <main
            dir="rtl"
            className="flex min-h-screen items-center justify-center bg-slate-100 p-4"
        >
            <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
                <h1 className="mb-2 text-2xl font-bold text-slate-800">
                    ثبت‌نام در ویرا
                </h1>

                <p className="mb-8 text-sm text-slate-500">
                    برای ساخت حساب کاربری اطلاعات زیر را وارد کنید.
                </p>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                    <div>
                        <label className="mb-2 block text-sm font-medium">
                            نام نمایشی
                        </label>
                        <input
                            {...register("displayName")}
                            placeholder="نام خود را وارد کنید"
                            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                        />
                        {errors.displayName && (
                            <p className="mt-1 text-sm text-red-500">
                                {errors.displayName.message}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium">
                            ایمیل (اختیاری)
                        </label>
                        <input
                            {...register("email")}
                            type="email"
                            dir="ltr"
                            placeholder="example@email.com"
                            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                        />
                        {errors.email && (
                            <p className="mt-1 text-sm text-red-500">
                                {errors.email.message}
                            </p>
                        )}
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-medium">
                            شماره موبایل (اختیاری)
                        </label>
                        <input
                            {...register("phone")}
                            type="tel"
                            dir="ltr"
                            placeholder="09123456789"
                            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                        />
                        {errors.phone && (
                            <p className="mt-1 text-sm text-red-500">
                                {errors.phone.message}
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
                            placeholder="حداقل ۸ کاراکتر"
                            className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-indigo-500"
                        />
                        {errors.password && (
                            <p className="mt-1 text-sm text-red-500">
                                {errors.password.message}
                            </p>
                        )}
                    </div>

                    {registerMutation.isError && (
                        <p className="text-sm text-red-500">
                            ثبت‌نام ناموفق بود. اطلاعات واردشده را بررسی کنید.
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={registerMutation.isPending}
                        className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {registerMutation.isPending
                            ? "در حال ثبت‌نام..."
                            : "ایجاد حساب کاربری"}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-500">
                    قبلاً حساب ساخته‌اید؟
                    <Link
                        to="/"
                        className="mr-1 font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                        وارد شوید
                    </Link>
                </p>
            </div>
        </main>
    );
}
