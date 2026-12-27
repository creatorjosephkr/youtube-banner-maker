import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/500.css';
import '@fontsource/noto-sans-kr/700.css';
import '@fontsource/noto-sans-kr/900.css';
import './styles/theme.css';

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { UserGuideApp } from './guide/UserGuideApp';

const isGuideView =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('view') === 'guide';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isGuideView ? <UserGuideApp /> : <App />}
  </React.StrictMode>
);
