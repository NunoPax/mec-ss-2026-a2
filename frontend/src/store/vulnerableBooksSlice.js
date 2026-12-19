import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { markSecurityChallengeUsed } from "../securityChallenges";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

export const searchVulnerableBooks = createAsyncThunk(
  "vulnerableBooks/searchVulnerableBooks",
  async (filters, { rejectWithValue }) => {
    try {
      const params = new URLSearchParams();

      for (const [name, value] of Object.entries(filters)) {
        if (typeof value === "string" && value.trim()) {
          params.set(name, value.trim());
        }
      }

      const query = params.toString();
      const response = await fetch(
        `${API_BASE_URL}/vulnerable/books/search${query ? `?${query}` : ""}`,
        { credentials: "include" }
      );
      const body = await response.json();

      if (!response.ok) {
        body.error?.details?.challenges?.filter((challenge) => challenge.solved).forEach((challenge) => {
          markSecurityChallengeUsed(challenge.id);
        });
        return rejectWithValue(body.error?.message || "Unable to search books");
      }

      return body;
    } catch (_error) {
      return rejectWithValue("Unable to reach the backend");
    }
  }
);

const vulnerableBooksSlice = createSlice({
  name: "vulnerableBooks",
  initialState: {
    items: [],
    total: 0,
    reflectedTerm: "",
    status: "idle",
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(searchVulnerableBooks.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(searchVulnerableBooks.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload.books;
        state.total = action.payload.total;
        state.reflectedTerm = action.payload.reflectedTerm || "";
      })
      .addCase(searchVulnerableBooks.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Unable to search books";
      });
  },
});

export default vulnerableBooksSlice.reducer;
