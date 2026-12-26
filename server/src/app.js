// The finished app for Vercel, which calls it itself, so nothing listens on a port here.
// vercel.json names this file. Vercel's own tools also look for Express in src/app.js.
import express from 'express';
import { readEnv } from './config/env.js';
import { setUpApp } from './setUpApp.js';

export default setUpApp(express(), readEnv());
