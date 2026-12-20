import type { NextRequest } from "next/server";
import { getPollDetail } from "@/lib/poll-service";
import { subscribePollStream } from "@/lib/sse-hub";
import { handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const detail = getPollDetail(slug, { user: null, voterCookieId: null, fingerprint: "" });
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (eventName: string, payload: unknown) => {
          const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        };

        send("connected", {
          pollSlug: detail.slug,
          status: detail.status,
          totalVotes: detail.totalVotes,
          timestamp: new Date().toISOString(),
        });

        const unsubscribe = subscribePollStream(detail.slug, (evt) => {
          send(evt.type, evt);
        });

        const heartbeat = setInterval(() => {
          try {
            send("heartbeat", {
              pollSlug: detail.slug,
              timestamp: new Date().toISOString(),
            });
          } catch {
            clearInterval(heartbeat);
            unsubscribe();
          }
        }, 15_000);

        let closed = false;
        req.signal.addEventListener("abort", () => {
          if (closed) return;
          closed = true;
          clearInterval(heartbeat);
          unsubscribe();
          if (controller.desiredSize !== null) {
            controller.close();
          }
        });
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
