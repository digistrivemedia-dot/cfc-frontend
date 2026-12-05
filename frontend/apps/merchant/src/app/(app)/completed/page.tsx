import { RequestList } from "@/components/request-list";

/** Completed — collected by the pro, with an invoice available for each. */
export default function CompletedPage() {
  return (
    <RequestList
      statuses={["collected"]}
      title="Completed"
      description="Finished requests, with the invoice you can download for each."
      emptyMessage="Nothing completed yet."
    />
  );
}
