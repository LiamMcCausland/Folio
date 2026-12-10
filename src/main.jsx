/**
 * Renderer entry point.
 *
 * Mounts the React application and loads global styles (including the syntax
 * highlighting theme) before any component renders.
 */
import React from 'react';
import {createRoot} from 'react-dom/client';
import 'highlight.js/styles/github-dark.css';
import 'katex/dist/katex.min.css';
import './styles/app.css';
import App from './app/App.jsx';

createRoot(document.getElementById('root')).render(<App />);
