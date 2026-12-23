import type { HttpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { decodeOAuthState, redirectResponse } from "./oauthShared";
const FALLBACK_RETURN_PATH = "/workspace";
export function registerOAuthRoutes(http: HttpRouter) {
  function parseCallbackUrl(req: Request): {
    code: string | null;
    csrf: string | null;
    returnPath: string;
    oauthError: string | null;
    oauthErrorReason: string | null;
  } {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const stateRaw = url.searchParams.get("state");
    const oauthError = url.searchParams.get("error");
    const oauthErrorReason =
      url.searchParams.get("error_description") ??
      url.searchParams.get("error_reason");

    const decoded = decodeOAuthState(stateRaw);
    return {
      code,
      csrf: decoded?.csrf ?? null,
      returnPath: decoded?.returnPath ?? FALLBACK_RETURN_PATH,
      oauthError,
      oauthErrorReason,
    };
  }

  const instagramCallback = httpAction(async (ctx, req) => {
    const { code, csrf, returnPath, oauthError, oauthErrorReason } =
      parseCallbackUrl(req);

    if (oauthError) {
      return redirectResponse(returnPath, {
        instagram: "error",
        message: oauthErrorReason ?? oauthError,
      });
    }

    if (!code || !csrf) {
      return redirectResponse(returnPath, {
        instagram: "error",
        message: "Missing code or state from Instagram callback",
      });
    }

    const session = await ctx.runQuery(
      internal.oauthSessions.internalGetByCsrf,
      { csrf },
    );
    if (
      session === null ||
      session.service !== "instagram" ||
      session.agentId === undefined ||
      session.consumed ||
      session.expiresAt < Date.now()
    ) {
      return redirectResponse(returnPath, {
        instagram: "error",
        message: "OAuth session expired or already used. Please try again.",
      });
    }

    const siteUrl = process.env.CONVEX_SITE_URL;
    if (!siteUrl) {
      return redirectResponse(session.returnPath, {
        instagram: "error",
        message: "CONVEX_SITE_URL is not configured",
      });
    }
    const redirectUri = `${siteUrl}/auth/instagram/callback`;

    try {
      await ctx.runAction(internal.instagramConnect.internalCompleteSignup, {
        code,
        redirectUri,
        orgId: session.orgId,
        userId: session.userId,
        agentId: session.agentId,
      });
      await ctx.runMutation(internal.oauthSessions.internalMarkConsumed, {
        csrf,
      });
      return redirectResponse(session.returnPath, { instagram: "connected" });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return redirectResponse(session.returnPath, {
        instagram: "error",
        message,
      });
    }
  });

  http.route({
    path: "/auth/instagram/callback",
    method: "GET",
    handler: instagramCallback,
  });

  const messengerOAuthCallback = httpAction(async (ctx, req) => {
    const { code, csrf, returnPath, oauthError } = parseCallbackUrl(req);

    if (oauthError) {
      return redirectResponse(returnPath, { messenger: "error" });
    }

    if (!code || !csrf) {
      return redirectResponse(returnPath, { messenger: "error" });
    }

    const session = await ctx.runQuery(
      internal.oauthSessions.internalGetByCsrf,
      { csrf },
    );
    if (
      session === null ||
      session.service !== "messenger" ||
      session.consumed ||
      session.expiresAt < Date.now()
    ) {
      return redirectResponse(returnPath, { messenger: "error" });
    }

    const siteUrl = process.env.CONVEX_SITE_URL;
    if (!siteUrl) {
      return redirectResponse(session.returnPath, { messenger: "error" });
    }
    const redirectUri = `${siteUrl.replace(/\/+$/, "")}/auth/messenger/callback`;

    try {
      const result = await ctx.runAction(
        internal.messengerConnect.internalOAuthCallback,
        {
          code,
          redirectUri,
          orgId: session.orgId,
          userId: session.userId,
        },
      );

      if (result.kind === "needsPicker") {
        await ctx.runMutation(
          internal.oauthSessions.internalSetPendingUserToken,
          {
            sessionId: session._id,
            userAccessToken: result.userAccessToken,
          },
        );
        return redirectResponse(session.returnPath, {
          messenger: "pick",
          session: session._id,
        });
      }

      await ctx.runMutation(internal.oauthSessions.internalMarkConsumed, {
        csrf,
      });
      return redirectResponse(session.returnPath, { messenger: "connected" });
    } catch {
      return redirectResponse(session.returnPath, { messenger: "error" });
    }
  });

  http.route({
    path: "/auth/messenger/callback",
    method: "GET",
    handler: messengerOAuthCallback,
  });

  const whatsAppOAuthCallback = httpAction(async (_ctx, req) => {
    const { code, returnPath, oauthError, oauthErrorReason } =
      parseCallbackUrl(req);

    console.log("whatsAppOAuthCallback", {
      code,
      returnPath,
      oauthError,
      oauthErrorReason,
    });
    if (oauthError) {
      return redirectResponse(returnPath, {
        whatsapp: "error",
        message: oauthErrorReason ?? oauthError,
      });
    }

    if (!code) {
      return redirectResponse(returnPath, {
        whatsapp: "error",
        message: "Missing authorization code from WhatsApp callback",
      });
    }

    return redirectResponse(returnPath, {
      whatsapp: "redirect",
      code,
    });
  });

  http.route({
    path: "/auth/whatsapp/callback",
    method: "GET",
    handler: whatsAppOAuthCallback,
  });
}
