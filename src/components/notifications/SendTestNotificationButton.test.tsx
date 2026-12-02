import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { SendTestNotificationButton } from "./SendTestNotificationButton";

afterEach(() => {
  vi.useRealTimers();
});

function render(retryAt: number | null, busy = false) {
  return renderToStaticMarkup(
    <SendTestNotificationButton
      disabled={false}
      busy={busy}
      retryAt={retryAt}
      send={vi.fn()}
      perform={vi.fn()}
    />,
  );
}

test("disables tests while showing the remaining server cooldown", () => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
  const markup = render(24_500);
  expect(markup).toContain("Try again in 15s");
  expect(markup).toContain('disabled=""');
  vi.setSystemTime(20_000);
  expect(render(24_500)).toContain("Try again in 5s");
});

test("allows another test exactly when cooldown expires", () => {
  vi.useFakeTimers();
  vi.setSystemTime(25_000);
  const markup = render(25_000);
  expect(markup).toContain("Send test notification");
  expect(markup).not.toContain('disabled=""');
});

test("prevents clicks while a test is being sent", () => {
  const markup = render(null, true);
  expect(markup).toContain("Sending test…");
  expect(markup).toContain('disabled=""');
});
