import { useEffect, useState } from "react";
import {
  Link as RouterLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Alert,
  AppBar,
  Autocomplete,
  Box,
  Button,
  Breadcrumbs,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControlLabel,
  Link,
  List,
  ListItem,
  ListItemText,
  TextField,
  Toolbar,
  Typography,
} from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { API_BASE_URL, isVulnerableVariant } from "./config";
import { login as loginUser, logoutSession, restoreSession } from "./store/authSlice";
import { fetchBookOptions, searchBooks } from "./store/booksSlice";
import { createMessage, fetchMessages } from "./store/messagesSlice";
import {
  createReview,
  fetchReviews,
  fetchVulnerableReviewReport,
} from "./store/reviewsSlice";
import { searchVulnerableBooks } from "./store/vulnerableBooksSlice";
import {
  createVulnerableMessage,
  fetchVulnerableMessage,
  fetchVulnerableMessages,
} from "./store/vulnerableMessagesSlice";
import {
  markSecurityChallengeUsed,
  readSecurityProgress,
  securityChallenges,
  securityProgressKey,
} from "./securityChallenges";

function LoginPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { error, status } = useSelector((state) => state.auth);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(loginUser({ username, password }));

    if (loginUser.fulfilled.match(result)) {
      navigate("/home", { replace: true });
    }
  }

  return (
    <Container maxWidth="xs">
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 8, display: "grid", gap: 2 }}>
        <Typography component="h1" variant="h4" gutterBottom>
          Sign in
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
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
      </Box>
    </Container>
  );
}

function VulnerableLoginPage() {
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

    const response = await fetch("/api/vulnerable/auth/login", {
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
        <Typography color="text.secondary">
          Exercise V-01: SQL injection authentication bypass.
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
          type="password"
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
        <Button onClick={() => navigate("/security")} variant="text">
          Back to security exercises
        </Button>
      </Box>
    </Container>
  );
}

function AppHeader() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const currentPage = {
    "/messages": "Messages",
    "/vulnerable/messages": "Vulnerable Messages",
    "/vulnerable/messages/idor": "Vulnerable Message Access",
    "/books": "Books",
    "/vulnerable/books": "Vulnerable Books",
    "/vulnerable/admin": "Vulnerable Administration",
    "/reviews": "Book Reviews",
    "/vulnerable/reviews": "Vulnerable Book Reviews",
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

function ProtectedLayout() {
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

function HomePage() {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  return (
    <Container maxWidth="md" sx={{ minHeight: "100vh", py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Welcome, {user.username}
      </Typography>
      {isVulnerableVariant ? (
        <>
          <Button onClick={() => navigate("/vulnerable/messages")} variant="contained" sx={{ mr: 2 }}>
            Vulnerable messages
          </Button>
          <Button onClick={() => navigate("/vulnerable/books")} variant="contained" sx={{ mr: 2 }}>
            Vulnerable books
          </Button>
          <Button onClick={() => navigate("/vulnerable/reviews")} variant="contained" sx={{ mr: 2 }}>
            Vulnerable reviews
          </Button>
          <Button onClick={() => navigate("/vulnerable/admin")} variant="contained" sx={{ mr: 2 }}>
            Vulnerable admin
          </Button>
        </>
      ) : (
        <>
          <Button onClick={() => navigate("/messages")} variant="contained" sx={{ mr: 2 }}>
            Messages
          </Button>
          <Button onClick={() => navigate("/books")} variant="contained" sx={{ mr: 2 }}>
            Books
          </Button>
          <Button onClick={() => navigate("/reviews")} variant="contained" sx={{ mr: 2 }}>
            Reviews
          </Button>
        </>
      )}
      <Button onClick={() => navigate("/security")} variant="contained">
        Security
      </Button>
    </Container>
  );
}

function MessagesPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, status, submitStatus, error } = useSelector((state) => state.messages);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (user) {
      dispatch(fetchMessages());
    }
  }, [dispatch, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(createMessage(message));

    if (createMessage.fulfilled.match(result)) {
      setMessage("");
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Messages
      </Typography>
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="Message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          inputProps={{ maxLength: 256 }}
          helperText={`${message.length}/256`}
          multiline
          rows={4}
          required
        />
        <Button type="submit" variant="contained" disabled={submitStatus === "loading"}>
          {submitStatus === "loading" ? <CircularProgress size={24} color="inherit" /> : "Post message"}
        </Button>
      </Box>
      {status === "loading" ? (
        <CircularProgress />
      ) : (
        <List>
          {items.map((item) => (
            <Box key={item.message_id}>
              <ListItem alignItems="flex-start">
                <ListItemText primary={item.message} secondary={item.author} />
              </ListItem>
              <Divider />
            </Box>
          ))}
        </List>
      )}
    </Container>
  );
}

function VulnerableMessagesPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, status, submitStatus, error } = useSelector(
    (state) => state.vulnerableMessages
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    window.__magnifiqueMarkV02 = () => markSecurityChallengeUsed("V-02");

    return () => {
      delete window.__magnifiqueMarkV02;
    };
  }, []);

  useEffect(() => {
    if (user) {
      dispatch(fetchVulnerableMessages());
    }
  }, [dispatch, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(createVulnerableMessage(message));

    if (createVulnerableMessage.fulfilled.match(result)) {
      setMessage("");
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Vulnerable messages
      </Typography>
      <Alert severity="warning" sx={{ mb: 3 }}>
        Exercise V-02: stored cross-site scripting.
      </Alert>
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="Message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          inputProps={{ maxLength: 256 }}
          helperText={`${message.length}/256`}
          multiline
          rows={4}
          required
        />
        <Button type="submit" variant="contained" disabled={submitStatus === "loading"}>
          {submitStatus === "loading" ? <CircularProgress size={24} color="inherit" /> : "Post message"}
        </Button>
      </Box>
      {status === "loading" ? (
        <CircularProgress />
      ) : (
        <List>
          {items.map((item) => (
            <Box key={item.message_id}>
              <ListItem alignItems="flex-start">
                <ListItemText
                  primary={<Box component="span" dangerouslySetInnerHTML={{ __html: item.message }} />}
                  secondary={item.author}
                />
              </ListItem>
              <Divider />
            </Box>
          ))}
        </List>
      )}
    </Container>
  );
}

function VulnerableMessageAccessPage() {
  const dispatch = useDispatch();
  const { accessedMessage, accessStatus, accessError } = useSelector(
    (state) => state.vulnerableMessages
  );
  const [messageId, setMessageId] = useState("1");

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(fetchVulnerableMessage(messageId));

    if (fetchVulnerableMessage.fulfilled.match(result)) {
      result.payload.challenges?.filter((challenge) => challenge.solved).forEach((challenge) => {
        markSecurityChallengeUsed(challenge.id);
      });
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Vulnerable message access
      </Typography>
      <Alert severity="warning" sx={{ mb: 3 }}>
        Exercise V-05: insecure direct object reference.
      </Alert>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Try message ID 1. The vulnerable endpoint does not check whether the message belongs to you.
      </Typography>
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {accessError && <Alert severity="error">{accessError}</Alert>}
        <TextField
          label="Message ID"
          type="number"
          value={messageId}
          onChange={(event) => setMessageId(event.target.value)}
          inputProps={{ min: 1, step: 1 }}
          required
        />
        <Button type="submit" variant="contained" disabled={accessStatus === "loading"}>
          {accessStatus === "loading" ? <CircularProgress size={24} color="inherit" /> : "Load message"}
        </Button>
      </Box>
      {accessedMessage && (
        <List>
          <ListItem alignItems="flex-start">
            <ListItemText
              primary={accessedMessage.message}
              secondary={`Message ${accessedMessage.message_id} · ${accessedMessage.author}`}
            />
          </ListItem>
        </List>
      )}
    </Container>
  );
}

function BooksPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, total, options, status, error } = useSelector((state) => state.books);
  const [filters, setFilters] = useState({
    title: "",
    authors: "",
    category: "",
    keywords: "",
  });

  useEffect(() => {
    if (user) {
      dispatch(fetchBookOptions());
      dispatch(searchBooks({}));
    }
  }, [dispatch, user]);

  function handleSubmit(event) {
    event.preventDefault();
    dispatch(searchBooks(filters));
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Book search
      </Typography>
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <Autocomplete
          freeSolo
          options={options.titles}
          inputValue={filters.title}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, title: value }))}
          renderInput={(params) => <TextField {...params} label="Title" />}
        />
        <Autocomplete
          freeSolo
          options={options.authors}
          inputValue={filters.authors}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, authors: value }))}
          renderInput={(params) => <TextField {...params} label="Author" />}
        />
        <Autocomplete
          freeSolo
          options={options.categories}
          inputValue={filters.category}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, category: value }))}
          renderInput={(params) => <TextField {...params} label="Category" />}
        />
        <Autocomplete
          freeSolo
          options={options.keywords}
          inputValue={filters.keywords}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, keywords: value }))}
          renderInput={(params) => <TextField {...params} label="Keywords" />}
        />
        <Button type="submit" variant="contained" disabled={status === "loading"}>
          {status === "loading" ? <CircularProgress size={24} color="inherit" /> : "Search"}
        </Button>
      </Box>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {total} result{total === 1 ? "" : "s"}
      </Typography>
      {status === "loading" ? (
        <CircularProgress />
      ) : (
        <List>
          {items.map((book) => (
            <Box key={book.book_id}>
              <ListItem alignItems="flex-start">
                <ListItemText
                  primary={book.title}
                  secondary={`${book.authors} · ${book.category} · €${book.price}`}
                />
              </ListItem>
              <Divider />
            </Box>
          ))}
        </List>
      )}
    </Container>
  );
}

function VulnerableBooksPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { options } = useSelector((state) => state.books);
  const { items, total, reflectedTerm, status, error } = useSelector((state) => state.vulnerableBooks);
  const [filters, setFilters] = useState({
    title: "",
    authors: "",
    category: "",
    keywords: "",
  });

  useEffect(() => {
    window.__magnifiqueMarkV07 = () => markSecurityChallengeUsed("V-07");

    return () => {
      delete window.__magnifiqueMarkV07;
    };
  }, []);

  useEffect(() => {
    if (user) {
      dispatch(fetchBookOptions());
      dispatch(searchVulnerableBooks({}));
    }
  }, [dispatch, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(searchVulnerableBooks(filters));

    if (searchVulnerableBooks.fulfilled.match(result)) {
      result.payload.challenges?.filter((challenge) => challenge.solved).forEach((challenge) => {
        markSecurityChallengeUsed(challenge.id);
      });
    }
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Vulnerable book search
      </Typography>
      <Alert severity="warning" sx={{ mb: 3 }}>
        Exercise V-03: SQL injection in dynamic search conditions.
      </Alert>
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <Autocomplete
          freeSolo
          options={options.titles}
          inputValue={filters.title}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, title: value }))}
          renderInput={(params) => <TextField {...params} label="Title" />}
        />
        <Autocomplete
          freeSolo
          options={options.authors}
          inputValue={filters.authors}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, authors: value }))}
          renderInput={(params) => <TextField {...params} label="Author" />}
        />
        <Autocomplete
          freeSolo
          options={options.categories}
          inputValue={filters.category}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, category: value }))}
          renderInput={(params) => <TextField {...params} label="Category" />}
        />
        <Autocomplete
          freeSolo
          options={options.keywords}
          inputValue={filters.keywords}
          onInputChange={(_event, value) => setFilters((current) => ({ ...current, keywords: value }))}
          renderInput={(params) => <TextField {...params} label="Keywords" />}
        />
        <Button type="submit" variant="contained" disabled={status === "loading"}>
          {status === "loading" ? <CircularProgress size={24} color="inherit" /> : "Search"}
        </Button>
      </Box>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {total} result{total === 1 ? "" : "s"}
      </Typography>
      {reflectedTerm && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          <Box
            component="span"
            dangerouslySetInnerHTML={{ __html: `Reflected search: ${reflectedTerm}` }}
          />
        </Alert>
      )}
      {status === "loading" ? (
        <CircularProgress />
      ) : (
        <List>
          {items.map((book) => (
            <Box key={book.book_id}>
              <ListItem alignItems="flex-start">
                <ListItemText
                  primary={book.title}
                  secondary={`${book.authors} · ${book.category} · €${book.price}`}
                />
              </ListItem>
              <Divider />
            </Box>
          ))}
        </List>
      )}
    </Container>
  );
}

function VulnerableAdministrationPage() {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  async function loadAdministration() {
    setStatus("loading");
    const response = await fetch(`${API_BASE_URL}/vulnerable/admin`, {
      credentials: "include",
    });
    const body = await response.json();

    if (!response.ok) {
      setStatus("failed");
      setMessage(body.error?.message || "Unable to load administration");
      return;
    }

    markSecurityChallengeUsed("V-08");
    setStatus("succeeded");
    setMessage(body.message);
  }

  useEffect(() => {
    loadAdministration();
  }, []);

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Vulnerable administration
      </Typography>
      <Alert severity="warning" sx={{ mb: 3 }}>
        Exercise V-08: the endpoint does not enforce administrator authorization.
      </Alert>
      {status === "loading" ? <CircularProgress /> : <Alert severity={status === "failed" ? "error" : "success"}>{message}</Alert>}
      <Button onClick={loadAdministration} variant="outlined" sx={{ mt: 2 }}>
        Request administration area
      </Button>
    </Container>
  );
}

function ReviewsPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, books, status, submitStatus, reportStatus, error } = useSelector(
    (state) => state.reviews
  );
  const [bookId, setBookId] = useState("1");
  const [review, setReview] = useState("");

  useEffect(() => {
    if (!user) {
      return;
    }

    dispatch(isVulnerableVariant ? fetchVulnerableReviewReport() : fetchReviews());
  }, [dispatch, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(createReview({ bookId, review }));

    if (createReview.fulfilled.match(result)) {
      setReview("");
      dispatch(isVulnerableVariant ? fetchVulnerableReviewReport() : fetchReviews());
    }
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        {isVulnerableVariant ? "Vulnerable book reviews" : "Book reviews"}
      </Typography>
      {isVulnerableVariant && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Exercise V-09: a stored review is later used in an unsafe SQL query.
        </Alert>
      )}
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="Book ID"
          type="number"
          value={bookId}
          onChange={(event) => setBookId(event.target.value)}
          inputProps={{ min: 1, step: 1 }}
          required
        />
        <TextField
          label="Review"
          value={review}
          onChange={(event) => setReview(event.target.value)}
          inputProps={{ maxLength: 256 }}
          helperText={`${review.length}/256`}
          multiline
          rows={3}
          required
        />
        <Button type="submit" variant="contained" disabled={submitStatus === "loading"}>
          {submitStatus === "loading" ? <CircularProgress size={24} color="inherit" /> : "Save review"}
        </Button>
      </Box>
      {isVulnerableVariant && reportStatus === "loading" ? (
        <CircularProgress />
      ) : status === "loading" ? (
        <CircularProgress />
      ) : (
        <>
          {isVulnerableVariant && (
            <Typography variant="h6" gutterBottom>
              Books returned by the review report: {books.length}
            </Typography>
          )}
          <List>
            {items.map((item) => (
              <Box key={item.review_id}>
                <ListItem alignItems="flex-start">
                  <ListItemText
                    primary={item.review}
                    secondary={`Book ${item.book_id} · ${item.author}`}
                  />
                </ListItem>
                <Divider />
              </Box>
            ))}
          </List>
        </>
      )}
    </Container>
  );
}

function SecurityPage() {
  const [usedChallenges, setUsedChallenges] = useState(readSecurityProgress);
  const completedCount = securityChallenges.filter((challenge) => usedChallenges[challenge.id]).length;

  useEffect(() => {
    window.localStorage.setItem(securityProgressKey, JSON.stringify(usedChallenges));
  }, [usedChallenges]);

  function handleChallengeToggle(challengeId) {
    setUsedChallenges((current) => ({
      ...current,
      [challengeId]: !current[challengeId],
    }));
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Security exercises
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        {completedCount} of {securityChallenges.length} vulnerabilities used
      </Typography>
      <List>
        {securityChallenges.map((challenge) => {
          const isUsed = Boolean(usedChallenges[challenge.id]);

          return (
            <Box key={challenge.id} sx={{ borderBottom: 1, borderColor: "divider", py: 2 }}>
              <ListItem disableGutters>
                <ListItemText
                  primary={`${challenge.id} · ${challenge.title}`}
                  secondary={
                    <>
                      <Box component="span" sx={{ display: "block" }}>
                        {challenge.area} · {challenge.classification}
                      </Box>
                      <Box component="span" sx={{ display: "block", mt: 1 }}>
                        {challenge.description}
                      </Box>
                    </>
                  }
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={isUsed}
                      onChange={() => handleChallengeToggle(challenge.id)}
                    />
                  }
                  label={<Chip label={isUsed ? "Used" : "Planned"} color={isUsed ? "success" : "default"} />}
                />
              </ListItem>
              {isVulnerableVariant && challenge.path && (
                <Button component={RouterLink} to={challenge.path} size="small">
                  Open exercise
                </Button>
              )}
            </Box>
          );
        })}
      </List>
    </Container>
  );
}

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(restoreSession());
  }, [dispatch]);

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={isVulnerableVariant ? "/vulnerable/login" : "/login"} replace />}
      />
      {isVulnerableVariant ? (
        <Route path="/vulnerable/login" element={<VulnerableLoginPage />} />
      ) : (
        <Route path="/login" element={<LoginPage />} />
      )}
      <Route element={<ProtectedLayout />}>
        <Route path="/home" element={<HomePage />} />
        {isVulnerableVariant ? (
          <>
            <Route path="/vulnerable/messages" element={<VulnerableMessagesPage />} />
            <Route path="/vulnerable/messages/idor" element={<VulnerableMessageAccessPage />} />
            <Route path="/vulnerable/books" element={<VulnerableBooksPage />} />
            <Route path="/vulnerable/admin" element={<VulnerableAdministrationPage />} />
            <Route path="/vulnerable/reviews" element={<ReviewsPage />} />
          </>
        ) : (
          <>
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/books" element={<BooksPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
          </>
        )}
        <Route path="/security" element={<SecurityPage />} />
      </Route>
      <Route
        path="*"
        element={<Navigate to={isVulnerableVariant ? "/vulnerable/login" : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;
