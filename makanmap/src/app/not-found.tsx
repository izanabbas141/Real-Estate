import Link from "next/link";
export default function NotFound() { return <div className="wrap py-32"><h1 className="h-page">We could not find that page</h1><p className="mt-4 text-muted">The listing may have been removed, or the link may be wrong.</p><Link href="/buy" className="btn btn-primary mt-6">Browse homes</Link></div>; }
