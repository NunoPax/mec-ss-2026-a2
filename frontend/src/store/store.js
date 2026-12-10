import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./authSlice";
import booksReducer from "./booksSlice";
import messagesReducer from "./messagesSlice";
import vulnerableBooksReducer from "./vulnerableBooksSlice";
import vulnerableMessagesReducer from "./vulnerableMessagesSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    books: booksReducer,
    messages: messagesReducer,
    vulnerableBooks: vulnerableBooksReducer,
    vulnerableMessages: vulnerableMessagesReducer,
  },
});
