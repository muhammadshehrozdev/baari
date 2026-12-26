import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/reem-kufi';
import '@fontsource-variable/onest';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import { App } from './App.jsx';

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
