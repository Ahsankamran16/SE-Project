import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/plus-jakarta-sans';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import './theme.css';
import './styles.css';
import './modern.css'; // must come after styles.css so it overrides it

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
    </AuthProvider>
  </BrowserRouter>,
);
