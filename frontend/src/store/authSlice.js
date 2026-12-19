import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { API_BASE_URL, variantPath } from "../config";

export const restoreSession = createAsyncThunk(
  "auth/restoreSession",
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        credentials: "include",
      });
      const body = await response.json();

      if (!response.ok) {
        return rejectWithValue(null);
      }

      return body;
    } catch (_error) {
      return rejectWithValue("Unable to reach the backend");
    }
  }
);

export const login = createAsyncThunk(
  "auth/login",
  async ({ username, password }, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE_URL}${variantPath("/auth/login", "/vulnerable/auth/login")}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      const body = await response.json();

      if (!response.ok) {
        return rejectWithValue(body.error?.message || "Unable to sign in");
      }

      return body;
    } catch (_error) {
      return rejectWithValue("Unable to reach the backend");
    }
  }
);

export const verifyTwoFactor = createAsyncThunk(
  "auth/verifyTwoFactor",
  async (code, { rejectWithValue }) => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/2fa/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code }),
      });
      const body = await response.json();

      if (!response.ok) {
        return rejectWithValue(body.error?.message || "Unable to verify two-factor code");
      }

      return body;
    } catch (_error) {
      return rejectWithValue("Unable to reach the backend");
    }
  }
);

export const logoutSession = createAsyncThunk("auth/logoutSession", async () => {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch (_error) {
    return null;
  }
});

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: null,
    loginVariant: null,
    status: "loading",
    error: null,
    twoFactorRequired: false,
  },
  reducers: {
    logout(state) {
      state.user = null;
      state.loginVariant = null;
      state.status = "idle";
      state.error = null;
      state.twoFactorRequired = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.status = "authenticated";
        state.user = action.payload;
        state.loginVariant = action.payload.loginVariant || null;
        state.error = null;
        state.twoFactorRequired = false;
      })
      .addCase(restoreSession.rejected, (state, action) => {
        state.status = "unauthenticated";
        state.user = null;
        state.loginVariant = null;
        state.error = action.payload || null;
        state.twoFactorRequired = false;
      })
      .addCase(login.pending, (state) => {
        state.status = "loading";
        state.error = null;
        state.twoFactorRequired = false;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = action.payload.twoFactorRequired ? "pending-2fa" : "authenticated";
        state.user = action.payload.twoFactorRequired ? null : action.payload;
        state.loginVariant = action.payload.twoFactorRequired
          ? null
          : action.payload.loginVariant || null;
        state.error = null;
        state.twoFactorRequired = Boolean(action.payload.twoFactorRequired);
      })
      .addCase(verifyTwoFactor.pending, (state) => {
        state.status = "verifying-2fa";
        state.error = null;
      })
      .addCase(verifyTwoFactor.fulfilled, (state, action) => {
        state.status = "authenticated";
        state.user = action.payload;
        state.loginVariant = action.payload.loginVariant || "secure";
        state.error = null;
        state.twoFactorRequired = false;
      })
      .addCase(verifyTwoFactor.rejected, (state, action) => {
        state.status = "pending-2fa";
        state.error = action.payload || "Unable to verify two-factor code";
      })
      .addCase(login.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Unable to sign in";
      })
      .addCase(logoutSession.fulfilled, (state) => {
        state.status = "unauthenticated";
        state.user = null;
        state.loginVariant = null;
        state.error = null;
        state.twoFactorRequired = false;
      })
      .addCase(logoutSession.rejected, (state) => {
        state.status = "unauthenticated";
        state.user = null;
        state.loginVariant = null;
        state.error = null;
        state.twoFactorRequired = false;
      });
  },
});

export const { logout } = authSlice.actions;
export default authSlice.reducer;
