import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Header } from "@admin/components/layout/header";
import { Main } from "@admin/components/layout/main";
import { ProfileDropdown } from "@admin/components/profile-dropdown";
import { Search } from "@admin/components/search";
import { ThemeSwitch } from "@admin/components/theme-switch";
import { normalizeApiError } from "@shared/api/errors";
import { MasterSearchProvider } from "./components/master-search-provider";
import { MasterSearchStats } from "./components/master-search-stats";
import { MasterSearchFilterCard } from "./components/master-search-filter-card";
import { MasterSearchRoleCard } from "./components/master-search-role-card";
import { MasterSearchTable } from "./components/master-search-table";
import { MasterSearchDialogs } from "./components/master-search-dialogs";
import { useAdminMasterSearchActions } from "./hooks/use-admin-master-search-actions";
import {
  useAdminMasterSearchFilters,
  useAdminMasterSearchPagination,
} from "./hooks/use-admin-master-search-filters";
import { SELECT_NONE_VALUE } from "./constants";
import { createDefaultSearchPayload, filterValuesToPayload } from "./lib/mappers";
import type { MasterSearchFilterValues } from "./types";

import { MasterSearchApi } from "@shared/services/masterSearchApi";
import { useAppDispatch } from "@app/store/hooks";

export function MasterSearch() {
  const dispatch = useAppDispatch();
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [hasSearched, setHasSearched] = useState(false);

  const {
    sortState,
    setSortState,
    currentPage,
    setCurrentPage,
    pageLimit,
    setPageLimit,
  } = useAdminMasterSearchPagination();

  const {
    form: filterForm,
    searchPayload,
    setSearchPayload,
    resetFilters,
    departmentOptions,
    qualificationOptions,
    sewaLocationOptions,
    stateOptions,
    cityOptions,
  } = useAdminMasterSearchFilters(pageLimit);

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection]
  );

  const {
    users,
    statistics,
    totalRecords,
    isFetching,
    isError,
    error,
    isApproving,
    isUpdatingRole,
    isExporting,
    approveUser,
    onExport,
    roleForm,
    onRoleSubmit,
    isDeleteSelected,
  } = useAdminMasterSearchActions({
    searchPayload,
    selectedIds,
    onClearSelection: () => setRowSelection({}),
    skip: !hasSearched,
  });

  const handleSearchSubmit = (values: MasterSearchFilterValues) => {
    const hasParams = Boolean(
      values.searchTerm?.trim() ||
      (values.departmentId && values.departmentId !== SELECT_NONE_VALUE) ||
      (values.qualificationId && values.qualificationId !== SELECT_NONE_VALUE) ||
      (values.sewaLocation && values.sewaLocation !== SELECT_NONE_VALUE) ||
      (values.stateId && values.stateId !== SELECT_NONE_VALUE) ||
      (values.cityId && values.cityId !== SELECT_NONE_VALUE) ||
      (values.passEntry && values.passEntry !== SELECT_NONE_VALUE) ||
      (values.isPresent && values.isPresent !== SELECT_NONE_VALUE)
    );

    const payload = hasParams
      ? filterValuesToPayload(values, pageLimit, sortState.column, sortState.direction)
      : { ...createDefaultSearchPayload(pageLimit), sortBy: "regId", sortOrder: "DESC" as const };
    if (!hasParams) setSortState({ column: "regId", direction: "DESC" });
    setSearchPayload(payload);
    void dispatch(MasterSearchApi.endpoints.masterSearch.initiate(payload, { subscribe: false, forceRefetch: true }));
    setHasSearched(true);
    setCurrentPage(1);
    setRowSelection({});
  };

  const handleResetFilters = () => {
    resetFilters();
    setHasSearched(false);
    setCurrentPage(1);
    setRowSelection({});
    setSortState({ column: "regId", direction: "DESC" });
  };

  useEffect(() => {
    if (!hasSearched) return;
    setSearchPayload((prev) => ({
      ...prev,
      sortBy: sortState.column || "regId",
      sortOrder: sortState.direction,
      page: 1,
    }));
    setCurrentPage(1);
  }, [hasSearched, setCurrentPage, setSearchPayload, sortState.column, sortState.direction]);

  useEffect(() => {
    if (!hasSearched) return;
    setSearchPayload((prev) => ({
      ...prev,
      page: currentPage,
      limit: pageLimit,
    }));
  }, [currentPage, hasSearched, pageLimit, setSearchPayload]);

  useEffect(() => {
    if (isError && error) {
      toast.error(normalizeApiError(error).message);
    }
  }, [error, isError]);

  return (
    <MasterSearchProvider>
      {/* Top Navigation Bar matching Figma UI */}
      <Header fixed className="border-b border-slate-100 dark:border-slate-800">
        <Search className="me-auto max-w-md" />

        <div className="flex items-center gap-2 sm:gap-3">

          {/* Theme Switcher */}
          <ThemeSwitch />

          {/* User Profile Summary */}
          <div className="flex items-center gap-2.5 border-l border-slate-200 pl-2.5 dark:border-slate-700">
            <ProfileDropdown />
          </div>
        </div>
      </Header>

      {/* Main Content Area */}
      <Main className="flex flex-1 flex-col gap-4 sm:gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Master Search
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter and manage all registered users in one place.
          </p>
        </div>

        {/* 1. Stat Summary Cards & Quote Banner */}
        <MasterSearchStats statistics={statistics} hasSearched={hasSearched} />

        {/* 2. Inline Collapsible "Filter User" Card */}
        <MasterSearchFilterCard
          form={filterForm}
          onSubmit={handleSearchSubmit}
          onReset={handleResetFilters}
          isFetching={isFetching}
          departmentOptions={departmentOptions}
          qualificationOptions={qualificationOptions}
          sewaLocationOptions={sewaLocationOptions}
          stateOptions={stateOptions}
          cityOptions={cityOptions}
        />

        {/* 3. Inline Collapsible "Add User Role" Card */}
        <MasterSearchRoleCard
          form={roleForm}
          onSubmit={onRoleSubmit}
          isUpdatingRole={isUpdatingRole}
          selectedCount={selectedIds.length}
          isDeleteSelected={isDeleteSelected}
          sewaLocationOptions={sewaLocationOptions}
        />

        {/* 4. "User List" Table / Card View Section */}
        <MasterSearchTable
          data={users}
          totalRecords={totalRecords}
          currentPage={currentPage}
          pageLimit={pageLimit}
          onPageChange={(page) => {
            setCurrentPage(page);
            setRowSelection({});
          }}
          onPageLimitChange={(limit) => {
            setPageLimit(limit);
            setCurrentPage(1);
          }}
          sortState={sortState}
          onSortChange={setSortState}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onApprove={(regId) => {
            void approveUser(regId);
          }}
          isApproving={isApproving}
          isFetching={isFetching}
          onExport={() => {
            void onExport();
          }}
          isExporting={isExporting}
          hasSearched={hasSearched}
        />

        {/* Fallback dialogs for modal triggers if invoked via shortcuts */}
        <MasterSearchDialogs
          filterForm={filterForm}
          onFilterSubmit={handleSearchSubmit}
          isFetching={isFetching}
          departmentOptions={departmentOptions}
          qualificationOptions={qualificationOptions}
          sewaLocationOptions={sewaLocationOptions}
          stateOptions={stateOptions}
          cityOptions={cityOptions}
          roleForm={roleForm}
          onRoleSubmit={onRoleSubmit}
          isUpdatingRole={isUpdatingRole}
          selectedCount={selectedIds.length}
          isDeleteSelected={isDeleteSelected}
        />
      </Main>
    </MasterSearchProvider>
  );
}

export default MasterSearch;
