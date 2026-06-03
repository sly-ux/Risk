import {
  AppBar,
  Avatar,
  Box,
  Button,
  Container,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Toolbar,
  Typography,
} from "@mui/material";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import AdminPanelSettingsRoundedIcon from "@mui/icons-material/AdminPanelSettingsRounded";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import {
  Link as RouterLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../auth/useAuth";

function roleLabel(role: string) {
  return role.replaceAll("_", " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const canSeeDrafts =
    user?.role === "ACCOUNTABLE_RISK_OWNER" || user?.role === "ADMIN";

  const navItems = [
    {
      to: "/register",
      label: "Registers",
      icon: <DashboardRoundedIcon fontSize="small" />,
    },
    ...(canSeeDrafts
      ? [
          {
            to: "/drafts",
            label: "In progress",
            icon: <EditNoteRoundedIcon fontSize="small" />,
          },
        ]
      : []),
    {
      to: "/history",
      label: "History",
      icon: <HistoryRoundedIcon fontSize="small" />,
    },
    ...(user?.role === "ADMIN"
      ? [
          {
            to: "/admin/create",
            label: "Create account",
            icon: <AdminPanelSettingsRoundedIcon fontSize="small" />,
          },
          {
            to: "/admin/users",
            label: "Accounts",
            icon: <AdminPanelSettingsRoundedIcon fontSize="small" />,
          },
          {
            to: "/admin/org",
            label: "Organisation",
            icon: <AdminPanelSettingsRoundedIcon fontSize="small" />,
          },
          {
            to: "/admin/logs",
            label: "Activity log",
            icon: <AdminPanelSettingsRoundedIcon fontSize="small" />,
          },
        ]
      : []),
  ];

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="sticky"
        color="transparent"
        elevation={0}
        sx={{
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Toolbar sx={{ gap: 2 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              minWidth: 260,
            }}
          >
            <Box
              component="img"
              src="/company-logo.png"
              alt="City of Bulawayo"
              sx={{ height: 34, width: 34, objectFit: "contain" }}
            />
            <Box sx={{ lineHeight: 1.1 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", fontWeight: 700 }}
              >
                City of Bulawayo
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
                Risk Management
              </Typography>
            </Box>
          </Box>

          <Box sx={{ flex: 1 }} />

          {user ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
              <Box sx={{ textAlign: "right", lineHeight: 1.1 }}>
                <Typography variant="body2" sx={{ fontWeight: 800 }}>
                  {user.displayName}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 700 }}
                >
                  {roleLabel(user.role)}
                </Typography>
              </Box>
              <Avatar sx={{ bgcolor: "primary.main", width: 34, height: 34 }}>
                {(user.displayName || "U").slice(0, 1).toUpperCase()}
              </Avatar>
              <Button
                variant="outlined"
                startIcon={<ExitToAppIcon />}
                onClick={() => {
                  logout();
                  navigate("/login", { replace: true });
                }}
              >
                Log out
              </Button>
            </Box>
          ) : null}
        </Toolbar>
      </AppBar>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "280px 1fr" },
          gap: 2,
          p: 2,
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            borderRadius: 2,
            overflow: "hidden",
            height: { md: "calc(100vh - 96px)" },
            position: { md: "sticky" },
            top: { md: 88 },
            display: { xs: "none", md: "block" },
          }}
        >
          <Box sx={{ p: 2 }}>
            <Typography
              variant="subtitle2"
              color="text.secondary"
              sx={{ fontWeight: 900, letterSpacing: 0.4 }}
            >
              Navigation
            </Typography>
          </Box>
          <Divider />
          <List sx={{ p: 1 }}>
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <ListItemButton
                  key={item.to}
                  component={RouterLink}
                  to={item.to}
                  selected={active}
                  sx={{
                    borderRadius: 1.5,
                    mb: 0.5,
                    "&.Mui-selected": {
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                      "& .MuiListItemIcon-root": {
                        color: "primary.contrastText",
                      },
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 34,
                      color: active ? "primary.contrastText" : "text.secondary",
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{ fontWeight: 800 }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        </Paper>

        <Container sx={{ py: 1 }}>
          <Outlet />
        </Container>
      </Box>
    </Box>
  );
}
