import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

async function requestMessages(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.error?.message || "Unable to complete message request");
  }

  return body;
}

export const fetchVulnerableMessages = createAsyncThunk(
  "vulnerableMessages/fetchMessages",
  async (_, { rejectWithValue }) => {
    try {
      const body = await requestMessages("/vulnerable/messages");
      return body.messages;
    } catch (error) {
      return rejectWithValue(error.message || "Unable to load messages");
    }
  }
);

export const createVulnerableMessage = createAsyncThunk(
  "vulnerableMessages/createMessage",
  async (message, { rejectWithValue }) => {
    try {
      return await requestMessages("/vulnerable/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
    } catch (error) {
      return rejectWithValue(error.message || "Unable to save message");
    }
  }
);

const vulnerableMessagesSlice = createSlice({
  name: "vulnerableMessages",
  initialState: {
    items: [],
    status: "idle",
    submitStatus: "idle",
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchVulnerableMessages.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchVulnerableMessages.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload;
      })
      .addCase(fetchVulnerableMessages.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Unable to load messages";
      })
      .addCase(createVulnerableMessage.pending, (state) => {
        state.submitStatus = "loading";
        state.error = null;
      })
      .addCase(createVulnerableMessage.fulfilled, (state, action) => {
        state.submitStatus = "succeeded";
        state.items.unshift(action.payload);
      })
      .addCase(createVulnerableMessage.rejected, (state, action) => {
        state.submitStatus = "failed";
        state.error = action.payload || "Unable to save message";
      });
  },
});

export default vulnerableMessagesSlice.reducer;
