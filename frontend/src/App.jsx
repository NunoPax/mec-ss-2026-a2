import { useEffect, useState } from "react";
import {
  Link as RouterLink,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { isCombinedVariant, isVulnerableVariant } from "./config";
import { restoreSession } from "./store/authSlice";
import {
  CombinedLoginPage,
  LoginPage,
  VulnerableLoginPage,
} from "./components/auth/LoginPages";
import { ComparisonPage } from "./components/comparison/ComparisonPage";
import { ProtectedLayout } from "./components/layout/ProtectedLayout";
import { CombinedMessagesPage } from "./components/messages/CombinedMessagesPage";
import { VulnerableAdministrationPage } from "./components/admin/VulnerableAdministrationPage";
import { AdministrationPage } from "./components/admin/AdministrationPage";
import { BookSearchFields } from "./components/books/BookSearchFields";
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

function HomePage() {
  const navigate = useNavigate();
  const { user, loginVariant } = useSelector((state) => state.auth);
  const administrationPath = loginVariant === "vulnerable" ? "/vulnerable/admin" : "/admin";

  return (
    <Container maxWidth="md" sx={{ minHeight: "100vh", py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Welcome, {user.username}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        {isVulnerableVariant
          ? "Vulnerable variant"
          : isCombinedVariant
            ? "Secure and vulnerable versions"
            : "Secure variant"}
      </Typography>
      {isVulnerableVariant ? (
        <>
          <Button onClick={() => navigate("/vulnerable/messages")} variant="contained" sx={{ mr: 2 }}>
            Messages
          </Button>
          <Button onClick={() => navigate("/vulnerable/books")} variant="contained" sx={{ mr: 2 }}>
            Books
          </Button>
          <Button onClick={() => navigate("/vulnerable/reviews")} variant="contained" sx={{ mr: 2 }}>
            Reviews
          </Button>
          <Button onClick={() => navigate("/vulnerable/admin")} variant="contained" sx={{ mr: 2 }}>
            Administration
          </Button>
        </>
      ) : isCombinedVariant ? (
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
          <Button onClick={() => navigate(administrationPath)} variant="contained" sx={{ mr: 2 }}>
            Administration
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
        Message access
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Try message ID 1. Ownership is not checked for this request.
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

function BooksPage({ formLabel = "" }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { items, total, options, status, error } = useSelector((state) => state.books);
  const [filters, setFilters] = useState({
    title: "",
    authors: "",
    category: "",
    keywords: "",
    priceMin: "",
    priceMax: "",
    searchFor: "",
    within: "anywhere",
    match: "any",
    dateFrom: "",
    dateTo: "",
    limit: "10",
    sort: "relevance",
    showSummaries: false,
  });
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (user) {
      dispatch(fetchBookOptions());
    }
  }, [dispatch, user]);

  function handleSubmit(event) {
    event.preventDefault();
    setHasSearched(true);
    dispatch(searchBooks(filters));
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Book search
      </Typography>
      {formLabel && <Typography variant="h6" gutterBottom>{formLabel}</Typography>}
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <BookSearchFields filters={filters} setFilters={setFilters} options={options} />
        <Button type="submit" variant="contained" disabled={status === "loading"}>
          {status === "loading" ? <CircularProgress size={24} color="inherit" /> : "Search"}
        </Button>
      </Box>
      {hasSearched && (
        <>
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
                      secondary={
                        filters.showSummaries && book.description
                          ? `${book.authors} · ${book.category} · €${book.price} · ${book.description}`
                          : `${book.authors} · ${book.category} · €${book.price}`
                      }
                    />
                  </ListItem>
                  <Divider />
                </Box>
              ))}
            </List>
          )}
        </>
      )}
    </Container>
  );
}

function VulnerableBooksPage({ formLabel = "" }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { options } = useSelector((state) => state.books);
  const { items, total, reflectedTerm, status, error } = useSelector((state) => state.vulnerableBooks);
  const [filters, setFilters] = useState({
    title: "",
    authors: "",
    category: "",
    keywords: "",
    priceMin: "",
    priceMax: "",
    searchFor: "",
    within: "anywhere",
    match: "any",
    dateFrom: "",
    dateTo: "",
    limit: "10",
    sort: "relevance",
    showSummaries: false,
  });
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    window.__magnifiqueMarkV07 = () => markSecurityChallengeUsed("V-07");

    return () => {
      delete window.__magnifiqueMarkV07;
    };
  }, []);

  useEffect(() => {
    if (user) {
      dispatch(fetchBookOptions());
    }
  }, [dispatch, user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setHasSearched(true);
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
        Book search
      </Typography>
      {formLabel && <Typography variant="h6" gutterBottom>{formLabel}</Typography>}
      <Box component="form" onSubmit={handleSubmit} sx={{ display: "grid", gap: 2, mb: 4 }}>
        {error && <Alert severity="error">{error}</Alert>}
        <BookSearchFields filters={filters} setFilters={setFilters} options={options} />
        <Button type="submit" variant="contained" disabled={status === "loading"}>
          {status === "loading" ? <CircularProgress size={24} color="inherit" /> : "Search"}
        </Button>
      </Box>
      {hasSearched && (
        <>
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
                      secondary={
                        filters.showSummaries && book.description
                          ? `${book.authors} · ${book.category} · €${book.price} · ${book.description}`
                          : `${book.authors} · ${book.category} · €${book.price}`
                      }
                    />
                  </ListItem>
                  <Divider />
                </Box>
              ))}
            </List>
          )}
        </>
      )}
    </Container>
  );
}

function ReviewsPage({ vulnerable = isVulnerableVariant }) {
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

    dispatch(vulnerable ? fetchVulnerableReviewReport() : fetchReviews());
  }, [dispatch, user, vulnerable]);

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await dispatch(createReview({ bookId, review, vulnerable }));

    if (createReview.fulfilled.match(result)) {
      setReview("");
      dispatch(vulnerable ? fetchVulnerableReviewReport() : fetchReviews());
    }
  }

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Book reviews
      </Typography>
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
      {vulnerable && reportStatus === "loading" ? (
        <CircularProgress />
      ) : status === "loading" ? (
        <CircularProgress />
      ) : (
        <>
          {vulnerable && (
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
      {(isVulnerableVariant || isCombinedVariant) && challenge.path && (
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
      ) : isCombinedVariant ? (
        <Route path="/login" element={<CombinedLoginPage />} />
      ) : (
        <Route path="/login" element={<LoginPage />} />
      )}
      <Route path="/security" element={<SecurityPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/home" element={<HomePage />} />
        <Route path="/admin" element={<AdministrationPage />} />
        {isVulnerableVariant ? (
          <>
            <Route path="/vulnerable/messages" element={<VulnerableMessagesPage />} />
            <Route path="/vulnerable/messages/idor" element={<VulnerableMessageAccessPage />} />
            <Route path="/vulnerable/books" element={<VulnerableBooksPage />} />
            <Route path="/vulnerable/admin" element={<VulnerableAdministrationPage />} />
            <Route path="/vulnerable/reviews" element={<ReviewsPage />} />
          </>
        ) : isCombinedVariant ? (
          <>
            <Route
              path="/messages"
              element={<CombinedMessagesPage />}
            />
            <Route
              path="/books"
              element={
                <ComparisonPage
                  layout="side-by-side"
                  vulnerable={<VulnerableBooksPage formLabel="Vulnerable form" />}
                  secure={<BooksPage formLabel="Correct form" />}
                />
              }
            />
            <Route
              path="/reviews"
              element={<ComparisonPage vulnerable={<ReviewsPage vulnerable />} secure={<ReviewsPage />} />}
            />
            <Route path="/vulnerable/messages" element={<VulnerableMessagesPage />} />
            <Route path="/vulnerable/messages/idor" element={<VulnerableMessageAccessPage />} />
            <Route path="/vulnerable/books" element={<VulnerableBooksPage />} />
            <Route path="/vulnerable/admin" element={<VulnerableAdministrationPage />} />
            <Route path="/vulnerable/reviews" element={<ReviewsPage vulnerable />} />
          </>
        ) : (
          <>
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/books" element={<BooksPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
          </>
        )}
      </Route>
      <Route
        path="*"
        element={<Navigate to={isVulnerableVariant ? "/vulnerable/login" : "/login"} replace />}
      />
    </Routes>
  );
}

export default App;
