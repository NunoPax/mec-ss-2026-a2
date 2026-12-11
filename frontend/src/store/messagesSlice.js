import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { API_BASE_URL, variantPath } from "../config";

export const fetchMessages = createAsyncThunk(
  "messages/fetchMessages",
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE_URL}${variantPath("/messages", "/vulnerable/messages")}`, {
        credentials: "include",
      });
      const body = await response.json();

      if (!response.ok) {
        return rejectWithValue(body.error?.message || "Unable to load messages");
      }

      return body.messages;
    } catch (_error) {
      return rejectWithValue("Unable to reach the backend");
    }
  }
);

export const createMessage = createAsyncThunk(
  "messages/createMessage",
  async (message, { rejectWithValue }) => {
    try {
      const tokenResponse = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
        credentials: "include",
      });
      const tokenBody = await tokenResponse.json();

      if (!tokenResponse.ok) {
        return rejectWithValue(tokenBody.error?.message || "Unable to obtain CSRF token");
      }

      const response = await fetch(`${API_BASE_URL}${variantPath("/messages", "/vulnerable/messages")}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": tokenBody.token,
        },
        credentials: "include",
        body: JSON.stringify({ message }),
      });
      const body = await response.json();

      if (!response.ok) {
        return rejectWithValue(body.error?.message || "Unable to save message");
      }

      return body;
    } catch (_error) {
      return rejectWithValue("Unable to reach the backend");
    }
  }
);

const messagesSlice = createSlice({
  name: "messages",
  initialState: {
    items: [],
    status: "idle",
    submitStatus: "idle",
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMessages.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload;
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Unable to load messages";
      })
      .addCase(createMessage.pending, (state) => {
        state.submitStatus = "loading";
        state.error = null;
      })
      .addCase(createMessage.fulfilled, (state, action) => {
        state.submitStatus = "succeeded";
        state.items.unshift(action.payload);
      })
      .addCase(createMessage.rejected, (state, action) => {
        state.submitStatus = "failed";
        state.error = action.payload || "Unable to save message";
      });
  },
});

export default messagesSlice.reducer;
