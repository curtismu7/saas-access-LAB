// The AI Guard button on the Request tab renders <PrivilegeCheck /> with no props, so it always sends the component's fixed sample.
// The label must say so (it used to say "the request text", which the page does not show and the button does not send).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PrivilegeCheck from "./PrivilegeCheck";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("PrivilegeCheck label", () => {
  it("says it sends a fixed sample request, and sends that fixed sample", async () => {
    const sent = [];
    vi.stubGlobal("fetch", vi.fn(async (_url, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ error: "x" }), { status: 409, headers: { "Content-Type": "application/json" } }); }));
    render(<PrivilegeCheck />);
    const btn = screen.getByRole("button", { name: /Send a fixed sample request through live Privilege \(AI Guard\)/ });
    expect(btn.textContent).not.toMatch(/request text/);
    fireEvent.click(btn);
    await waitFor(() => expect(sent.length).toBe(1));
    expect(sent[0].text).toMatch(/fare-payments-api/); // the hard-coded sample, not text the page shows
    vi.unstubAllGlobals();
  });
});
