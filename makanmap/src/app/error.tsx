"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <div className="wrap py-32"><h1 className="h-page">This page could not load</h1><p className="mt-4 max-w-lg text-muted">The database or server did not respond. Nothing you saved was changed.</p><button onClick={reset} className="btn btn-primary mt-6">Try again</button></div>; }
