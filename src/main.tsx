import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/500.css';
import '@fontsource/noto-sans-kr/700.css';
import '@fontsource/noto-sans-kr/900.css';
import './styles/theme.css';

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { UserGuideApp } from './guide/UserGuideApp';
import { YouTubeConnectGuideApp } from './guide/YouTubeConnectGuideApp';
import { initDraggableModals } from './utils/modalDrag';

initDraggableModals();

const viewParam =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('view')
    : null;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {viewParam === 'guide' ? (
      <UserGuideApp />
    ) : viewParam === 'youtube-guide' ? (
      <YouTubeConnectGuideApp />
    ) : (
      <App />
    )}
  </React.StrictMode>
);
