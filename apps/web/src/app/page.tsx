import { APP_NAME } from '@gonogo/shared';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-5 pb-12 pt-8 sm:px-8 sm:pt-16">
      <header className="flex items-center gap-3 border-b border-slate-200 pb-5">
        <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-teal-700 text-xl font-bold text-white">G</span>
        <span className="text-xl font-semibold tracking-tight">{APP_NAME}</span>
      </header>
      <section aria-labelledby="heading" className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 id="heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">Your deal workspace</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-slate-600 sm:text-base">The application foundation is ready. Deal data and your daily priorities will appear here once the database is connected.</p>
      </section>
    </main>
  );
}
