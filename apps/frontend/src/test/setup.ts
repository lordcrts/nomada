import '@testing-library/jest-dom';

// jsdom no tiene motor de layout: se simulan las APIs de scroll que usa la UI.
Element.prototype.scrollTo = function scrollTo() {};
window.scrollTo = () => {};

afterEach(() => {
  window.localStorage.clear();
  jest.restoreAllMocks();
});
