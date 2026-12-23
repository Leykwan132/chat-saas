import { registerMessagingRoutes } from "./httpMessaging";
import { registerWidgetRoutes } from "./httpWidgetRoutes";
import { registerOAuthRoutes } from "./httpOAuth";
import { registerStripeRoutes } from "./httpStripe";
import { httpRouter } from "convex/server";
import { registerIntegrationRoutes } from "./integrations/http";
import { httpAction, type ActionCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { authKit } from "./auth";
import {
  generateConfirmationCode,
  parseAndVerifySignedRequest,
} from "./signedRequest";

const http = httpRouter();
registerIntegrationRoutes(http);
authKit.registerRoutes(http);

http.route({
  path: "/partner-auth/jwks",
  method: "GET",
  handler: httpAction(async (ctx) =>
    Response.json(
      await ctx.runAction(internal.whiteLabel.partnerAuthNode.getJwks, {}),
    ),
  ),
});
registerMessagingRoutes(http);
registerWidgetRoutes(http);
registerOAuthRoutes(http);
registerStripeRoutes(http);
async function readSignedRequest(req: Request): Promise<string | null> {
  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const body = (await req.json()) as { signed_request?: unknown };
      return typeof body.signed_request === "string"
        ? body.signed_request
        : null;
    } catch {
      return null;
    }
  }
  const text = await req.text();
  const form = new URLSearchParams(text);
  return form.get("signed_request");
}

type Service = "instagram" | "messenger";

function appSecretFor(service: Service): string | null {
  return service === "instagram"
    ? (process.env.META_IG_APP_SECRET ?? null)
    : (process.env.META_APP_SECRET ?? null);
}

async function authenticateSignedRequest(
  req: Request,
  service: Service,
): Promise<{ userId: string } | null> {
  const signedRequest = await readSignedRequest(req);
  if (!signedRequest) return null;
  const secret = appSecretFor(service);
  if (!secret) return null;
  const payload = await parseAndVerifySignedRequest(signedRequest, secret);
  if (payload === null || typeof payload.user_id !== "string") return null;
  return { userId: payload.user_id };
}

async function runDisconnect(ctx: ActionCtx, service: Service, userId: string) {
  if (service === "instagram") {
    await ctx.runMutation(internal.channels.internalDisconnectByIgUserId, {
      igUserId: userId,
    });
  } else {
    await ctx.runMutation(internal.channels.internalDisconnectByFbUserId, {
      fbUserId: userId,
    });
  }
}

function dataDeletionResponse(confirmationCode: string): Response {
  let statusUrl = `https://example.com/privacy/deletion?code=${confirmationCode}`;
  try {
    const base = process.env.APP_BASE_URL?.replace(/\/+$/, "");
    if (base) {
      statusUrl = `${base}/privacy/deletion?code=${confirmationCode}`;
    }
  } catch {}
  return new Response(
    JSON.stringify({ url: statusUrl, confirmation_code: confirmationCode }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}

function buildDeauthorizeHandler(service: Service) {
  return httpAction(async (ctx, req) => {
    const auth = await authenticateSignedRequest(req, service);
    if (!auth) {
      return new Response("invalid signed_request", { status: 400 });
    }
    await runDisconnect(ctx, service, auth.userId);
    return new Response(null, { status: 200 });
  });
}

function buildDataDeletionHandler(service: Service) {
  return httpAction(async (ctx, req) => {
    const auth = await authenticateSignedRequest(req, service);
    if (!auth) {
      return new Response("invalid signed_request", { status: 400 });
    }
    await runDisconnect(ctx, service, auth.userId);
    return dataDeletionResponse(generateConfirmationCode());
  });
}

http.route({
  path: "/auth/instagram/deauthorize",
  method: "POST",
  handler: buildDeauthorizeHandler("instagram"),
});

http.route({
  path: "/auth/instagram/data-deletion",
  method: "POST",
  handler: buildDataDeletionHandler("instagram"),
});

http.route({
  path: "/auth/messenger/deauthorize",
  method: "POST",
  handler: buildDeauthorizeHandler("messenger"),
});

http.route({
  path: "/auth/messenger/data-deletion",
  method: "POST",
  handler: buildDataDeletionHandler("messenger"),
});

export default http;
