import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InfiniteSentinel } from "@/components/InfiniteSentinel";

describe("InfiniteSentinel", () => {
  it("offers a manual load-more fallback", async () => {
    const onLoadMore = vi.fn();
    const user = userEvent.setup();
    render(
      <InfiniteSentinel
        hasNextPage
        isFetchingNextPage={false}
        hasItems
        onLoadMore={onLoadMore}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it("shows the loading state", () => {
    render(
      <InfiniteSentinel hasNextPage isFetchingNextPage hasItems onLoadMore={vi.fn()} />,
    );
    expect(screen.getByText("Cargando más tareas…")).toBeInTheDocument();
  });

  it("shows the end-of-list state", () => {
    render(
      <InfiniteSentinel
        hasNextPage={false}
        isFetchingNextPage={false}
        hasItems
        onLoadMore={vi.fn()}
      />,
    );
    expect(screen.getByText("Has llegado al final")).toBeInTheDocument();
  });

  it("renders nothing when there are no items", () => {
    const { container } = render(
      <InfiniteSentinel
        hasNextPage={false}
        isFetchingNextPage={false}
        hasItems={false}
        onLoadMore={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
