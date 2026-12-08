import { Navigate, Route, Routes } from "react-router-dom";
import { RoleGate } from "../auth/RoleGate";
import { useAuth } from "../auth/AuthProvider";
import { homePath } from "../auth/types";
import { Shell } from "../layout/Shell";
import { AuditPage } from "../pages/AuditPage";
import { CatalogPage } from "../pages/CatalogPage";
import { ClaimsPage } from "../pages/ClaimsPage";
import { DeskClaimPage } from "../pages/DeskClaimPage";
import { DeskClaimsPage } from "../pages/DeskClaimsPage";
import { HandoverPage } from "../pages/HandoverPage";
import { IntakePage } from "../pages/IntakePage";
import { ItemPage } from "../pages/ItemPage";
import { LostNewPage } from "../pages/LostNewPage";
import { LostPage } from "../pages/LostPage";
import { LostReportPage } from "../pages/LostReportPage";
import { QuarterPage } from "../pages/QuarterPage";
import { RetentionPage } from "../pages/RetentionPage";
import { UsersPage } from "../pages/UsersPage";

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homePath(user.role) : "/"} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route element={<RoleGate allow={["student"]} />}>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/items/:id" element={<ItemPage />} />
          <Route path="/lost" element={<LostPage />} />
          <Route path="/lost/new" element={<LostNewPage />} />
          <Route path="/lost/:id" element={<LostReportPage />} />
          <Route path="/claims" element={<ClaimsPage />} />
        </Route>

        <Route element={<RoleGate allow={["desk_admin"]} />}>
          <Route path="/desk/catalog" element={<CatalogPage desk />} />
          <Route path="/desk/items/:id" element={<ItemPage desk />} />
          <Route path="/desk/claims" element={<DeskClaimsPage />} />
          <Route path="/desk/claims/:id" element={<DeskClaimPage />} />
          <Route path="/desk/intake" element={<IntakePage />} />
          <Route path="/desk/handover" element={<HandoverPage />} />
        </Route>

        <Route element={<RoleGate allow={["sys_admin"]} />}>
          <Route path="/admin" element={<QuarterPage />} />
          <Route path="/admin/users" element={<UsersPage />} />
          <Route path="/admin/retention" element={<RetentionPage />} />
          <Route path="/admin/audit" element={<AuditPage />} />
        </Route>

        <Route path="*" element={<HomeRedirect />} />
      </Route>
    </Routes>
  );
}
