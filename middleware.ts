import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional team password. Set RADAR_PASSWORD in Vercel to require it;
 * leave it unset to rely on Vercel's own access controls instead.
 * Any username works; only the password is checked.
 */
export function middleware(req: NextRequest) {
  const password = process.env.RADAR_PASSWORD;
  if (!password) return NextResponse.next();

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const supplied = decoded.slice(decoded.indexOf(":") + 1);
    if (supplied === password) return NextResponse.next();
  }
  return new NextResponse("Password required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="C&C Content Radar"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
