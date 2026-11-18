"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-IN">
      <body>
        <main
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: "16px",
            background: "var(--page, #F5F5F2)",
            color: "var(--ink, #111111)",
            fontFamily: "Inter, system-ui, sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: "420px",
              border: "1px solid var(--line, #E5E5E0)",
              borderRadius: "4px",
              background: "var(--white, #FFFFFF)",
              padding: "24px",
              textAlign: "center",
            }}
          >
            <h1 style={{ margin: 0, fontSize: "24px" }}>GM Garments is temporarily unavailable</h1>
            <p style={{ marginTop: "8px", fontSize: "14px", color: "var(--muted, #6B6B66)" }}>
              Please refresh the page. If the problem continues, try again shortly.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                marginTop: "20px",
                minHeight: "44px",
                border: "1px solid var(--yellow, #FFC107)",
                borderRadius: "4px",
                background: "var(--yellow, #FFC107)",
                color: "var(--ink, #111111)",
                padding: "0 20px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
