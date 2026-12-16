export default function ModulLoading() {
  return (
    <div className="flex min-h-[50vh] w-full flex-col items-center justify-center p-8">
      <div className="relative flex items-center justify-center">
        <div className="h-16 w-16 animate-spin rounded-full border-4 border-slate-200 border-t-sky-600 dark:border-slate-800 dark:border-t-sky-500"></div>
        <div className="absolute h-8 w-8 animate-pulse rounded-full bg-sky-100 dark:bg-sky-950/50"></div>
      </div>
      <div className="mt-6 flex flex-col items-center gap-1.5 text-center">
        <h3 className="text-sm font-semibold tracking-wide text-slate-800 dark:text-neutral-200 animate-pulse">
          Modül Yükleniyor
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed">
          Veriler sunucudan çekiliyor ve hazırlanıyor, lütfen bekleyin...
        </p>
      </div>
    </div>
  );
}
