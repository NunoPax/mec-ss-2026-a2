import { Box, Divider } from "@mui/material";

export function ComparisonPage({ vulnerable, secure, layout = "stacked" }) {
  const sideBySide = layout === "side-by-side";

  return (
    <Box
      sx={sideBySide ? {
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" },
        gap: 2,
        alignItems: "start",
      } : undefined}
    >
      <Box sx={{ minWidth: 0 }}>{vulnerable}</Box>
      {!sideBySide && <Divider sx={{ maxWidth: "md", mx: "auto", my: 2 }} />}
      <Box sx={{ minWidth: 0 }}>{secure}</Box>
    </Box>
  );
}
