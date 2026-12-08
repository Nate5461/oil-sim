import data from "@/data/wti_daily.json";

/** The data credit, shown on every page. */
export function Footer() {
  return (
    <footer className="border-t border-border">
      <p className="mx-auto w-full max-w-3xl px-6 py-6 text-sm text-subtle">
        Price data: U.S. Energy Information Administration (Thomson Reuters), retrieved{" "}
        {data.retrieved}.
      </p>
    </footer>
  );
}
