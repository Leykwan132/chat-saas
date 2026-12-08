import { beforeEach, expect, test, vi } from "vitest";
import { useWhatsAppConnectionFlow } from "./useWhatsAppConnectionFlow";

const mocks = vi.hoisted(() => ({
  beginConnectionAttempt: vi.fn(async () => "attempt-1"),
  cancelConnectionAttempt: vi.fn(async () => undefined),
  waitForFacebookSdk: vi.fn(),
  completeSignup: vi.fn(),
  useMutation: vi.fn(),
  useQuery: vi.fn(),
  setState: vi.fn(),
}));

let loginCallback:
  | ((response: { status?: string; authResponse?: { code: string } }) => void)
  | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  loginCallback = undefined;
  mocks.useMutation
    .mockReset()
    .mockReturnValueOnce(mocks.beginConnectionAttempt)
    .mockReturnValueOnce(mocks.cancelConnectionAttempt);
  mocks.useQuery.mockReset().mockReturnValueOnce(null).mockReturnValueOnce([]);
  mocks.waitForFacebookSdk.mockResolvedValue({
    login: (callback: typeof loginCallback) => {
      loginCallback = callback;
    },
  });
});

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useCallback: <T>(callback: T) => callback,
    useEffect: () => undefined,
    useMemo: <T>(factory: () => T) => factory(),
    useRef: <T>(value: T) => ({ current: value }),
    useState: <T>(value: T) => [value, mocks.setState] as const,
  };
});

vi.mock("convex/react", () => ({
  useAction: () => mocks.completeSignup,
  useMutation: mocks.useMutation,
  useQuery: mocks.useQuery,
}));

vi.mock("react-router", () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ agentId: "agent-1" }),
}));

vi.mock("@posthog/react", () => ({ usePostHog: () => undefined }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), message: vi.fn() } }));
vi.mock("@/lib/fbSdk", () => ({
  waitForFacebookSdk: mocks.waitForFacebookSdk,
}));
vi.mock("./useWhatsAppEmbeddedSignupEvents", () => ({
  useWhatsAppEmbeddedSignupEvents: () => undefined,
}));

test("cancels the started attempt when Meta returns an unknown response without a code", async () => {
  const { launchSignup } = useWhatsAppConnectionFlow({});

  await launchSignup();
  await vi.waitFor(() => expect(loginCallback).toBeTypeOf("function"));
  loginCallback?.({ status: "unknown" });
  await Promise.resolve();
  await Promise.resolve();

  expect(mocks.cancelConnectionAttempt).toHaveBeenCalledWith({
    attemptId: "attempt-1",
  });
  expect(mocks.beginConnectionAttempt).toHaveBeenCalledWith({
    agentId: "agent-1",
  });
});

test("opens the failure dialog when signup finds the number in another workspace", async () => {
  const message =
    "This WhatsApp phone number is already connected to another workspace.";
  mocks.completeSignup.mockResolvedValueOnce({ status: "error", message });
  const { launchSignup } = useWhatsAppConnectionFlow({});

  await launchSignup();
  await vi.waitFor(() => expect(loginCallback).toBeTypeOf("function"));
  loginCallback?.({
    status: "connected",
    authResponse: { code: "oauth-code" },
  });

  await vi.waitFor(() =>
    expect(mocks.setState).toHaveBeenCalledWith({ kind: "error", message }),
  );
});
