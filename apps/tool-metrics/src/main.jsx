import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

let root = null;

function mount() {
  const container = document.getElementById('root');
  if (container) {
    root = ReactDOM.createRoot(container);
    root.render(<App />);
  }
}

function unmount() {
  if (root) {
    root.unmount();
    root = null;
  }
}

if (window.__POWERED_BY_WUJIE__) {
  window.__WUJIE_MOUNT = mount;
  window.__WUJIE_UNMOUNT = unmount;
} else {
  mount();
}
