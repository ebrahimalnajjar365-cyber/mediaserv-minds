import { ok, handle } from "@/lib/api";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export async function GET() {
  return handle(async () => {
    const s = await getSession();
    return ok(s ? { id: s.sub, email: s.email, name: s.name, role: s.role } : null);
  });
}
