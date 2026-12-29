import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware();

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/notifications/broadcast", "/api/notifications/broadcast-admin", "/api/notifications/subscribe"],
};

