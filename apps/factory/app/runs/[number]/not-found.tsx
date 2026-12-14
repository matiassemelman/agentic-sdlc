import Link from "next/link";

export default function RunNotFound() {
  return (
    <main className="panel">
      <h1>No such run</h1>
      <p className="lede">The factory has no run with that number.</p>
      <p>
        <Link href="/" prefetch={false}>
          See every run
        </Link>
      </p>
    </main>
  );
}
