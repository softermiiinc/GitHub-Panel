import { AuditLogTable } from "@/components/AuditLogTable";
import { PageHeader } from "@/components/PageHeader";

export default function AuditPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Audit Log" description="Track all actions performed through the panel" />
      <AuditLogTable />
    </div>
  );
}
