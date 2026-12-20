import { getSessionCookieOptions } from "@/lib/auth";
import { apiOk } from "@/lib/api-helpers";

export async function POST() {
  const res = apiOk({ loggedOut: true });
  const opts = getSessionCookieOptions();
  res.cookies.set(opts.name, "", { ...opts, maxAge: 0 });
  return res;
}
