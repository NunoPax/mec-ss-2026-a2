import { useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Container, TextField, Typography } from "@mui/material";
import { API_BASE_URL } from "../../config";

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.error?.message || "Unable to complete administration request");
  }

  return body;
}

export function AdministrationPage() {
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [createStatus, setCreateStatus] = useState("idle");
  const [createError, setCreateError] = useState("");
  const [createdUser, setCreatedUser] = useState(null);

  useEffect(() => {
    requestJson("/admin")
      .then((body) => {
        setStatus("succeeded");
        setMessage(body.message);
      })
      .catch((_error) => {
        setStatus("failed");
        setMessage("Administrator permissions are required to manage users.");
      });
  }, []);

  async function addUser(event) {
    event.preventDefault();
    setCreateStatus("loading");
    setCreateError("");
    setCreatedUser(null);

    try {
      const tokenBody = await requestJson("/auth/csrf-token");
      const body = await requestJson("/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": tokenBody.token,
        },
        body: JSON.stringify({ username, password }),
      });
      setCreateStatus("succeeded");
      setCreatedUser(body);
      setUsername("");
      setPassword("");
    } catch (error) {
      setCreateStatus("failed");
      setCreateError(error.message);
    }
  }

  const canManageUsers = status === "succeeded";

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Administration
      </Typography>
      {status === "loading" ? (
        <CircularProgress />
      ) : (
        <Alert severity={canManageUsers ? "success" : "error"}>{message}</Alert>
      )}
      <Button
        onClick={() => setShowForm(true)}
        variant="contained"
        sx={{ mt: 2 }}
        disabled={!canManageUsers || showForm}
      >
        Add user
      </Button>

      {canManageUsers && showForm && (
        <Box component="form" onSubmit={addUser} sx={{ display: "grid", gap: 2, mt: 4 }}>
          <Typography variant="h6">Add user</Typography>
          {createError && <Alert severity="error">{createError}</Alert>}
          {createdUser && (
            <Alert severity="success">
              Created {createdUser.username}. TOTP secret: {createdUser.totpSecret}
            </Alert>
          )}
          <TextField
            label="Username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="off"
            required
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
          <Button type="submit" variant="contained" disabled={createStatus === "loading"}>
            {createStatus === "loading" ? <CircularProgress size={24} color="inherit" /> : "Save user"}
          </Button>
        </Box>
      )}
    </Container>
  );
}
