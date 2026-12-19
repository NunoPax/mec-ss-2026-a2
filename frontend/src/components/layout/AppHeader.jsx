import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { AppBar, Box, Breadcrumbs, Button, Link, Toolbar, Typography } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { logoutSession } from "../../store/authSlice";

export function AppHeader() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const currentPage = {
    "/messages": "Messages",
    "/vulnerable/messages": "Messages",
    "/vulnerable/messages/idor": "Message Access",
    "/books": "Books",
    "/vulnerable/books": "Books",
    "/vulnerable/admin": "Administration",
    "/admin": "Administration",
    "/reviews": "Book Reviews",
    "/vulnerable/reviews": "Book Reviews",
    "/security": "Security",
  }[location.pathname];

  async function handleLogout() {
    await dispatch(logoutSession());
    navigate("/login", { replace: true });
  }

  return (
    <>
      <AppBar position="static" elevation={0} sx={{ backgroundColor: "#0b1f3a", color: "#ffffff" }}>
        <Toolbar>
          <Typography component="div" sx={{ flexGrow: 1, fontWeight: 600 }}>
            Magnifique App
          </Typography>
          <Typography component="div" sx={{ mr: 2 }}>
            Signed in as: {user.username}
          </Typography>
          <Button color="inherit" onClick={handleLogout}>
            Logout
          </Button>
        </Toolbar>
      </AppBar>
      <Box sx={{ px: 2, py: 2 }}>
        <Breadcrumbs aria-label="breadcrumb">
          <Link component={RouterLink} underline="hover" color="inherit" to="/home">
            Home
          </Link>
          {currentPage && <Typography color="text.primary">{currentPage}</Typography>}
        </Breadcrumbs>
      </Box>
    </>
  );
}
