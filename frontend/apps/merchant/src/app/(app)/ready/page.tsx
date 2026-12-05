import { RequestList } from "@/components/request-list";

/**
 * Ready for pickup (screen 6) — packed, waiting for a pro to collect.
 *
 * "Collected" used to stay in this tab too, mixed in with what is still
 * waiting. It now has its own "Completed" tab, so this one is purely a to-do
 * list — everything here is, by definition, not done yet.
 */
export default function ReadyPage() {
  return (
    <RequestList
      statuses={["ready"]}
      title="Ready for Pickup"
      description="Packed and waiting for the professional to collect."
      emptyMessage="No requests."
    />
  );
}
