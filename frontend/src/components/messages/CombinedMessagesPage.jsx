import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { createMessage, fetchMessages } from "../../store/messagesSlice";
import {
  createVulnerableMessage,
} from "../../store/vulnerableMessagesSlice";

function MessageForm({ vulnerable, value, onChange, onSubmit, loading, error }) {
  return (
    <Box
      component="form"
      onSubmit={onSubmit}
      sx={{
        border: 1,
        borderColor: vulnerable ? "warning.light" : "primary.light",
        p: 2,
        display: "grid",
        gap: 2,
      }}
    >
      <Typography variant="h6">
        {vulnerable ? "Vulnerable form" : "Correct form"}
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Message"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputProps={{ maxLength: 256 }}
        helperText={`${value.length}/256`}
        multiline
        rows={4}
        required
      />
      <Button type="submit" variant="contained" disabled={loading}>
        {loading ? <CircularProgress size={24} color="inherit" /> : "Submit"}
      </Button>
    </Box>
  );
}

function OutputMessage({ item, vulnerable }) {
  return (
    <Box>
      <ListItem alignItems="flex-start">
        <ListItemText
          primary={vulnerable ? (
            <Box component="span" dangerouslySetInnerHTML={{ __html: item.message }} />
          ) : item.message}
          secondary={`${item.author} · ${vulnerable ? "Vulnerable" : "Correct"}`}
        />
      </ListItem>
      <Divider />
    </Box>
  );
}

export function CombinedMessagesPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const secure = useSelector((state) => state.messages);
  const vulnerable = useSelector((state) => state.vulnerableMessages);
  const [vulnerableMessage, setVulnerableMessage] = useState("");
  const [secureMessage, setSecureMessage] = useState("");
  const [messageSources, setMessageSources] = useState({});

  useEffect(() => {
    if (user) {
      dispatch(fetchMessages());
    }
  }, [dispatch, user]);

  async function submitVulnerable(event) {
    event.preventDefault();
    const result = await dispatch(createVulnerableMessage(vulnerableMessage));

    if (createVulnerableMessage.fulfilled.match(result)) {
      setVulnerableMessage("");
      setMessageSources((current) => ({
        ...current,
        [result.payload.message_id]: "vulnerable",
      }));
      dispatch(fetchMessages());
    }
  }

  async function submitSecure(event) {
    event.preventDefault();
    const result = await dispatch(createMessage(secureMessage));

    if (createMessage.fulfilled.match(result)) {
      setSecureMessage("");
      setMessageSources((current) => ({
        ...current,
        [result.payload.message_id]: "secure",
      }));
      dispatch(fetchMessages());
    }
  }

  const output = secure.items.map((item) => {
    const source = messageSources[item.message_id]
      || (item.author === "Vulnerable" ? "vulnerable" : "secure");

    return { item, source };
  });

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Typography component="h1" variant="h4" gutterBottom>
        Messages
      </Typography>
      <Box sx={{ display: "grid", gap: 3 }}>
        <MessageForm
          vulnerable
          value={vulnerableMessage}
          onChange={setVulnerableMessage}
          onSubmit={submitVulnerable}
          loading={vulnerable.submitStatus === "loading"}
          error={vulnerable.error}
        />
        <MessageForm
          value={secureMessage}
          onChange={setSecureMessage}
          onSubmit={submitSecure}
          loading={secure.submitStatus === "loading"}
          error={secure.error}
        />
      </Box>
      <Typography variant="h6" sx={{ mt: 4 }}>
        Output
      </Typography>
      {secure.status === "loading" ? (
        <CircularProgress sx={{ mt: 2 }} />
      ) : (
        <List>
          {output.map(({ item, source }, index) => (
            <OutputMessage
              key={`${item.message_id}-${index}`}
              item={item}
              vulnerable={source === "vulnerable"}
            />
          ))}
        </List>
      )}
    </Container>
  );
}
