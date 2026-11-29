import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { type StoreOptions, createAppStore } from '../app/store';

export const renderWithStore = (ui: ReactElement, options: StoreOptions = {}) => {
  const store = createAppStore({ ...options, extra: { sleep: () => Promise.resolve(), ...options.extra } });
  return { store, ...render(<Provider store={store}>{ui}</Provider>) };
};
