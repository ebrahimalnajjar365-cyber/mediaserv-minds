import { ok, handle } from "@/lib/api";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  return handle(async () => {
    const res = ok({ loggedOut: true });
    clearSessionCookie(res);
    return res;
  });
}
