import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-600">
      <h1 className="text-2xl font-bold text-gray-900 mb-3">Page not found</h1>
      <p className="mb-4">The page you requested does not exist.</p>
      <Link href="/" className="text-indigo-600 font-semibold hover:text-indigo-800">
        Go back home
      </Link>
    </div>
  );
}
