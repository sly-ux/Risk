import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { AuthProvider } from './app/auth/AuthContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider
      theme={createTheme({
        palette: {
          mode: 'light',
          primary: { main: '#0B3D91' },
          secondary: { main: '#1D4ED8' },
          background: { default: '#F6F8FC', paper: '#FFFFFF' },
        },
        shape: { borderRadius: 10 },
        typography: {
          fontFamily: '"Inter", "Segoe UI", system-ui, -apple-system, Arial, sans-serif',
        },
        components: {
          MuiAppBar: {
            styleOverrides: {
              root: {
                backdropFilter: 'saturate(180%) blur(8px)',
                backgroundImage: 'none',
              },
            },
          },
          MuiButton: {
            defaultProps: { disableElevation: true },
          },
        },
      })}
    >
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </StrictMode>,
)
