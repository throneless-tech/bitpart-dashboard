"use client";
import { useLingui } from "@lingui/react/macro";

import { useState } from "react";

import { IconButton, Input } from "@chakra-ui/react";
import { LuX } from "react-icons/lu";

import { InputGroup } from "@/app/_components/ui/input-group";

export function SearchInput({ onChange, onClear, placeholder, value, width }) {
  const { t } = useLingui();

  return (
    <InputGroup
      endElement={
        value ? (
          <IconButton
            aria-label={t`Clear search`}
            color="fg"
            onClick={onClear}
            size="2xs"
            variant="ghost"
          >
            <LuX />
          </IconButton>
        ) : null
      }
      width={width}
    >
      <Input
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        size="sm"
        value={value}
      />
    </InputGroup>
  );
}

export default function SearchBox({
  initial = "",
  onSearch,
  placeholder,
  width,
}) {
  const [q, setQ] = useState(initial);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(q.trim());
      }}
    >
      <SearchInput
        onChange={setQ}
        onClear={() => {
          setQ("");
          onSearch("");
        }}
        placeholder={placeholder}
        value={q}
        width={width}
      />
    </form>
  );
}
