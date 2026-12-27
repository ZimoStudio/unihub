jest.mock("../src/lib/supabase", () => ({
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

import {
    acceptCodOrderRequest,
    calculateCodOrderTotal,
    cancelCodOrderRequest,
    saveCodOrderRequest,
} from "../src/lib/chat";
import { restockListing } from "../src/lib/listings";
import { addSaved, CART_LIMIT, removeSaved } from "../src/lib/saved";
import { supabase } from "../src/lib/supabase";

const db = supabase as any;

let queryResult: { error: any };

const queryBuilder = {
  insert: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  then: (resolve: any, reject: any) =>
    Promise.resolve(queryResult).then(resolve, reject),
};

beforeEach(() => {
  jest.clearAllMocks();

  queryResult = { error: null };
  db.from.mockReturnValue(queryBuilder);
});

describe("Cart services", () => {
  it("uses the expected cart limit", () => {
    expect(CART_LIMIT).toBe(20);
  });

  it("adds an item to cart", async () => {
    await addSaved("cart_items", "user-1", "listing-1");

    expect(db.from).toHaveBeenCalledWith("cart_items");
    expect(queryBuilder.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      listing_id: "listing-1",
    });
  });

  it("ignores duplicate saved items", async () => {
    queryResult = { error: { code: "23505" } };

    await expect(
      addSaved("cart_items", "user-1", "listing-1"),
    ).resolves.toBeUndefined();
  });

  it("throws other cart insertion errors", async () => {
    const error = { code: "42501", message: "Permission denied" };
    queryResult = { error };

    await expect(addSaved("cart_items", "user-1", "listing-1")).rejects.toBe(
      error,
    );
  });

  it("removes an item belonging to the user", async () => {
    await removeSaved("cart_items", "user-1", "listing-1");

    expect(db.from).toHaveBeenCalledWith("cart_items");
    expect(queryBuilder.delete).toHaveBeenCalled();
    expect(queryBuilder.eq).toHaveBeenNthCalledWith(1, "user_id", "user-1");
    expect(queryBuilder.eq).toHaveBeenNthCalledWith(
      2,
      "listing_id",
      "listing-1",
    );
  });
});

describe("COD services", () => {
  it("calculates the total of multiple items", () => {
    expect(
      calculateCodOrderTotal([
        { quantity: 2, unit_price: 10 },
        { quantity: 3, unit_price: 5 },
      ]),
    ).toBe(35);
  });

  it("rejects a COD proposal without a handover method", async () => {
    await expect(
      saveCodOrderRequest("conversation-1", [
        { listing_id: "listing-1", quantity: 1 },
      ]),
    ).rejects.toThrow("Please select a COD handover method.");

    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("saves a COD proposal with handover details", async () => {
    db.rpc.mockResolvedValue({
      data: "request-1",
      error: null,
    });

    const handover = {
      method: "meetup" as const,
      general_location: "UiTM Machang",
      meetup_location: "Library",
    };

    const result = await saveCodOrderRequest(
      "conversation-1",
      [{ listing_id: "listing-1", quantity: 2 }],
      undefined,
      handover,
    );

    expect(result).toBe("request-1");
    expect(db.rpc).toHaveBeenCalledWith("save_cod_order_request", {
      p_conversation_id: "conversation-1",
      p_items: [{ listing_id: "listing-1", quantity: 2 }],
      p_request_id: null,
      p_handover: handover,
    });
  });

  it("cancels a COD proposal", async () => {
    db.rpc.mockResolvedValue({ error: null });

    await cancelCodOrderRequest("request-1");

    expect(db.rpc).toHaveBeenCalledWith("cancel_cod_order_request", {
      p_request_id: "request-1",
    });
  });

  it("accepts a COD proposal", async () => {
    db.rpc.mockResolvedValue({
      data: "transaction-1",
      error: null,
    });

    const result = await acceptCodOrderRequest("request-1");

    expect(result).toBe("transaction-1");
    expect(db.rpc).toHaveBeenCalledWith("accept_cod_order_request", {
      p_request_id: "request-1",
    });
  });
});

describe("Listing restock", () => {
  it.each([0, -1, 1.5, NaN])(
    "rejects invalid restock quantity: %s",
    async (quantity) => {
      await expect(restockListing("listing-1", quantity)).rejects.toThrow(
        "Restock quantity must be a positive whole number",
      );

      expect(db.rpc).not.toHaveBeenCalled();
    },
  );

  it("calls the restock RPC with a valid quantity", async () => {
    db.rpc.mockResolvedValue({
      data: "8",
      error: null,
    });

    const result = await restockListing("listing-1", 3);

    expect(result).toBe(8);
    expect(db.rpc).toHaveBeenCalledWith("restock_stock_listing", {
      p_listing_id: "listing-1",
      p_quantity: 3,
    });
  });
});
