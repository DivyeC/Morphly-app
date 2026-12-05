import { render, screen, fireEvent } from "@testing-library/react";
import { MorphlyErrorVideo } from "./MorphlyErrorVideo";

function createMockCanvasContext() {
  const fillTextCalls = [];
  const gradient = { addColorStop: jest.fn() };
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillRect: jest.fn(),
    beginPath: jest.fn(),
    closePath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    quadraticCurveTo: jest.fn(),
    arc: jest.fn(),
    roundRect: jest.fn(),
    stroke: jest.fn(),
    fill: jest.fn(),
    save: jest.fn(),
    restore: jest.fn(),
    translate: jest.fn(),
    rotate: jest.fn(),
    createRadialGradient: jest.fn(() => gradient),
    createLinearGradient: jest.fn(() => gradient),
    measureText: jest.fn((text) => ({ width: String(text).length * 7 })),
    fillText: jest.fn((text) => {
      fillTextCalls.push(String(text));
    }),
  };
  return { ctx, fillTextCalls };
}

describe("MorphlyErrorVideo", () => {
  let getContextSpy;
  let mockCtx;

  beforeEach(() => {
    mockCtx = createMockCanvasContext();
    getContextSpy = jest
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockImplementation(() => mockCtx.ctx);
  });

  afterEach(() => {
    getContextSpy.mockRestore();
  });

  test("renders apology video frame, controls, and relevant error message", () => {
    const onRetry = jest.fn();
    const onInspectCode = jest.fn();
    const errMsg = "Manim cloud compilation failed: NameError: name 'ShowCreation' is not defined";

    render(
      <MorphlyErrorVideo
        error={errMsg}
        aspectRatio="16:9"
        onRetry={onRetry}
        onInspectCode={onInspectCode}
        hasCode={true}
      />
    );

    const canvas = screen.getByLabelText("Video Generation Failed - Morphly is sorry");
    expect(canvas).toBeInTheDocument();
    expect(screen.getByText(/GENERATION FAILED \/\/ MORPHLY IS SORRY/i)).toBeInTheDocument();
    expect(screen.getByText(errMsg)).toBeInTheDocument();

    // Scrub timeline to the diagnostic reveal timestamp (50% = 00:03)
    const slider = screen.getByRole("slider", { name: /error video timeline/i });
    slider.getBoundingClientRect = () => ({ left: 0, width: 200 });
    fireEvent.click(slider, { clientX: 100 });

    expect(mockCtx.fillTextCalls).toContain("MORPHLY STUDIO // RENDER INTERRUPTED");
    expect(mockCtx.fillTextCalls).toContain("Video Generation Failed");
    expect(mockCtx.fillTextCalls).toContain("Morphly is sorry.");
    expect(mockCtx.fillTextCalls).toContain("RELEVANT ERROR MESSAGE:");
    expect(
      mockCtx.fillTextCalls.some((line) => line.includes("NameError:"))
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /INSPECT CODE/i }));
    expect(onInspectCode).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /RE-TRY GENERATION/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("wraps long unbroken error strings and hides inspect code when absent", () => {
    const unbrokenError = "https://integrate.api.nvidia.com/v1/chat/completions/" + "x".repeat(160);
    render(
      <MorphlyErrorVideo
        error={unbrokenError}
        aspectRatio="9:16"
        onRetry={jest.fn()}
        onInspectCode={jest.fn()}
        hasCode={false}
        retryLabel="RE-TRY COMPILE"
      />
    );

    const slider = screen.getByRole("slider", { name: /error video timeline/i });
    slider.getBoundingClientRect = () => ({ left: 0, width: 200 });
    fireEvent.click(slider, { clientX: 120 });

    expect(screen.queryByRole("button", { name: /INSPECT CODE/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /RE-TRY COMPILE/i })).toBeInTheDocument();
    expect(
      mockCtx.fillTextCalls.some((line) => line.startsWith("https://"))
    ).toBe(true);
  });
});
