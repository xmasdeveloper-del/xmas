// The account page waits on the session before it can draw anything, and until
// it did the browser sat on the page you had just left — pressing the account
// button looked like it had done nothing at all. A skeleton is the answer to
// "did that work": it appears the instant the link is followed.
export default function AccountLoading() {
  return (
    <div className="mesh-light min-h-screen px-3 pt-3 sm:px-4 sm:pt-4 lg:px-5 lg:pt-5">
      <div className="mx-auto max-w-[1100px] animate-pulse">
        <div className="h-14 rounded-pill bg-white/70" />
        <div className="mt-8 flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-mist" />
          <div className="min-w-0 flex-1">
            <div className="h-5 w-48 rounded bg-mist" />
            <div className="mt-2 h-3.5 w-32 rounded bg-mist" />
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map(i => <div key={i} className="h-20 rounded-2xl bg-white/70" />)}
        </div>
        <div className="mt-6 h-64 rounded-2xl bg-white/70" />
      </div>
    </div>
  );
}
