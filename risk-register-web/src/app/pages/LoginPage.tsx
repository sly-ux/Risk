import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const companyName = "City of Bulawayo";
  const appName = "Risk Management";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate("/select", { replace: true });
  }, [user, navigate]);

  return (
    <Box
      sx={{
        minHeight: "calc(100vh - 64px)",
        display: "grid",
        placeItems: "center",
        p: 2,
      }}
    >
      <Card sx={{ width: "min(520px, 100%)" }}>
        <CardContent sx={{ display: "grid", gap: 2.5 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              justifyContent: "center",
            }}
          >
            <Box
              component="img"
              src="/company-logo.png"
              alt={companyName}
              sx={{ height: 44, width: 44, objectFit: "contain" }}
            />
            <Box sx={{ lineHeight: 1.1, textAlign: "left" }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", fontWeight: 700 }}
              >
                {companyName}
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
                {appName}
              </Typography>
            </Box>
          </Box>

          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>
              Sign in
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Use the account created by your administrator.
            </Typography>
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}

          <TextField
            label="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            fullWidth
          />
          <TextField
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            type="password"
            fullWidth
          />

          <Button
            size="large"
            variant="contained"
            disabled={!email || !password || busy}
            onClick={() => {
              setError(null);
              setBusy(true);
              void login(email.trim(), password)
                .then(() => navigate("/select", { replace: true }))
                .catch((e: unknown) =>
                  setError(e instanceof Error ? e.message : "Login failed"),
                )
                .finally(() => setBusy(false));
            }}
          >
            {busy ? "Signing in…" : "Continue"}
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
