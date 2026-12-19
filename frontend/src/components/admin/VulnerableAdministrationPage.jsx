import { useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Container, TextField, Typography } from "@mui/material";
import { API_BASE_URL } from "../../config";
import { markSecurityChallengeUsed } from "../../securityChallenges";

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

export function VulnerableAdministrationPage() {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [createStatus, setCreateStatus] = useState("idle");
  const [createError, setCreateError] = useState("");
  const [createdUser, setCreatedUser] = useState(null);
  const [showForm, setShowForm] = useState(false);

  async function loadAdministration() {
    setStatus("loading");

    try {
      const body = await requestJson("/vulnerable/admin");
      markSecurityChallengeUsed("V-08");
      setStatus("succeeded");
      setMessage(body.message);
    } catch (error) {
      setStatus("failed");
      setMessage(error.message);
    }
  }

  async function addUser(event) {
    event.preventDefault();
    setCreateStatus("loading");
    setCreateError("");
    setCreatedUser(null);

    try {
      const body = await requestJson("/vulnerable/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      markSecurityChallengeUsed("V-08");
      setCreateStatus("succeeded");
      setCreatedUser(body);
      setUsername("");
      setPassword("");
    } catch (error) {
      setCreateStatus("failed");
      setCreateError(error.message);
    }
  }

  useEffect(() => {
    loadAdministration();
  }, []);

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Administration
      </Typography>
      {status === "loading" ? (
        <CircularProgress />
      ) : (
        <Alert severity={status === "failed" ? "error" : "success"}>{message}</Alert>
      )}
      <Button
        onClick={() => setShowForm(true)}
        variant="contained"
        sx={{ mt: 2 }}
        disabled={status !== "succeeded" || showForm}
      >
        Add user
      </Button>

      {status === "succeeded" && showForm && (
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
            {createStatus === "loading" ? <CircularProgress size={24} color="inherit" /> : "Add user"}
          </Button>
        </Box>
      )}

    </Container>
  );
}
