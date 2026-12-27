import { lazy, Suspense } from "react";
import LoadingSpinner from "@shared/components/LoadingSpinner";

const AdminLayoutContent = lazy(() => import("./AdminLayoutContent"));

export function AdminLayout() {
  return <Suspense fallback={<LoadingSpinner />}><AdminLayoutContent /></Suspense>;
}
