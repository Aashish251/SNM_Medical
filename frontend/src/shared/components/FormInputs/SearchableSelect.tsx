import React, { useEffect, useMemo, useState } from "react";
import { Controller } from "react-hook-form";
import { Label } from "@shared/components/ui/label";
import { Button } from "@shared/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@shared/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@shared/components/ui/command";
import { RequiredMark } from "./FormHelpers";
import { ChevronDown } from "lucide-react";
import { validationRules } from "@shared/lib/formValidation";

interface Option {
  id: number;
  [key: string]: any;
}

interface SearchableSelectProps {
  control: any;
  name: string;
  label: string;
  options: Option[] | string[];
  labelKey: string;
  valueKey: string;
  placeholder?: string;
  required?: boolean;
  rules?: any;
  value?: number | string;
  allowClear?: boolean; // new: whether clear (×) button is shown
  disabled?: boolean; // new: disable the trigger
  noOptionsMessage?: string; // new: customize "no items" message
  onChange?: (val: any) => void; // optional callback when selection changes
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  control,
  name,
  label,
  options,
  labelKey,
  valueKey,
  placeholder = "Select option",
  required = false,
  rules = {},
  value,
  allowClear = true,
  disabled = false,
  noOptionsMessage,
  onChange,
}) => {
  const [openPopover, setOpenPopover] = useState(false);
  const [query, setQuery] = useState("");
  const choices = useMemo(() => {
    const items: { label: string; value: string | number }[] = [];
    if (!Array.isArray(options)) return items;
    for (const option of options) {
      if (typeof option === "string") {
        items.push({ label: option, value: option });
      } else {
        const id: unknown = option[valueKey];
        if (typeof id === "number" || typeof id === "string") {
          items.push({ label: String(option[labelKey] ?? ""), value: id });
        }
      }
    }
    return items;
  }, [options, labelKey, valueKey]);

  const filteredOptions = useMemo(() => {
    const search = query.trim().toLowerCase();
    return search
      ? choices.filter((item) => item.label.toLowerCase().includes(search))
      : choices;
  }, [choices, query]);

  return (
    <div className="space-y-2">
      <Label htmlFor={name} className="text-sm font-medium text-gray-700">
        {label} {required && <RequiredMark />}
      </Label>

      <Controller
        name={name}
        control={control}
        defaultValue={value ?? ""}
        rules={required ? { ...validationRules.required(label), ...rules } : rules}
        render={({ field, fieldState }) => {
          // safe effect for controlled prefill
          useEffect(() => {
            if (value !== undefined && value !== null && !field.value) {
              field.onChange(value);
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
          }, [value]);

          const selectedOption =
            field.value != null && field.value !== ""
              ? choices.find((item) => String(item.value) === String(field.value))
              : null;

          // when selection changes, call optional onChange prop
          const handleSelect = (val: string | number) => {
            field.onChange(val);
            if (onChange) onChange(val);
            setOpenPopover(false);
            setQuery("");
          };

          const showClear = allowClear && selectedOption && !disabled;

          return (
            <>
              <Popover open={openPopover} onOpenChange={setOpenPopover}>
                <div className="relative">
                  <PopoverTrigger asChild>
                    <Button
                      ref={field.ref}
                      id={name}
                      variant="outline"
                      role="combobox"
                      disabled={disabled}
                      aria-expanded={openPopover}
                      aria-controls={`${name}-listbox`}
                      aria-haspopup="listbox"
                      className={`w-full justify-between text-sm font-medium text-gray-700 ${showClear ? "pr-9" : ""}`}
                      type="button"
                    >
                      <span className="truncate">
                        {selectedOption ? selectedOption.label : placeholder}
                      </span>

                      <ChevronDown className="h-4 w-4 font-medium" />
                    </Button>
                  </PopoverTrigger>
                  {showClear && (
                    <button
                      type="button"
                      aria-label="clear selection"
                      onClick={() => handleSelect("")}
                      className="absolute inset-y-0 right-1 px-2 text-gray-400 hover:text-gray-600"
                      title="Clear"
                    >
                      &#x2715;
                    </button>
                  )}
                </div>

                <PopoverContent
                  className="w-full p-0 max-h-72 overflow-hidden"
                  align="start"
                >
                  <Command>
                    <CommandInput
                      placeholder={`Search ${label?.toLowerCase()}...`}
                      value={query}
                      onValueChange={(val) => setQuery(val)}
                      aria-label={`Search ${label}`}
                    />
                    <CommandList id={`${name}-listbox`}>
                      {filteredOptions.length > 0 ? (
                        filteredOptions.map((item) => (
                          <CommandItem
                            className={`text-sm font-medium text-gray-700 hover:text-grey-900 truncate ${item === selectedOption
                              ? "bg-gray-100"
                              : ""
                              }`}
                            key={String(item.value)}
                            value={item.label.toLowerCase()}
                            onSelect={() => handleSelect(item.value)}
                          >
                            {item.label}
                          </CommandItem>
                        ))
                      ) : (
                        <CommandEmpty>
                          {noOptionsMessage ?? `No ${label?.toLowerCase()} found.`}
                        </CommandEmpty>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>

              {fieldState?.error && (
                <p className="text-sm text-red-500 mt-1">{fieldState?.error?.message}</p>
              )}
            </>
          );
        }}
      />
    </div>
  );
};
