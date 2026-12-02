import { useEffect, useReducer, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type TestResult = { status: "queued" | "cooldown"; retryAt: number };

type Props = {
  disabled: boolean;
  busy: boolean;
  retryAt: number | null;
  send: () => Promise<TestResult>;
  perform: (work: () => Promise<void>) => Promise<void>;
};

export function SendTestNotificationButton({
  disabled,
  busy,
  retryAt,
  send,
  perform,
}: Props) {
  const [responseRetryAt, setResponseRetryAt] = useState(0);
  const [, refresh] = useReducer((value: number) => value + 1, 0);
  const deadline = Math.max(retryAt ?? 0, responseRetryAt);
  const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  useEffect(() => {
    if (Date.now() >= deadline) return;
    const interval = window.setInterval(() => {
      refresh();
      if (Date.now() >= deadline) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [deadline]);
  return (
    <Button
      variant="outline"
      className="h-auto min-h-12 w-full whitespace-normal px-6 py-3 text-sm"
      disabled={disabled || busy || seconds > 0}
      onClick={() =>
        void perform(async () => {
          const result = await send();
          setResponseRetryAt(result.retryAt);
          if (result.status === "queued")
            toast.success("Test notification queued");
          else
            toast.info("Please wait before sending another test notification.");
        })
      }
    >
      {busy
        ? "Sending test…"
        : seconds > 0
          ? `Try again in ${seconds}s`
          : "Send test notification"}
    </Button>
  );
}
