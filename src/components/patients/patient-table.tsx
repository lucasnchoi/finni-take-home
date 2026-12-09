import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ageOn, displayName, formatDate, formatDateOfBirth, initials } from "@/lib/format";
import type { ListParams, Patient } from "@/lib/patient-schema";
import { StatusIndicator } from "./status-indicator";

type SortField = ListParams["sort"];

/** The id of a row's actions button, so focus can return to it after a dialog closes. */
export function actionsButtonId(patientId: string): string {
  return `patient-actions-${patientId}`;
}

type SortProps = {
  sort: SortField;
  order: ListParams["order"];
  /** Called with the clicked column; the caller decides the new direction. */
  onSortChange: (sort: SortField) => void;
};

function SortableHead({
  field,
  sort,
  order,
  onSortChange,
  children,
}: SortProps & { field: SortField; children: ReactNode }) {
  const active = sort === field;
  const Icon = !active ? ArrowUpDown : order === "asc" ? ArrowUp : ArrowDown;

  return (
    <TableHead aria-sort={!active ? "none" : order === "asc" ? "ascending" : "descending"}>
      <button
        type="button"
        onClick={() => onSortChange(field)}
        className="-mx-2 inline-flex h-11 items-center gap-1.5 rounded-md px-2 font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {children}
        <Icon className={active ? "size-3.5" : "size-3.5 text-muted-foreground/60"} aria-hidden />
      </button>
    </TableHead>
  );
}

function PatientTableHeader(props: SortProps) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <SortableHead field="name" {...props}>
          Name
        </SortableHead>
        <SortableHead field="date_of_birth" {...props}>
          Date of birth
        </SortableHead>
        <TableHead>Status</TableHead>
        <TableHead>Address</TableHead>
        <SortableHead field="updated_at" {...props}>
          Updated
        </SortableHead>
        <TableHead className="w-0">
          <span className="sr-only">Actions</span>
        </TableHead>
      </TableRow>
    </TableHeader>
  );
}

export function PatientTable({
  patients,
  onDelete,
  ...sortProps
}: SortProps & { patients: Patient[]; onDelete: (patient: Patient) => void }) {
  return (
    <Table>
      <PatientTableHeader {...sortProps} />
      <TableBody>
        {patients.map((patient) => (
          <TableRow key={patient.id}>
            <TableCell>
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback className="text-xs font-medium">{initials(patient)}</AvatarFallback>
                </Avatar>
                <Link
                  href={`/patients/${patient.id}`}
                  className="inline-flex min-h-11 items-center rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {displayName(patient)}
                </Link>
              </div>
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {formatDateOfBirth(patient.date_of_birth)}
              <span className="text-muted-foreground"> · {ageOn(patient.date_of_birth)}</span>
            </TableCell>
            <TableCell>
              <StatusIndicator status={patient.status} />
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {patient.city}, {patient.state} {patient.zip_code}
            </TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">
              {formatDate(patient.updated_at)}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    id={actionsButtonId(patient.id)}
                    variant="ghost"
                    size="icon"
                    aria-label={`Actions for ${displayName(patient)}`}
                  >
                    <MoreHorizontal aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link href={`/patients/${patient.id}`}>Edit</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => onDelete(patient)}>
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Placeholder rows shown while the first page loads. */
export function PatientTableSkeleton({ rows, ...sortProps }: SortProps & { rows: number }) {
  return (
    <Table aria-busy="true">
      <PatientTableHeader {...sortProps} />
      <TableBody>
        {Array.from({ length: rows }, (_, index) => (
          <TableRow key={index} className="hover:bg-transparent">
            <TableCell>
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-36" />
              </div>
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-28" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-24" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-32" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-4 w-20" />
            </TableCell>
            <TableCell />
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
