import { configureStore, type Middleware } from "@reduxjs/toolkit";
import { signIn, signOut } from '@entities/session/model/authSlice';
import { persistStore } from "redux-persist";
import { persistedReducer } from "./rootReducer";
import { baseApi } from "@shared/api/baseApi";

const reportKeys = ["report_daily", "report_registration", "report_master"];
// Remove durable data written by previous releases before rehydration.
try {
  for (const key of ["persist:root", "snm-session-event", ...reportKeys]) localStorage.removeItem(key);
} catch { /* Storage is optional. */ }

const resetAccountData: Middleware = api => next => action => {
  if (signIn.match(action) || signOut.match(action)) {
    api.dispatch(baseApi.util.resetApiState());
    try { for (const key of reportKeys) sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
  }
  return next(action);
};

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) => {
    const middleware = getDefaultMiddleware({
      serializableCheck: false,
    });
    return middleware.concat(resetAccountData, baseApi.middleware as Middleware);
  },
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
