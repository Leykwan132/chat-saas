import type { Id } from "../_generated/dataModel";

export const workflowContext = {
  workflowId: "workflow-id" as Id<"workflows">,
  edges: [],
  nodes: [
    {
      nodeId: "video-node-id" as Id<"workflowNodes">,
      kind: "sendImage",
      title: "Send Type B video",
      incomingConditions: [
        {
          sourceNodeId: "entry-node-id" as Id<"workflowNodes">,
          name: "Asked for Type B video",
        },
      ],
      allowedServices: [],
      mediaAssets: [
        {
          clientId: "type-b-video",
          filename: "Arden Heights Type B.mp4",
          mediaType: "video/mp4",
          url: "https://cdn.example.com/type-b-video.mp4",
        },
      ],
    },
    {
      nodeId: "message-node-id" as Id<"workflowNodes">,
      kind: "sendText",
      title: "Send greeting",
      textToSend: "Welcome to Sena Residence.",
      incomingConditions: [],
      allowedServices: [],
      mediaAssets: [],
    },
  ],
};

export const workflowFilenamePrivacyContext = {
  ...workflowContext,
  nodes: [
    {
      ...workflowContext.nodes[0]!,
      title: "Send Type A layout",
      mediaAssets: [
        {
          ...workflowContext.nodes[0]!.mediaAssets[0]!,
          filename: "Type_A_layout.jpg",
          mediaType: "image/jpeg",
        },
      ],
    },
  ],
};

export const scoredWorkflowContext = {
  ...workflowContext,
  nodes: [
    {
      nodeId: "start-node-id" as Id<"workflowNodes">,
      kind: "start",
      title: "Message enters",
      incomingConditions: [],
      allowedServices: [],
      mediaAssets: [],
    },
    ...workflowContext.nodes,
    {
      nodeId: "booking-node-id" as Id<"workflowNodes">,
      kind: "bookAppointment",
      title: "Book appointment",
      incomingConditions: [
        {
          sourceNodeId: "start-node-id" as Id<"workflowNodes">,
          name: "Yes",
          detail: "If the customer wants to book one of the selected services.",
        },
      ],
      allowedServices: [
        {
          serviceId: "test-service-id" as Id<"appointmentServices">,
          name: "Test service",
          durationMinutes: 30,
          fields: [],
        },
      ],
      mediaAssets: [],
    },
  ],
};
