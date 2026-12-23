import type { FunctionReference } from "convex/server";
import { httpAction } from "./_generated/server";
import { api, internal } from "./_generated/api";
const widgetCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

type WidgetVisitorArgs = {
  publicKey: string;
  visitorId: string;
  name?: string;
  email?: string;
  phone?: string;
  customFields?: Record<string, string>;
};

const widgetPublicApi = api as unknown as {
  webWidgetPublic: {
    getVisitorProfile: FunctionReference<
      "query",
      "public",
      Pick<WidgetVisitorArgs, "publicKey" | "visitorId">,
      unknown
    >;
    submitVisitorProfile: FunctionReference<
      "mutation",
      "public",
      WidgetVisitorArgs,
      unknown
    >;
  };
};

function widgetJsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...widgetCorsHeaders,
      "Content-Type": "application/json",
    },
  });
}

export function widgetOptionsResponse() {
  return new Response(null, {
    status: 204,
    headers: widgetCorsHeaders,
  });
}

function widgetErrorResponse(error: unknown, status = 400) {
  const message = error instanceof Error ? error.message : String(error);
  return widgetJsonResponse({ error: message }, status);
}

function getWidgetKey(req: Request) {
  return new URL(req.url).searchParams.get("key")?.trim() ?? "";
}

function getWidgetVisitorId(req: Request) {
  return new URL(req.url).searchParams.get("visitorId")?.trim() ?? "";
}

function getWidgetMode(req: Request) {
  return new URL(req.url).searchParams.get("mode") === "traditional"
    ? ("traditional" as const)
    : ("ai_powered" as const);
}

export const widgetConfig = httpAction(async (ctx, req) => {
  const publicKey = getWidgetKey(req);
  if (!publicKey) {
    return widgetErrorResponse("Missing widget key", 400);
  }
  try {
    const config = await ctx.runQuery(api.webWidget.publicGetConfig, {
      publicKey,
      mode: getWidgetMode(req),
    });
    return widgetJsonResponse(config);
  } catch (error) {
    return widgetErrorResponse(error, 404);
  }
});

export const widgetMessages = httpAction(async (ctx, req) => {
  const publicKey = getWidgetKey(req);
  const visitorId = getWidgetVisitorId(req);
  if (!publicKey || !visitorId) {
    return widgetErrorResponse("Missing widget key or visitor ID", 400);
  }
  try {
    const messages = await ctx.runQuery(api.webWidget.publicListMessages, {
      publicKey,
      visitorId,
    });
    return widgetJsonResponse({ messages });
  } catch (error) {
    return widgetErrorResponse(error, 404);
  }
});

export const widgetMessage = httpAction(async (ctx, req) => {
  let body: {
    publicKey?: unknown;
    visitorId?: unknown;
    content?: unknown;
    pageUrl?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return widgetErrorResponse("Invalid JSON", 400);
  }

  if (
    typeof body.publicKey !== "string" ||
    typeof body.visitorId !== "string" ||
    typeof body.content !== "string"
  ) {
    return widgetErrorResponse(
      "Missing widget key, visitor ID, or content",
      400,
    );
  }

  try {
    const result = await ctx.runMutation(
      internal.webWidget.internalReceiveMessage,
      {
        publicKey: body.publicKey,
        visitorId: body.visitorId,
        content: body.content,
        pageUrl: typeof body.pageUrl === "string" ? body.pageUrl : undefined,
      },
    );
    const messages = await ctx.runQuery(api.webWidget.publicListMessages, {
      publicKey: body.publicKey,
      visitorId: body.visitorId,
    });
    return widgetJsonResponse({
      ok: true,
      conversationId: result.conversationId,
      messages,
    });
  } catch (error) {
    return widgetErrorResponse(error, 400);
  }
});

export const widgetReset = httpAction(async (ctx, req) => {
  let body: { publicKey?: unknown; visitorId?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return widgetErrorResponse("Invalid JSON", 400);
  }
  if (
    typeof body.publicKey !== "string" ||
    typeof body.visitorId !== "string"
  ) {
    return widgetErrorResponse("Missing widget key or visitor ID", 400);
  }
  try {
    await ctx.runMutation(internal.webWidget.internalResetConversation, {
      publicKey: body.publicKey,
      visitorId: body.visitorId,
    });
    return widgetJsonResponse({ ok: true });
  } catch (error) {
    return widgetErrorResponse(error, 400);
  }
});

export const widgetVisitorProfile = httpAction(async (ctx, req) => {
  const publicKey = getWidgetKey(req);
  const visitorId = getWidgetVisitorId(req);
  if (!publicKey || !visitorId) {
    return widgetErrorResponse("Missing widget key or visitor ID", 400);
  }
  try {
    return widgetJsonResponse({
      profile: await ctx.runQuery(
        widgetPublicApi.webWidgetPublic.getVisitorProfile,
        { publicKey, visitorId },
      ),
    });
  } catch (error) {
    return widgetErrorResponse(error, 404);
  }
});

export const widgetSubmitVisitorProfile = httpAction(async (ctx, req) => {
  let body: {
    publicKey?: unknown;
    visitorId?: unknown;
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    customFields?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return widgetErrorResponse("Invalid JSON", 400);
  }
  if (
    typeof body.publicKey !== "string" ||
    typeof body.visitorId !== "string"
  ) {
    return widgetErrorResponse("Missing widget key or visitor ID", 400);
  }
  try {
    return widgetJsonResponse({
      profile: await ctx.runMutation(
        widgetPublicApi.webWidgetPublic.submitVisitorProfile,
        {
          publicKey: body.publicKey,
          visitorId: body.visitorId,
          name: typeof body.name === "string" ? body.name : undefined,
          email: typeof body.email === "string" ? body.email : undefined,
          phone: typeof body.phone === "string" ? body.phone : undefined,
          customFields:
            body.customFields &&
            typeof body.customFields === "object" &&
            !Array.isArray(body.customFields) &&
            Object.values(body.customFields).every(
              (value) => typeof value === "string",
            )
              ? (body.customFields as Record<string, string>)
              : undefined,
        },
      ),
    });
  } catch (error) {
    return widgetErrorResponse(error, 400);
  }
});
