import type { HttpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import {
  widgetConfig,
  widgetMessages,
  widgetMessage,
  widgetReset,
  widgetVisitorProfile,
  widgetSubmitVisitorProfile,
  widgetOptionsResponse,
} from "./httpWidget";
export function registerWidgetRoutes(http: HttpRouter) {
  http.route({
    path: "/widget/config",
    method: "GET",
    handler: widgetConfig,
  });

  http.route({
    path: "/widget/config",
    method: "OPTIONS",
    handler: httpAction(async () => widgetOptionsResponse()),
  });

  http.route({
    path: "/widget/messages",
    method: "GET",
    handler: widgetMessages,
  });

  http.route({
    path: "/widget/messages",
    method: "OPTIONS",
    handler: httpAction(async () => widgetOptionsResponse()),
  });

  http.route({
    path: "/widget/message",
    method: "POST",
    handler: widgetMessage,
  });

  http.route({
    path: "/widget/reset",
    method: "POST",
    handler: widgetReset,
  });

  http.route({
    path: "/widget/visitor",
    method: "GET",
    handler: widgetVisitorProfile,
  });
  http.route({
    path: "/widget/visitor",
    method: "POST",
    handler: widgetSubmitVisitorProfile,
  });
  http.route({
    path: "/widget/visitor",
    method: "OPTIONS",
    handler: httpAction(async () => widgetOptionsResponse()),
  });

  http.route({
    path: "/widget/message",
    method: "OPTIONS",
    handler: httpAction(async () => widgetOptionsResponse()),
  });

  http.route({
    path: "/widget/reset",
    method: "OPTIONS",
    handler: httpAction(async () => widgetOptionsResponse()),
  });
}
