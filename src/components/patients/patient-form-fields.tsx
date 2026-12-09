"use client";

import { CalendarIcon } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateOfBirth, parseLocalDate, toDateString } from "@/lib/format";
import { STATUS_LABELS, type PatientFormValues, type PatientStatus } from "@/lib/patient-schema";
import { US_STATES } from "@/lib/us-states";
import { cn } from "@/lib/utils";
import { StatusSegmented } from "./status-segmented";

type TextFieldName = Exclude<keyof PatientFormValues, "status" | "state" | "date_of_birth">;

const EARLIEST_BIRTH_MONTH = new Date(1900, 0, 1);

function Optional() {
  return <span className="font-normal text-muted-foreground">(optional)</span>;
}

function TextField({
  name,
  label,
  optional = false,
  className,
  ...inputProps
}: {
  name: TextFieldName;
  label: string;
  optional?: boolean;
} & Omit<ComponentProps<typeof Input>, "name" | "id">) {
  const id = useId();
  const { register, formState } = useFormContext<PatientFormValues>();
  const message = formState.errors[name]?.message;

  return (
    <Field data-invalid={Boolean(message)} className={cn("gap-2", className)}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && <Optional />}
      </FieldLabel>
      <Input
        id={id}
        autoComplete="off"
        aria-invalid={Boolean(message)}
        aria-describedby={message ? `${id}-error` : undefined}
        {...inputProps}
        {...register(name)}
      />
      {message && <FieldError id={`${id}-error`}>{message}</FieldError>}
    </Field>
  );
}

function StateField({ className }: { className?: string }) {
  const id = useId();
  const { control } = useFormContext<PatientFormValues>();

  return (
    <Controller
      control={control}
      name="state"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={cn("gap-2", className)}>
          <FieldLabel htmlFor={id}>State</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger
              id={id}
              ref={field.ref}
              onBlur={field.onBlur}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.error ? `${id}-error` : undefined}
              className="w-full"
            >
              <SelectValue placeholder="Select" />
            </SelectTrigger>
            <SelectContent>
              {US_STATES.map((state) => (
                <SelectItem key={state.code} value={state.code}>
                  {state.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldState.error && (
            <FieldError id={`${id}-error`}>{fieldState.error.message}</FieldError>
          )}
        </Field>
      )}
    />
  );
}

function DateOfBirthField({ className }: { className?: string }) {
  const id = useId();
  const { control } = useFormContext<PatientFormValues>();
  const [open, setOpen] = useState(false);
  // Computed once on the client, so the calendar cannot offer a future date.
  const [today] = useState(() => new Date());

  return (
    <Controller
      control={control}
      name="date_of_birth"
      render={({ field, fieldState }) => {
        // A Date exists only inside the picker; the form value stays a YYYY-MM-DD string.
        const selected = parseLocalDate(field.value);

        return (
          <Field data-invalid={fieldState.invalid} className={cn("gap-2", className)}>
            <FieldLabel htmlFor={id}>Date of birth</FieldLabel>
            <Popover
              open={open}
              onOpenChange={(next) => {
                setOpen(next);
                if (!next) field.onBlur();
              }}
            >
              <PopoverTrigger asChild>
                <Button
                  id={id}
                  ref={field.ref}
                  type="button"
                  variant="outline"
                  aria-invalid={fieldState.invalid}
                  aria-describedby={fieldState.error ? `${id}-error` : undefined}
                  className={cn(
                    "w-full justify-between px-3 font-normal",
                    !selected && "text-muted-foreground",
                  )}
                >
                  {selected ? formatDateOfBirth(field.value) : "Select a date"}
                  <CalendarIcon className="text-muted-foreground" aria-hidden />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto p-0">
                <Calendar
                  mode="single"
                  // Month and year dropdowns: a birth date is usually decades back.
                  captionLayout="dropdown"
                  selected={selected}
                  defaultMonth={selected ?? today}
                  startMonth={EARLIEST_BIRTH_MONTH}
                  endMonth={today}
                  disabled={{ before: EARLIEST_BIRTH_MONTH, after: today }}
                  autoFocus
                  onSelect={(date) => {
                    if (!date) return;
                    field.onChange(toDateString(date));
                    setOpen(false);
                  }}
                  className="[--cell-size:--spacing(11)]"
                />
              </PopoverContent>
            </Popover>
            {fieldState.error && (
              <FieldError id={`${id}-error`}>{fieldState.error.message}</FieldError>
            )}
          </Field>
        );
      }}
    />
  );
}

function StatusField({ savedStatus }: { savedStatus?: PatientStatus }) {
  const id = useId();
  const { control } = useFormContext<PatientFormValues>();

  return (
    <Controller
      control={control}
      name="status"
      render={({ field }) => {
        const hint =
          savedStatus === undefined
            ? "New patients start as Inquiry"
            : field.value !== savedStatus
              ? `Changed from ${STATUS_LABELS[savedStatus]}, not yet saved`
              : null;

        return (
          <Field className="gap-2">
            <FieldLabel id={`${id}-label`}>Status</FieldLabel>
            <StatusSegmented
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              aria-labelledby={`${id}-label`}
              aria-describedby={hint ? `${id}-hint` : undefined}
            />
            {hint && (
              <FieldDescription id={`${id}-hint`} aria-live="polite">
                {hint}
              </FieldDescription>
            )}
          </Field>
        );
      }}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

/**
 * The patient fields, shared by the add sheet and the edit page so both validate
 * and behave the same. Must be rendered inside a react-hook-form FormProvider.
 *
 * `savedStatus` is the status stored on the server, on the edit page only.
 */
export function PatientFormFields({
  layout,
  savedStatus,
}: {
  layout: "sheet" | "page";
  savedStatus?: PatientStatus;
}) {
  const name = (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="first_name" label="First name" />
        <TextField name="middle_name" label="Middle name" optional />
      </div>
      <TextField name="last_name" label="Last name" />
    </>
  );

  const details = (
    <>
      <DateOfBirthField className="sm:max-w-56" />
      <StatusField savedStatus={savedStatus} />
    </>
  );

  const address = (
    <>
      <TextField name="address_line1" label="Address line 1" />
      <TextField name="address_line2" label="Address line 2" optional />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
        <TextField name="city" label="City" />
        <StateField />
        <TextField name="zip_code" label="ZIP code" inputMode="numeric" />
      </div>
    </>
  );

  if (layout === "page") {
    return (
      <div className="flex flex-col gap-8">
        <Section title="Name">{name}</Section>
        <Section title="Details">{details}</Section>
        <Section title="Address">{address}</Section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {name}
      {details}
      {address}
    </div>
  );
}
