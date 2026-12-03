import { defineSchema } from "convex/server";
import { usersSchemaTables } from "./schema/users";
import { contactRequestsSchemaTables } from "./schema/contactRequests";
import { whiteLabelPartnerDomainsSchemaTables } from "./schema/whiteLabelPartnerDomains";
import { fileEntriesSchemaTables } from "./schema/fileEntries";
import { commentAutomationDeliveriesSchemaTables } from "./schema/commentAutomationDeliveries";
import { whatsappConnectionAttemptsSchemaTables } from "./schema/whatsappConnectionAttempts";
import { conversationsSchemaTables } from "./schema/conversations";
import { inboxChatSearchDocumentsSchemaTables } from "./schema/inboxChatSearchDocuments";
import { messagesSchemaTables } from "./schema/messages";
import { conversationAnalyticsRefreshRequestsSchemaTables } from "./schema/conversationAnalyticsRefreshRequests";
import { topUpEntriesSchemaTables } from "./schema/topUpEntries";
import { appointmentServicesSchemaTables } from "./schema/appointmentServices";
import { calendarEventsSchemaTables } from "./schema/calendarEvents";
import { calendarAvailabilityPreloadsSchemaTables } from "./schema/calendarAvailabilityPreloads";
import { conversationLogsSchemaTables } from "./schema/conversationLogs";

export default defineSchema({
  ...usersSchemaTables,
  ...contactRequestsSchemaTables,
  ...whiteLabelPartnerDomainsSchemaTables,
  ...fileEntriesSchemaTables,
  ...commentAutomationDeliveriesSchemaTables,
  ...whatsappConnectionAttemptsSchemaTables,
  ...conversationsSchemaTables,
  ...inboxChatSearchDocumentsSchemaTables,
  ...messagesSchemaTables,
  ...conversationAnalyticsRefreshRequestsSchemaTables,
  ...topUpEntriesSchemaTables,
  ...appointmentServicesSchemaTables,
  ...calendarEventsSchemaTables,
  ...calendarAvailabilityPreloadsSchemaTables,
  ...conversationLogsSchemaTables,
});
