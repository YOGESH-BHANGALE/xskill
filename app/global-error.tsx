"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", color: "#0d1b2a" }}>
        <h1>Xskill could not load</h1>
        <p>Try again in a moment.</p>
        <button onClick={retry}>Try again</button>
      </body>
    </html>
  );
}
