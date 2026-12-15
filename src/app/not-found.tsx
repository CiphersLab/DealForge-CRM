import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-3">
        <p className="text-4xl font-black text-slate-900">404</p>
        <h1 className="text-sm font-bold text-slate-900">Page not found</h1>
        <p className="text-xs text-slate-500">The page you are looking for does not exist.</p>
        <Link
          href="/dashboard"
          className="inline-flex mt-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
