import type { ColumnDef, FilterFn } from "@tanstack/react-table";
import {
  createSelectColumn,
  createStatusColumn,
  createTextColumn,
} from "@admin/components/entity-list";
import { DutyChartRowActions } from "../components/DutyChartRowActions";
import type { DutyChartEntry } from "../services/dutyChartApi";
import { dutyStatusMap, locationFilterValue } from "./records";

const matchesSelection: FilterFn<DutyChartEntry> = (row, id, values: string[]) =>
  values.includes(row.getValue(id));

export const dutyChartColumns: ColumnDef<DutyChartEntry>[] = [
  createSelectColumn<DutyChartEntry>(),
  createTextColumn<DutyChartEntry>("name", "Name"),
  createTextColumn<DutyChartEntry>("department", "Department"),
  {
    id: "location",
    header: "Seva Location",
    accessorFn: locationFilterValue,
    cell: ({ row }) => <span className="block max-w-48 whitespace-normal break-words">{row.original.sewaLocation}</span>,
    filterFn: matchesSelection,
    enableSorting: false,
  },
  createTextColumn<DutyChartEntry>("date", "Date", { className: "font-mono" }),
  {
    accessorKey: "shift",
    header: "Shift",
    cell: ({ row }) => (
      <span className="capitalize">{String(row.getValue("shift"))}</span>
    ),
    filterFn: matchesSelection,
    enableSorting: false,
  },
  createStatusColumn<DutyChartEntry>(dutyStatusMap),
  {
    id: "actions",
    header: () => <div className="text-right pr-2 font-medium">Action</div>,
    cell: ({ row }) => <DutyChartRowActions row={row} />,
    enableSorting: false,
    enableHiding: false,
  },
];
