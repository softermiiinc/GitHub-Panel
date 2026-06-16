import { handlers } from "@/lib/auth";
import { NextRequest } from "next/server";

// GitHub now sends iss= in OAuth callbacks (RFC 9207), but @auth/core's
// oauth4webapi rejects it because GitHub isn't a full OIDC provider.
// Strip the iss parameter before NextAuth processes the callback.
function stripIss(req: NextRequest): NextRequest {
  const url = new URL(req.url);
  if (url.searchParams.has("iss")) {
    url.searchParams.delete("iss");
    return new NextRequest(url, req);
  }
  return req;
}

export async function GET(req: NextRequest) {
  return handlers.GET(stripIss(req));
}

export const POST = handlers.POST;
