"use client";

import React from "react";
import { CATEGORIES } from "@/lib/schedule";
import { EventFilters, toggleCategory } from "./FilterMenu";

interface Props {
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
}

/** The colour key for event types. Pressing one shows only that type. */
export const TypeList: React.FC<Props> = ({ filters, onChange }) => (
  <div className={`hm-types ${filters.categories.length ? "is-filtering" : ""}`} role="group" aria-label="Show only these event types">
    {CATEGORIES.map(({ id, plural, icon: Icon }) => (
      <button type="button" key={id} data-cat={id} aria-pressed={filters.categories.includes(id)} onClick={() => onChange(toggleCategory(filters, id))}>
        <Icon aria-hidden="true" />{plural}
      </button>
    ))}
  </div>
);
