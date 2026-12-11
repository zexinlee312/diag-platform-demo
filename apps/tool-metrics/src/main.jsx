import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

// 纯 iframe 接入模式下，保持标准 React 18 入口即可，无需任何微前端钩子
const container = document.getElementById('root');
if (container) {
  ReactDOM.createRoot(container).render(<App />);
}
