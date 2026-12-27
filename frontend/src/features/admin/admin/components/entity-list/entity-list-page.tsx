import { Header } from "@admin/components/layout/header";
import { useMatch } from "react-router-dom";
import { ROUTE_MS_ADMIN_BASE } from "@app/router/routePaths";
import { Main } from "@admin/components/layout/main";
import { ProfileDropdown } from "@admin/components/profile-dropdown";
import { Search } from "@admin/components/search";
import { ThemeSwitch } from "@admin/components/theme-switch";
import { useAdminTableSearch } from "@admin/hooks/use-admin-table-search";
import { EntityListDialogs } from "./entity-list-dialogs";
import { EntityListPrimaryButtons } from "./entity-list-primary-buttons";
import { EntityListProvider } from "./entity-list-provider";
import { EntityListTable } from "./entity-list-table";
import type { EntityListModuleConfig } from "./types";

type EntityListPageProps<T extends { id: string }> = {
  config: EntityListModuleConfig<T>;
};

export function EntityListPage<T extends { id: string }>({
  config,
}: EntityListPageProps<T>) {
  const { search, navigate } = useAdminTableSearch();
  const staffLayout = useMatch(ROUTE_MS_ADMIN_BASE + "/*");

  return (
    <EntityListProvider
      handlers={{
        onPublishToggle: config.onPublishToggle,
      }}
    >
      {!staffLayout && <Header fixed>
        <Search className="me-auto" />
        <ThemeSwitch />
        <ProfileDropdown />
      </Header>}

      <Main className={staffLayout
        ? "@container/content mx-auto flex w-full max-w-7xl flex-col gap-4 pt-24 sm:gap-6"
        : "flex flex-1 flex-col gap-4 sm:gap-6"}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{config.title}</h2>
            <p className="text-muted-foreground">{config.description}</p>
          </div>
          <EntityListPrimaryButtons config={config} />
        </div>
        <EntityListTable config={config} search={search} navigate={navigate} />
      </Main>

      <EntityListDialogs config={config} />
    </EntityListProvider>
  );
}
