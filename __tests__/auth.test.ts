jest.mock("../src/lib/supabase", () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      verifyOtp: jest.fn(),
      updateUser: jest.fn(),
      resend: jest.fn(),
    },
  },
}));

import {
  cancelPasswordRecovery,
  resendSignupCode,
  resetPassword,
  signIn,
  signUp,
  verifyResetCode,
  verifySignupCode,
} from "../src/lib/auth";
import { supabase } from "../src/lib/supabase";

const auth = supabase.auth as jest.Mocked<typeof supabase.auth>;

beforeEach(() => {
  jest.clearAllMocks();
});

describe("UniHub Auth Functions", () => {
  it("signs up with full name metadata", async () => {
    auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    });

    await signUp("ali@example.com", "password123", "Ali Student");

    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ali@example.com",
      password: "password123",
      options: { data: { full_name: "Ali Student" } },
    });
  });

  it("verifies signup using a six-digit email OTP and clears local session", async () => {
    auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    });

    auth.signOut.mockResolvedValue({
      error: null,
    });

    await verifySignupCode(" ALI@EXAMPLE.COM ", " 123456 ");

    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: "ali@example.com",
      token: "123456",
      type: "email",
    });

    expect(auth.signOut).toHaveBeenCalledWith({
      scope: "local",
    });
  });

  it("does not sign out when signup OTP verification fails", async () => {
    const error = new Error("Invalid OTP");

    auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error,
    });

    await expect(verifySignupCode("ali@example.com", "123456")).rejects.toBe(
      error,
    );

    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("resends signup confirmation code", async () => {
    auth.resend.mockResolvedValue({
      data: {},
      error: null,
    });

    await resendSignupCode(" ALI@EXAMPLE.COM ");

    expect(auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "ali@example.com",
    });
  });

  it("normalizes email before password reset", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({
      data: {},
      error: null,
    });

    await resetPassword(" ALI@EXAMPLE.COM ");

    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("ali@example.com");
  });

  it("verifies recovery using a six-digit code", async () => {
    auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    });

    await verifyResetCode(" ALI@EXAMPLE.COM ", " 123456 ");

    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: "ali@example.com",
      token: "123456",
      type: "recovery",
    });
  });

  it("throws when Supabase returns an error", async () => {
    const error = new Error("Invalid login credentials");

    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error,
    });

    await expect(signIn("ali@example.com", "wrongpassword")).rejects.toBe(
      error,
    );
  });

  it("cancels password recovery using local sign out", async () => {
    auth.signOut.mockResolvedValue({
      error: null,
    });

    await cancelPasswordRecovery();

    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
