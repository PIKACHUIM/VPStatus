import { Badge } from "antd";
import { useTranslation } from "react-i18next";

type Status = "online" | "offline" | "unknown";
const map: Record<Status, "success" | "error" | "default"> = {
  online: "success", offline: "error", unknown: "default"
};

export default function StatusBadge({ status }: { status: Status }) {
  const { t } = useTranslation();
  return <Badge status={map[status]} text={t(status)} />;
}
