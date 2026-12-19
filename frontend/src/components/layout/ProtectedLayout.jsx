import { Navigate, Outlet } from "react-router-dom";
import { CircularProgress } from "@mui/material";
import { useSelector } from "react-redux";
import { AppHeader } from "./AppHeader";

export function ProtectedLayout() {
  const { user, status } = useSelector((state) => state.auth);

  if (status === "loading") {
    return <CircularProgress sx={{ m: 4 }} />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      <AppHeader />
      <Outlet />
    </>
  );
}
