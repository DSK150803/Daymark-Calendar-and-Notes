import appHtml from "./index.html?raw";

export function GET() {
  const html = appHtml.replace(
    '<meta name="daymark-account" content="standalone">',
    '<meta name="daymark-account" content="open-workspace">',
  );
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
