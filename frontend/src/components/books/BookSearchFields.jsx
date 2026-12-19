import { useState } from "react";
import {
  Autocomplete,
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormLabel,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  TextField,
} from "@mui/material";

const textOptions = [
  ["title", "Title", "titles"],
  ["authors", "Author", "authors"],
  ["category", "Category", "categories"],
  ["keywords", "Keywords", "keywords"],
];

export function BookSearchFields({ filters, setFilters, options }) {
  const [anyTime, setAnyTime] = useState(!filters.dateFrom && !filters.dateTo);

  function update(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function toggleAnyTime(event) {
    const enabled = event.target.checked;
    setAnyTime(enabled);

    if (enabled) {
      setFilters((current) => ({ ...current, dateFrom: "", dateTo: "" }));
    }
  }

  return (
    <>
      {textOptions.map(([name, label, optionName]) => (
        <Autocomplete
          key={name}
          freeSolo
          options={options[optionName] || []}
          inputValue={filters[name]}
          onInputChange={(_event, value) => update(name, value)}
          renderInput={(params) => <TextField {...params} label={label} />}
        />
      ))}

      <TextField
        label="Price more than"
        type="number"
        value={filters.priceMin}
        onChange={(event) => update("priceMin", event.target.value)}
        inputProps={{ min: 0, step: 0.01 }}
      />
      <TextField
        label="Price less than"
        type="number"
        value={filters.priceMax}
        onChange={(event) => update("priceMax", event.target.value)}
        inputProps={{ min: 0, step: 0.01 }}
      />

      <TextField
        label="Search for"
        value={filters.searchFor}
        onChange={(event) => update("searchFor", event.target.value)}
      />
      <FormControl>
        <InputLabel id="book-search-within-label">Within</InputLabel>
        <Select
          labelId="book-search-within-label"
          value={filters.within}
          label="Within"
          onChange={(event) => update("within", event.target.value)}
        >
          <MenuItem value="anywhere">Anywhere</MenuItem>
          <MenuItem value="title">Title</MenuItem>
          <MenuItem value="authors">Author</MenuItem>
          <MenuItem value="category">Category</MenuItem>
          <MenuItem value="keywords">Keywords</MenuItem>
        </Select>
      </FormControl>
      <FormControl>
        <FormLabel>Match</FormLabel>
        <RadioGroup
          row
          value={filters.match}
          onChange={(event) => update("match", event.target.value)}
        >
          <FormControlLabel value="any" control={<Radio />} label="Any word" />
          <FormControlLabel value="all" control={<Radio />} label="All words" />
          <FormControlLabel value="exact" control={<Radio />} label="Exact phrase" />
        </RadioGroup>
      </FormControl>

      <FormControlLabel
        control={<Checkbox checked={anyTime} onChange={toggleAnyTime} />}
        label="Any time"
      />
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
        <TextField
          label="Date from"
          type="date"
          value={filters.dateFrom}
          disabled={anyTime}
          onChange={(event) => {
            setAnyTime(false);
            update("dateFrom", event.target.value);
          }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Date to"
          type="date"
          value={filters.dateTo}
          disabled={anyTime}
          onChange={(event) => {
            setAnyTime(false);
            update("dateTo", event.target.value);
          }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Box>

      <FormControl>
        <InputLabel id="book-search-limit-label">Show results</InputLabel>
        <Select
          labelId="book-search-limit-label"
          value={filters.limit}
          label="Show results"
          onChange={(event) => update("limit", event.target.value)}
        >
          <MenuItem value="10">10 results</MenuItem>
          <MenuItem value="20">20 results</MenuItem>
          <MenuItem value="50">50 results</MenuItem>
        </Select>
      </FormControl>
      <FormControl>
        <InputLabel id="book-search-sort-label">Sort by</InputLabel>
        <Select
          labelId="book-search-sort-label"
          value={filters.sort}
          label="Sort by"
          onChange={(event) => update("sort", event.target.value)}
        >
          <MenuItem value="relevance">Relevance</MenuItem>
          <MenuItem value="title">Title</MenuItem>
          <MenuItem value="author">Author</MenuItem>
          <MenuItem value="price">Price</MenuItem>
          <MenuItem value="date">Date</MenuItem>
        </Select>
      </FormControl>
      <FormControlLabel
        control={
          <Checkbox
            checked={filters.showSummaries}
            onChange={(event) => update("showSummaries", event.target.checked)}
          />
        }
        label="Show summaries"
      />
    </>
  );
}
