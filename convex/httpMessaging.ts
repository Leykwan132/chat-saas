import type { HttpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { workosWebhook } from "./workosWebhook";
import {
  receive as whatsappReceive,
  verify as metaVerify,
} from "./whatsappWebhook";
import { receive as instagramReceive } from "./instagramWebhook";
import { receive as messengerReceive } from "./messengerWebhook";
import { goEchoTelegramWebhook, telegramWebhook } from "./telegramWebhook";
import { googleCalendarWebhook } from "./googleCalendar/webhook";
export function registerMessagingRoutes(http: HttpRouter) {
  http.route({
    path: "/webhook/workos",
    method: "POST",
    handler: workosWebhook,
  });

  http.route({
    path: "/webhook/telegram",
    method: "POST",
    handler: telegramWebhook,
  });

  http.route({
    path: "/webhook/telegram/goecho",
    method: "POST",
    handler: goEchoTelegramWebhook,
  });

  http.route({
    path: "/webhook/google-calendar",
    method: "POST",
    handler: googleCalendarWebhook,
  });

  const whatsappDispatch = httpAction(async (ctx, req) => {
    const rawBody = await req.text();

    let object: string | undefined;
    try {
      const peek = JSON.parse(rawBody) as { object?: string };
      object = peek.object;
    } catch {
      return new Response("invalid json", { status: 400 });
    }

    if (object === "whatsapp_business_account") {
      return await whatsappReceive(ctx, rawBody);
    }

    return new Response(null, { status: 200 });
  });

  http.route({
    path: "/webhook/whatsapp",
    method: "GET",
    handler: metaVerify,
  });

  http.route({
    path: "/webhook/whatsapp",
    method: "POST",
    handler: whatsappDispatch,
  });

  const instagramDispatch = httpAction(async (ctx, req) => {
    const rawBody = await req.text();

    let object: string | undefined;
    try {
      const peek = JSON.parse(rawBody) as { object?: string };
      object = peek.object;
    } catch {
      return new Response("invalid json", { status: 400 });
    }

    if (object === "instagram") {
      return await instagramReceive(ctx, rawBody);
    }
    return new Response(null, { status: 200 });
  });

  http.route({
    path: "/webhook/instagram",
    method: "GET",
    handler: metaVerify,
  });

  http.route({
    path: "/webhook/instagram",
    method: "POST",
    handler: instagramDispatch,
  });

  const messengerDispatch = httpAction(async (ctx, req) => {
    const rawBody = await req.text();

    let object: string | undefined;
    let payload: unknown;
    try {
      payload = JSON.parse(rawBody) as { object?: string };
      object = (payload as { object?: string }).object;
    } catch {
      console.log("[messenger-webhook] dispatch:invalid-json", { rawBody });
      console.log(
        "[messenger-webhook] dispatch:invalid-json:raw-meta",
        rawBody,
      );
      return new Response("invalid json", { status: 400 });
    }

    if (object === "page") {
      console.log("[messenger-webhook] dispatch", {
        route: "/webhook/messenger",
        object,
        bodyBytes: rawBody.length,
        rawBody,
        payload,
      });
      console.log("[messenger-webhook] dispatch:raw-meta", rawBody);
      return await messengerReceive(ctx, rawBody);
    }
    console.log("[messenger-webhook] dispatch:ignored", {
      object,
      bodyBytes: rawBody.length,
      rawBody,
      payload,
    });
    console.log("[messenger-webhook] dispatch:ignored:raw-meta", rawBody);
    return new Response(null, { status: 200 });
  });

  http.route({
    path: "/webhook/messenger",
    method: "GET",
    handler: metaVerify,
  });

  http.route({
    path: "/webhook/messenger",
    method: "POST",
    handler: messengerDispatch,
  });
}
