import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { setUnauthorizedHandler } from './services/apiClient.js';
import { RootStore, StoreContext } from './stores/RootStore.js';
import './styles.css';

const rootStore = new RootStore();

// Any API call that comes back 401 ends the local session.
setUnauthorizedHandler(() => rootStore.auth.sessionExpired());

// Restore the session from the cookie, if there is one.
rootStore.auth.init();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <StoreContext.Provider value={rootStore}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StoreContext.Provider>
  </React.StrictMode>
);
