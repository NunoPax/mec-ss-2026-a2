import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { markSecurityChallengeUsed } from "../securityChallenges";
import { API_BASE_URL, isVulnerableVariant } from "../config";

async function requestReviews(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.error?.message || "Unable to complete review request");
  }

  return body;
}

export const fetchReviews = createAsyncThunk(
  "reviews/fetchReviews",
  async (_, { rejectWithValue }) => {
    try {
      const body = await requestReviews("/reviews");
      return body.reviews;
    } catch (error) {
      return rejectWithValue(error.message || "Unable to load reviews");
    }
  }
);

export const createReview = createAsyncThunk(
  "reviews/createReview",
  async ({ bookId, review, vulnerable = isVulnerableVariant }, { rejectWithValue }) => {
    try {
      const headers = { "Content-Type": "application/json" };

      if (!vulnerable) {
        const tokenBody = await requestReviews("/auth/csrf-token");
        headers["X-CSRF-Token"] = tokenBody.token;
      }

      return await requestReviews(vulnerable ? "/vulnerable/reviews" : "/reviews", {
        method: "POST",
        headers,
        body: JSON.stringify({ bookId, review }),
      });
    } catch (error) {
      return rejectWithValue(error.message || "Unable to save review");
    }
  }
);

export const fetchVulnerableReviewReport = createAsyncThunk(
  "reviews/fetchVulnerableReviewReport",
  async (_, { rejectWithValue }) => {
    try {
      const body = await requestReviews("/vulnerable/reviews/report");
      body.challenges?.filter((challenge) => challenge.solved).forEach((challenge) => {
        markSecurityChallengeUsed(challenge.id);
      });
      return body;
    } catch (error) {
      return rejectWithValue(error.message || "Unable to process reviews");
    }
  }
);

const reviewsSlice = createSlice({
  name: "reviews",
  initialState: {
    items: [],
    books: [],
    status: "idle",
    submitStatus: "idle",
    reportStatus: "idle",
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchReviews.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchReviews.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.items = action.payload;
      })
      .addCase(fetchReviews.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload || "Unable to load reviews";
      })
      .addCase(createReview.pending, (state) => {
        state.submitStatus = "loading";
        state.error = null;
      })
      .addCase(createReview.fulfilled, (state, action) => {
        state.submitStatus = "succeeded";
        state.items.unshift(action.payload);
      })
      .addCase(createReview.rejected, (state, action) => {
        state.submitStatus = "failed";
        state.error = action.payload || "Unable to save review";
      })
      .addCase(fetchVulnerableReviewReport.pending, (state) => {
        state.reportStatus = "loading";
        state.error = null;
      })
      .addCase(fetchVulnerableReviewReport.fulfilled, (state, action) => {
        state.reportStatus = "succeeded";
        state.items = action.payload.reviews;
        state.books = action.payload.books;
      })
      .addCase(fetchVulnerableReviewReport.rejected, (state, action) => {
        state.reportStatus = "failed";
        state.error = action.payload || "Unable to process reviews";
      });
  },
});

export default reviewsSlice.reducer;
