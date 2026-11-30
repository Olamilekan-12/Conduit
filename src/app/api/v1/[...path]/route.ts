import { handleApi } from "@/lib/api/handler";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };
const handler = async (request: Request, { params }: Ctx) => handleApi(request, (await params).path);

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;

export const OPTIONS = () => new Response(null, { status: 204, headers: { allow: "GET, POST, PUT, PATCH, DELETE, OPTIONS" } });
