"use client";

import {
  Calendar,
  DateField,
  DatePicker,
  Input,
  Label,
  ListBox,
  NumberField,
  Select,
  TextArea,
  TextField,
  TimeField,
} from "@heroui/react";
import {
  type CalendarDate,
  type DateValue,
  getLocalTimeZone,
  now,
  parseAbsoluteToLocal,
  parseDate,
  type ZonedDateTime,
} from "@internationalized/date";
import type { TimeValue } from "react-aria-components";
import { useReady } from "@/lib/storage/hooks";
import { placeholderFor } from "@/lib/request/placeholder";
import { ChoiceGroup } from "./ChoiceGroup";
import { FieldHelp, FieldName, fieldId, type FieldProps } from "./FieldParts";

const asString = (value: FieldProps["value"]) => (typeof value === "string" ? value : "");

export function StringField(props: FieldProps & { multiline?: boolean }) {
  const { field, value, onChange, multiline } = props;
  const placeholder = placeholderFor(field);
  return (
    <TextField fullWidth value={asString(value)} onChange={(v) => onChange(v === "" ? undefined : v)}>
      <Label>
        <FieldName field={field} />
      </Label>
      {multiline ? (
        <TextArea fullWidth rows={3} placeholder={placeholder} />
      ) : (
        <Input fullWidth placeholder={placeholder} />
      )}
      <FieldHelp field={field} />
    </TextField>
  );
}

export function NumberInput(props: FieldProps & { min?: number; max?: number; integer: boolean }) {
  const { field, value, onChange, min, max, integer } = props;
  return (
    <NumberField
      fullWidth
      value={typeof value === "number" ? value : NaN}
      onChange={(v) => onChange(Number.isNaN(v) ? undefined : v)}
      minValue={min}
      maxValue={max}
      formatOptions={{ useGrouping: false, maximumFractionDigits: integer ? 0 : 20 }}
    >
      <Label>
        <FieldName field={field} />
      </Label>
      <NumberField.Group>
        <NumberField.DecrementButton />
        <NumberField.Input placeholder={placeholderFor(field)} />
        <NumberField.IncrementButton />
      </NumberField.Group>
      <FieldHelp field={field} />
    </NumberField>
  );
}

const BOOLEAN = [
  { id: "unset", label: "Not set" },
  { id: "true", label: "True" },
  { id: "false", label: "False" },
];

export function BooleanField(props: FieldProps) {
  const { field, value, onChange } = props;
  const id = `${fieldId(props)}-name`;
  return (
    <div className="flex flex-col gap-1.5">
      <div id={id} className="text-sm font-medium">
        <FieldName field={field} />
      </div>
      <ChoiceGroup
        labelledBy={id}
        options={BOOLEAN}
        value={typeof value === "boolean" ? String(value) : "unset"}
        onChange={(choice) => onChange(choice === "unset" ? undefined : choice === "true")}
      />
      <FieldHelp field={field} />
    </div>
  );
}

const UNSET = "__unset";

export function EnumField(props: FieldProps & { options: string[] }) {
  const { field, value, onChange, options } = props;
  return (
    <Select
      fullWidth
      placeholder={placeholderFor(field)}
      value={typeof value === "string" ? value : null}
      onChange={(key) => onChange(key === null || key === UNSET ? undefined : String(key))}
    >
      <Label>
        <FieldName field={field} />
      </Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <FieldHelp field={field} />
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={UNSET} textValue="Not set" className="text-muted">
            Not set
          </ListBox.Item>
          {options.map((option) => (
            <ListBox.Item key={option} id={option} textValue={option}>
              {option}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function read<T>(parse: (text: string) => T, value: FieldProps["value"]): T | null {
  if (typeof value !== "string") return null;
  try {
    return parse(value);
  } catch {
    return null;
  }
}

export function DateInput(props: FieldProps) {
  return (
    <PickerFrame
      {...props}
      value={read(parseDate, props.value)}
      onChange={(date) => props.onChange((date as CalendarDate | null)?.toString())}
    />
  );
}

export function DateTimeInput(props: FieldProps) {
  const ready = useReady();
  const zone = getLocalTimeZone();
  return (
    <PickerFrame
      {...props}
      withTime
      // The server cannot know the reader's time zone, so the value appears once the page is live.
      value={ready ? read(parseAbsoluteToLocal, props.value) : null}
      placeholderValue={ready ? now(zone).set({ minute: 0, second: 0, millisecond: 0 }) : undefined}
      onChange={(date) => props.onChange((date as ZonedDateTime | null)?.toAbsoluteString())}
    />
  );
}

type PickerProps = Omit<FieldProps, "value" | "onChange"> & {
  value: DateValue | null;
  onChange: (value: DateValue | null) => void;
  placeholderValue?: DateValue;
  withTime?: boolean;
};

function PickerFrame({ field, value, onChange, placeholderValue, withTime = false }: PickerProps) {
  return (
    <DatePicker
      className="w-full"
      value={value}
      onChange={onChange}
      placeholderValue={placeholderValue}
      granularity={withTime && placeholderValue ? "minute" : "day"}
      hideTimeZone
    >
      {({ state }) => (
        <>
          <Label>
            <FieldName field={field} />
          </Label>
          <DateField.Group fullWidth>
            <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
            <DateField.Suffix>
              <DatePicker.Trigger>
                <DatePicker.TriggerIndicator />
              </DatePicker.Trigger>
            </DateField.Suffix>
          </DateField.Group>
          <FieldHelp field={field} />
          <DatePicker.Popover className="flex flex-col gap-3">
            <Calendar aria-label={field.name}>
              <Calendar.Header>
                <Calendar.YearPickerTrigger>
                  <Calendar.YearPickerTriggerHeading />
                  <Calendar.YearPickerTriggerIndicator />
                </Calendar.YearPickerTrigger>
                <Calendar.NavButton slot="previous" />
                <Calendar.NavButton slot="next" />
              </Calendar.Header>
              <Calendar.Grid>
                <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
                <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
              </Calendar.Grid>
              <Calendar.YearPickerGrid>
                <Calendar.YearPickerGridBody>
                  {({ year }) => <Calendar.YearPickerCell year={year} />}
                </Calendar.YearPickerGridBody>
              </Calendar.YearPickerGrid>
            </Calendar>
            {withTime && (
              <TimeField
                aria-label="Time"
                granularity="minute"
                hideTimeZone
                value={state.timeValue}
                onChange={(time) => time && state.setTimeValue(time as TimeValue)}
              >
                <TimeField.Group>
                  <TimeField.Input>{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input>
                </TimeField.Group>
              </TimeField>
            )}
          </DatePicker.Popover>
        </>
      )}
    </DatePicker>
  );
}
