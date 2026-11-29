import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from './App';
import { type PersistedState, loadState, saveState } from './app/persistence';
import { createAppStore } from './app/store';
import './styles/index.css';

// Retoma la compra donde el cliente la dejó (los datos de la tarjeta nunca se persisten).
const store = createAppStore(loadState());

let last: PersistedState = { cart: store.getState().cart, checkout: store.getState().checkout };
store.subscribe(() => {
  const { cart, checkout } = store.getState();
  if (cart !== last.cart || checkout !== last.checkout) {
    last = { cart, checkout };
    saveState(last);
  }
});

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
