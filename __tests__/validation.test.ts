import {
    listingSchema,
    loginSchema,
    profileSchema,
    registerSchema,
    resetCodeSchema
} from "../src/lib/validation";

describe("UniHub Validation", () => {
  describe("Login", () => {
    it("accepts valid login details", () => {
      expect(
        loginSchema.safeParse({
          email: "student@example.com",
          password: "password123",
        }).success,
      ).toBe(true);
    });

    it("rejects invalid email", () => {
      expect(
        loginSchema.safeParse({
          email: "invalid-email",
          password: "password123",
        }).success,
      ).toBe(false);
    });
  });

  describe("Registration", () => {
    it("rejects passwords that do not match", () => {
      expect(
        registerSchema.safeParse({
          fullName: "Ali Student",
          email: "ali@example.com",
          password: "password123",
          confirmPassword: "different123",
        }).success,
      ).toBe(false);
    });
  });

  describe("Forgot Password", () => {
    it("accepts a valid six-digit OTP", () => {
      expect(resetCodeSchema.safeParse({ code: "123456" }).success).toBe(true);
    });

    it("rejects an OTP with the wrong length", () => {
      expect(resetCodeSchema.safeParse({ code: "12345" }).success).toBe(false);
    });

    it("rejects non-numeric OTP", () => {
      expect(resetCodeSchema.safeParse({ code: "12AB56" }).success).toBe(false);
    });
  });

  describe("Listing", () => {
    const validListing = {
      title: "Calculus Textbook",
      price: "25.50",
      description: "Good condition",
      categoryId: 1,
      condition: "used" as const,
      location: "UiTM Machang",
      listingType: "used" as const,
      stockQuantity: "1",
    };

    it("accepts valid listing details", () => {
      expect(listingSchema.safeParse(validListing).success).toBe(true);
    });

    it("rejects an invalid price", () => {
      expect(
        listingSchema.safeParse({
          ...validListing,
          price: "-25",
        }).success,
      ).toBe(false);
    });

    it("rejects a title that is too short", () => {
      expect(
        listingSchema.safeParse({
          ...validListing,
          title: "AB",
        }).success,
      ).toBe(false);
    });
  });

  describe("Profile", () => {
    it("accepts a valid Malaysian phone number", () => {
      expect(
        profileSchema.safeParse({
          fullName: "Ali Student",
          phone: "0123456789",
        }).success,
      ).toBe(true);
    });
  });
});
