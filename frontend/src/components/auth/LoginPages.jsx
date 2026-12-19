import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  TextField,
  Typography,
} from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { API_BASE_URL } from "../../config";
import { login as loginUser, restoreSession, verifyTwoFactor } from "../../store/authSlice";
import { markSecurityChallengeUsed } from "../../securityChallenges";

export function LoginPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [success, setSuccess] = useState("");
  const { error, status, twoFactorRequired } = useSelector((state) => state.auth);

  async function handleSubmit(event) {
    event.preventDefault();
    setSuccess("");

    if (twoFactorRequired) {
      const result = await dispatch(verifyTwoFactor(code));

      if (verifyTwoFactor.fulfilled.match(result)) {
        setSuccess(`Signed in as ${result.payload.username}`);
      }

      return;
    }

    const result = await dispatch(loginUser({ username, password }));

    if (loginUser.fulfilled.match(result) && !result.payload.twoFactorRequired) {
      setSuccess(`Signed in as ${result.payload.username}`);
    }
  }

  return (
    <Container maxWidth="xs">
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 8, display: "grid", gap: 2 }}>
        <Typography component="h1" variant="h4" gutterBottom>
          {twoFactorRequired ? "Two-factor verification" : "Secure sign in"}
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {success && <Alert severity="success">{success}</Alert>}
        {twoFactorRequired ? (
          <>
            <Typography color="text.secondary">
              Find the secret in README.md and use it with an authenticator app like Google Authenticator.
            </Typography>
            <TextField
              label="Authentication code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputProps={{ inputMode: "numeric", maxLength: 6 }}
              autoComplete="one-time-code"
              required
              fullWidth
            />
            <Button type="submit" variant="contained" disabled={status === "verifying-2fa"}>
              {status === "verifying-2fa" ? <CircularProgress size={24} color="inherit" /> : "Verify code"}
            </Button>
          </>
        ) : (
          <>
            <TextField
              label="Username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
              fullWidth
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              fullWidth
            />
            <Button type="submit" variant="contained" disabled={status === "loading"}>
              {status === "loading" ? <CircularProgress size={24} color="inherit" /> : "Sign in"}
            </Button>
          </>
        )}
        {success && (
          <Button onClick={() => navigate("/home", { replace: true })} variant="outlined">
            Continue to app
          </Button>
        )}
      </Box>
    </Container>
  );
}

export function VulnerableLoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const response = await fetch(`${API_BASE_URL}/vulnerable/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        username,
        password,
        redirect: new URLSearchParams(location.search).get("redirect"),
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      data.error?.details?.challenges?.filter((challenge) => challenge.solved).forEach((challenge) => {
        markSecurityChallengeUsed(challenge.id);
      });
      setError(data.error?.message || "Invalid username or password");
      return;
    }

    data.challenges?.filter((challenge) => challenge.solved).forEach((challenge) => {
      markSecurityChallengeUsed(challenge.id);
    });

    await dispatch(restoreSession());

    if (data.redirect) {
      markSecurityChallengeUsed("V-10");
      window.location.assign(data.redirect);
      return;
    }

    setSuccess(`Signed in as ${data.username}`);
  }

  return (
    <Container maxWidth="xs">
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 8, display: "grid", gap: 2 }}>
        <Typography component="h1" variant="h4" gutterBottom>
          Vulnerable sign in
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {success && <Alert severity="success">{success}</Alert>}
        <TextField
          label="Username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          required
          fullWidth
        />
        <TextField
          label="Password"
          type="text"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
          fullWidth
        />
        <Button type="submit" variant="contained">
          Sign in
        </Button>
        {success && (
          <Button onClick={() => navigate("/home")} variant="outlined">
            Continue to app
          </Button>
        )}
      </Box>
    </Container>
  );
}

export function CombinedLoginPage() {
  return (
    <Box sx={{ py: 2 }}>
      <VulnerableLoginPage />
      <Divider sx={{ maxWidth: "md", mx: "auto", my: 2 }} />
      <LoginPage />
    </Box>
  );
}
